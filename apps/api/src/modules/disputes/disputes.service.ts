import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import {
  DisputeStatus,
  OrderStatus,
  PaymentMethod,
  PayoutMethod,
  SubOrderStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { StorageService } from "../../storage/storage.service";
import { PAYOUT_PROVIDER, PayoutProvider } from "../../common/providers/payout/payout-provider.interface";
import { OrdersService } from "../orders/orders.service";
import { CreateDisputeDto } from "./dto/create-dispute.dto";
import { RefundDetailsDto } from "./dto/refund-details.dto";
import { ConfirmRefundDto } from "./dto/confirm-refund.dto";

const DISPUTE_INCLUDE = {
  photos: { orderBy: { sortOrder: "asc" as const } },
  subOrderItem: { include: { article: { include: { photos: { orderBy: { sortOrder: "asc" as const } } } } } },
  subOrder: {
    include: {
      seller: { select: { id: true, firstName: true, lastName: true } },
      // Point relais où l'acheteur doit déposer le retour — on réutilise le
      // point de dépôt d'origine de cet article (déjà connu du vendeur et
      // rattaché à cette sous-commande), plutôt que d'introduire un nouveau
      // champ dédié pour la V1.
      depositPointRelais: { select: { id: true, name: true, address: true, city: true } },
    },
  },
};

const ACTIVE_DISPUTE_STATUSES: DisputeStatus[] = [
  DisputeStatus.SIGNALE,
  DisputeStatus.EN_EXAMEN,
  DisputeStatus.FONDE_ATTENTE_RECUPERATION,
  DisputeStatus.ARTICLE_RECUPERE,
];

@Injectable()
export class DisputesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly notifications: NotificationsService,
    private readonly ordersService: OrdersService,
    private readonly storage: StorageService,
    @Inject(PAYOUT_PROVIDER) private readonly payoutProvider: PayoutProvider,
  ) {}

  // Les photos de litige contiennent potentiellement des informations
  // sensibles (état réel de l'article, parfois pièces d'identité en
  // arrière-plan) — jamais servies via l'URL publique stockée en base,
  // toujours ré-signées à la demande (voir StorageService.toAccessibleUrl).
  private async withAccessiblePhotoUrls<T extends { photos: { url: string }[] }>(dispute: T): Promise<T> {
    const photos = await Promise.all(
      dispute.photos.map(async (photo) => ({ ...photo, url: await this.storage.toAccessibleUrl(photo.url) })),
    );
    return { ...dispute, photos };
  }

  private withAccessiblePhotoUrlsMany<T extends { photos: { url: string }[] }>(disputes: T[]): Promise<T[]> {
    return Promise.all(disputes.map((d) => this.withAccessiblePhotoUrls(d)));
  }

  // --------------------------------------------------------------------
  // Signalement acheteur (§7.6, §7.7 étape 1)
  // --------------------------------------------------------------------

  async create(buyerId: string, dto: CreateDisputeDto, ipAddress?: string) {
    const subOrderItem = await this.prisma.subOrderItem.findUnique({
      where: { id: dto.subOrderItemId },
      include: { subOrder: { include: { order: true } } },
    });
    if (!subOrderItem) throw new NotFoundException("Article de commande introuvable.");
    if (subOrderItem.subOrder.order.buyerId !== buyerId) {
      throw new ForbiddenException("Cet article ne fait pas partie d'une de vos commandes.");
    }
    if (subOrderItem.subOrder.status !== SubOrderStatus.LIVRE_ATTENTE_VALIDATION) {
      throw new ConflictException(
        "Le délai de signalement pour cet article est expiré ou celui-ci n'a pas encore été livré.",
      );
    }
    const existing = await this.prisma.dispute.findFirst({
      where: { subOrderItemId: dto.subOrderItemId, status: { in: ACTIVE_DISPUTE_STATUSES } },
    });
    if (existing) throw new ConflictException("Un signalement est déjà en cours pour cet article.");

    const subOrderId = subOrderItem.subOrderId;
    const dispute = await this.prisma.$transaction(async (tx) => {
      const created = await tx.dispute.create({
        data: {
          subOrderId,
          subOrderItemId: subOrderItem.id,
          buyerId,
          reason: dto.reason,
          description: dto.description,
          photos: { create: dto.photoUrls.map((url, index) => ({ url, sortOrder: index })) },
        },
      });
      await tx.subOrder.update({ where: { id: subOrderId }, data: { status: SubOrderStatus.LITIGE_SIGNALE } });
      await tx.order.update({
        where: { id: subOrderItem.subOrder.orderId },
        data: { status: OrderStatus.LITIGE_SIGNALE },
      });
      await tx.orderStatusHistory.create({
        data: {
          subOrderId,
          status: SubOrderStatus.LITIGE_SIGNALE,
          actorUserId: buyerId,
          note: dto.reason,
        },
      });
      return created;
    });

    await this.notifications.notifyUser(subOrderItem.subOrder.sellerId, {
      template: "dispute_filed",
      subject: "Litige signalé — KatiKati",
      text: "Un acheteur a signalé un problème sur un article vendu. Le règlement est suspendu en attendant l'examen par KatiKati.",
    });
    await this.notifications.notifyUser(buyerId, {
      template: "dispute_confirmation",
      subject: "Signalement enregistré — KatiKati",
      text: "Votre signalement a bien été enregistré. Notre équipe va l'examiner rapidement.",
    });

    return this.findOne(buyerId, false, dispute.id);
  }

  async listMine(buyerId: string) {
    const disputes = await this.prisma.dispute.findMany({
      where: { buyerId },
      orderBy: { createdAt: "desc" },
      include: DISPUTE_INCLUDE,
    });
    return this.withAccessiblePhotoUrlsMany(disputes);
  }

  async listMineAsSeller(sellerId: string) {
    const disputes = await this.prisma.dispute.findMany({
      where: { subOrder: { sellerId } },
      orderBy: { createdAt: "desc" },
      include: DISPUTE_INCLUDE,
    });
    return this.withAccessiblePhotoUrlsMany(disputes);
  }

  async findOne(userId: string, isAdmin: boolean, id: string) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id }, include: DISPUTE_INCLUDE });
    if (!dispute) throw new NotFoundException("Litige introuvable.");
    if (!isAdmin && dispute.buyerId !== userId && dispute.subOrder.sellerId !== userId) {
      throw new ForbiddenException("Vous n'avez pas accès à ce litige.");
    }
    return this.withAccessiblePhotoUrls(dispute);
  }

  // Acheteur : renseigne le moyen de remboursement souhaité (§7.7 — "au moment
  // de la demande de remboursement"). Possible dès que le litige est fondé.
  async submitRefundDetails(buyerId: string, id: string, dto: RefundDetailsDto) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id } });
    if (!dispute) throw new NotFoundException("Litige introuvable.");
    if (dispute.buyerId !== buyerId) throw new ForbiddenException("Ce litige ne vous appartient pas.");
    const refundableStatuses: DisputeStatus[] = [
      DisputeStatus.FONDE_ATTENTE_RECUPERATION,
      DisputeStatus.ARTICLE_RECUPERE,
    ];
    if (!refundableStatuses.includes(dispute.status)) {
      throw new ConflictException("Cette étape n'est pas encore disponible pour ce litige.");
    }
    return this.prisma.dispute.update({
      where: { id },
      data: { refundMethod: dto.method, refundNumber: dto.number },
    });
  }

  // --------------------------------------------------------------------
  // Examen admin (§7.7 étape 2)
  // --------------------------------------------------------------------

  async listAdminQueue() {
    const disputes = await this.prisma.dispute.findMany({
      where: { status: { in: [DisputeStatus.SIGNALE, DisputeStatus.EN_EXAMEN] } },
      orderBy: { reportedAt: "asc" },
      include: {
        ...DISPUTE_INCLUDE,
        buyer: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
    return this.withAccessiblePhotoUrlsMany(disputes);
  }

  async startExamination(adminId: string, id: string) {
    const dispute = await this.getPendingDispute(id);
    return this.prisma.dispute.update({
      where: { id: dispute.id },
      data: { status: DisputeStatus.EN_EXAMEN, examinedByUserId: adminId, examinedAt: new Date() },
    });
  }

  async reject(adminId: string, id: string, decisionNote: string) {
    const dispute = await this.getPendingDispute(id);

    await this.prisma.dispute.update({
      where: { id: dispute.id },
      data: {
        status: DisputeStatus.REJETE,
        examinedByUserId: adminId,
        examinedAt: new Date(),
        decisionNote,
      },
    });

    // Plainte non fondée : la commande repasse conforme/validée et suit le
    // circuit de règlement normal (§7.7 étape 2).
    await this.ordersService.markSubOrderValidated(dispute.subOrderId, null);

    await this.notifications.notifyUser(dispute.buyerId, {
      template: "dispute_rejected",
      subject: "Signalement rejeté — KatiKati",
      text: `Votre signalement a été examiné et jugé non fondé. Motif : ${decisionNote}`,
    });
    await this.notifications.notifyUser(dispute.subOrder.sellerId, {
      template: "dispute_rejected_seller",
      subject: "Litige rejeté — KatiKati",
      text: "Le signalement de l'acheteur a été jugé non fondé. Votre règlement va être programmé normalement.",
    });

    return this.findOne(adminId, true, id);
  }

  async uphold(adminId: string, id: string, decisionNote: string) {
    const dispute = await this.getPendingDispute(id);

    // Le compteur porte désormais sur le délai laissé à l'ACHETEUR pour
    // déposer le retour au point relais (et non plus sur le vendeur qui
    // irait le récupérer) — voir confirmReturnDeposit ci-dessous. Le nom du
    // champ/paramètre système est conservé pour éviter une migration.
    const returnDelayHours = this.systemParameters.getInt(
      SystemParameterKey.DELAI_RECUPERATION_LITIGE_HEURES,
    );
    const recoveryDeadlineAt = new Date(Date.now() + returnDelayHours * 60 * 60 * 1000);

    const updated = await this.prisma.dispute.update({
      where: { id: dispute.id },
      data: {
        status: DisputeStatus.FONDE_ATTENTE_RECUPERATION,
        examinedByUserId: adminId,
        examinedAt: new Date(),
        decisionNote,
        recoveryDeadlineAt,
      },
      include: { subOrder: { include: { depositPointRelais: true } } },
    });
    const pointRelaisName = updated.subOrder.depositPointRelais.name;

    await this.notifications.notifyUser(dispute.subOrder.sellerId, {
      template: "dispute_upheld_seller",
      subject: "Litige fondé — KatiKati",
      text: `Le signalement de l'acheteur a été jugé fondé. L'acheteur va déposer l'article au point relais ${pointRelaisName} ; vous serez notifié dès qu'il sera disponible pour retrait.`,
    });
    await this.notifications.notifyUser(dispute.buyerId, {
      template: "dispute_upheld_buyer",
      subject: "Litige fondé — KatiKati",
      text: `Votre signalement a été jugé fondé. Déposez l'article au point relais ${pointRelaisName} avant le ${recoveryDeadlineAt.toLocaleString("fr-FR")}, puis confirmez le dépôt dans l'app. Vous pouvez dès maintenant renseigner votre moyen de remboursement (Wave ou Orange Money) — vous serez remboursé sous 24h une fois le dépôt confirmé.`,
    });

    return this.findOne(adminId, true, id);
  }

  // --------------------------------------------------------------------
  // Retour de l'article (§7.7 étape 3) — c'est l'ACHETEUR qui dépose le
  // retour au point relais et confirme ; ça déclenche directement le
  // remboursement (pas besoin d'attendre une confirmation du vendeur, qui
  // n'a aucune raison d'être prompt puisque ce n'est pas lui qui est
  // remboursé). Le vendeur est simplement notifié que l'article est
  // disponible pour retrait — sa venue au point relais ne bloque plus rien.
  // --------------------------------------------------------------------

  async confirmReturnDeposit(buyerId: string, id: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: { subOrder: { include: { depositPointRelais: true } } },
    });
    if (!dispute) throw new NotFoundException("Litige introuvable.");
    if (dispute.buyerId !== buyerId) throw new ForbiddenException("Ce litige ne vous appartient pas.");
    if (dispute.status !== DisputeStatus.FONDE_ATTENTE_RECUPERATION) {
      throw new ConflictException("Cette étape n'est pas disponible pour ce litige.");
    }

    const refundDelayHours = this.systemParameters.getInt(SystemParameterKey.DELAI_REMBOURSEMENT_HEURES);
    const now = new Date();
    await this.prisma.dispute.update({
      where: { id },
      data: {
        status: DisputeStatus.ARTICLE_RECUPERE,
        recoveredAt: now,
        refundDeadlineAt: new Date(now.getTime() + refundDelayHours * 60 * 60 * 1000),
      },
    });

    await this.notifications.notifyUser(dispute.buyerId, {
      template: "dispute_return_deposited_buyer",
      subject: "Retour confirmé — KatiKati",
      text: `Votre retour a bien été déposé. Notre équipe vérifie et procède au remboursement sous ${refundDelayHours}h.`,
    });
    await this.notifications.notifyUser(dispute.subOrder.sellerId, {
      template: "dispute_return_deposited_seller",
      subject: "Article de retour disponible — KatiKati",
      text: `L'article litigieux est de retour au point relais ${dispute.subOrder.depositPointRelais.name} — vous pouvez venir le récupérer quand vous le souhaitez.`,
    });

    return this.findOne(buyerId, false, id);
  }

  // Job planifié : si l'acheteur n'a rien déposé passé le délai imparti, le
  // signalement est classé sans suite (rien ne prouve qu'il y ait eu retour)
  // et la commande reprend son circuit de règlement normal pour le vendeur —
  // symétrique de reject(), pour éviter qu'un dossier reste bloqué
  // indéfiniment sans pénaliser un vendeur qui n'y est pour rien.
  @Cron(CronExpression.EVERY_5_MINUTES)
  async expireRecoveryDeadlines() {
    const overdue = await this.prisma.dispute.findMany({
      where: { status: DisputeStatus.FONDE_ATTENTE_RECUPERATION, recoveryDeadlineAt: { lt: new Date() } },
      include: { subOrder: true },
    });

    for (const dispute of overdue) {
      const decisionNote = "Signalement classé sans suite : le délai de dépôt du retour a expiré.";
      await this.prisma.dispute.update({
        where: { id: dispute.id },
        data: { status: DisputeStatus.REJETE, decisionNote },
      });
      await this.ordersService.markSubOrderValidated(dispute.subOrderId, null);

      await this.notifications.notifyUser(dispute.buyerId, {
        template: "dispute_return_deadline_expired",
        subject: "Signalement classé sans suite — KatiKati",
        text: `Vous n'avez pas déposé le retour dans le délai imparti. ${decisionNote}`,
      });
      await this.notifications.notifyUser(dispute.subOrder.sellerId, {
        template: "dispute_return_deadline_expired_seller",
        subject: "Litige classé sans suite — KatiKati",
        text: "L'acheteur n'a pas déposé le retour dans le délai imparti. Votre règlement va être programmé normalement.",
      });
    }
  }

  // --------------------------------------------------------------------
  // Remboursement acheteur (§5.8, §7.7)
  // --------------------------------------------------------------------

  async listAdminAwaitingRefund() {
    const disputes = await this.prisma.dispute.findMany({
      where: { status: DisputeStatus.ARTICLE_RECUPERE },
      orderBy: { refundDeadlineAt: "asc" },
      include: {
        ...DISPUTE_INCLUDE,
        buyer: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
    return this.withAccessiblePhotoUrlsMany(disputes);
  }

  async confirmRefund(adminId: string, id: string, dto: ConfirmRefundDto) {
    const dispute = await this.prisma.dispute.findUnique({ where: { id }, include: { subOrder: true } });
    if (!dispute) throw new NotFoundException("Litige introuvable.");
    if (dispute.status !== DisputeStatus.ARTICLE_RECUPERE) {
      throw new ConflictException("L'article doit être récupéré avant tout remboursement.");
    }
    if (!dispute.refundMethod || !dispute.refundNumber) {
      throw new BadRequestException(
        "L'acheteur n'a pas encore renseigné son moyen de remboursement.",
      );
    }

    const subOrderItem = await this.prisma.subOrderItem.findUnique({ where: { id: dispute.subOrderItemId } });
    if (!subOrderItem) throw new NotFoundException("Article de commande introuvable.");

    const result = await this.payoutProvider.payout({
      method: dispute.refundMethod,
      number: dispute.refundNumber,
      amount: subOrderItem.price,
      reference: dto.reference,
    });
    if (!result.success) throw new BadRequestException("Le remboursement n'a pas pu être confirmé.");

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          type: TransactionType.REMBOURSEMENT_ACHETEUR,
          status: TransactionStatus.CONFIRMEE,
          amount: subOrderItem.price,
          method: dispute.refundMethod === PayoutMethod.WAVE ? PaymentMethod.WAVE : PaymentMethod.ORANGE_MONEY,
          reference: result.providerReference,
          userId: dispute.buyerId,
          subOrderItemId: dispute.subOrderItemId,
          confirmedByUserId: adminId,
          confirmedAt: now,
        },
      });
      const updatedDispute = await tx.dispute.update({
        where: { id },
        data: { status: DisputeStatus.REMBOURSE, refundedAt: now, refundTransactionId: transaction.id },
      });
      await tx.subOrder.update({ where: { id: dispute.subOrderId }, data: { status: SubOrderStatus.ANNULEE } });
      return updatedDispute;
    });

    await this.notifications.notifyUser(dispute.buyerId, {
      template: "dispute_refunded",
      subject: "Remboursement effectué — KatiKati",
      text: `Vous avez été remboursé de ${subOrderItem.price.toLocaleString("fr-FR")} FCFA via ${dispute.refundMethod === PayoutMethod.WAVE ? "Wave" : "Orange Money"}.`,
    });

    await this.ordersService.maybeCompleteOrder(dispute.subOrder.orderId);

    return updated;
  }

  private async getPendingDispute(id: string) {
    const dispute = await this.prisma.dispute.findUnique({
      where: { id },
      include: { subOrder: true },
    });
    if (!dispute) throw new NotFoundException("Litige introuvable.");
    const pendingStatuses: DisputeStatus[] = [DisputeStatus.SIGNALE, DisputeStatus.EN_EXAMEN];
    if (!pendingStatuses.includes(dispute.status)) {
      throw new ConflictException("Ce litige a déjà été traité.");
    }
    return dispute;
  }
}
