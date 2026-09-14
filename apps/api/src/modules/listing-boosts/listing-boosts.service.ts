import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ArticleStatus, BoostStatus, TransactionStatus, TransactionType } from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { CreateListingBoostDto } from "./dto/create-listing-boost.dto";
import { ValidateListingBoostDto } from "./dto/validate-listing-boost.dto";

interface BoostPricingTier {
  durationDays: number;
  amount: number;
}

@Injectable()
export class ListingBoostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly notifications: NotificationsService,
  ) {}

  getPricingTiers(): BoostPricingTier[] {
    return this.systemParameters.getJson<BoostPricingTier[]>(SystemParameterKey.BOOST_PRICING_TIERS);
  }

  // Instructions de paiement affichées au vendeur avant qu'il ne confirme sa
  // demande (§ retour utilisateur) — le numéro Wave reste modifiable par le
  // super admin à tout moment depuis /admin/parametres, sans redéploiement.
  getPaymentInfo() {
    return {
      tiers: this.getPricingTiers(),
      waveNumber: this.systemParameters.getString(SystemParameterKey.BOOST_PAYMENT_WAVE_NUMBER),
    };
  }

  async request(sellerId: string, dto: CreateListingBoostDto) {
    const article = await this.prisma.article.findUnique({ where: { id: dto.articleId } });
    if (!article || article.sellerId !== sellerId) {
      throw new NotFoundException("Article introuvable.");
    }
    if (article.status !== ArticleStatus.EN_LIGNE) {
      throw new BadRequestException("Seul un article en ligne peut être boosté.");
    }

    const tier = this.getPricingTiers().find((t) => t.durationDays === dto.durationDays);
    if (!tier) {
      throw new BadRequestException("Palier de mise en avant invalide.");
    }

    const existingPending = await this.prisma.listingBoost.findFirst({
      where: { articleId: dto.articleId, status: { in: [BoostStatus.PENDING_PAYMENT, BoostStatus.ACTIVE] } },
    });
    if (existingPending) {
      throw new ConflictException(
        "Cet article a déjà un boost en attente de validation ou actif — attendez son expiration avant d'en demander un nouveau.",
      );
    }

    const boost = await this.prisma.listingBoost.create({
      data: {
        articleId: dto.articleId,
        sellerId,
        durationDays: tier.durationDays,
        amount: tier.amount,
        payerPhone: dto.payerPhone,
      },
    });

    await this.notifyAdminsOfBoostRequest(article.title, tier.amount, dto.payerPhone);

    return boost;
  }

  // Alerte immédiate des admins dès qu'un vendeur déclare avoir déposé le
  // paiement — l'admin vérifie sur son propre relevé Wave/Orange Money avant
  // de valider (§ retour utilisateur, aucune intégration de paiement réelle
  // en V1).
  private async notifyAdminsOfBoostRequest(articleTitle: string, amount: number, payerPhone: string) {
    const admins = await this.prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } });
    await this.notifications.enqueueMany(
      admins.map((admin) => ({
        userId: admin.id,
        payload: {
          template: "boost_payment_submitted",
          subject: "Nouvelle demande de mise en avant — KatiKati",
          text: `Un vendeur déclare avoir déposé ${amount.toLocaleString("fr-FR")} FCFA pour booster "${articleTitle}" depuis le numéro ${payerPhone}. Vérifiez la réception du paiement puis validez depuis le back-office.`,
        },
      })),
    );
  }

  listMine(sellerId: string) {
    return this.prisma.listingBoost.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: { article: { select: { id: true, title: true, photos: { take: 1, orderBy: { sortOrder: "asc" } } } } },
    });
  }

  adminList(status?: BoostStatus) {
    return this.prisma.listingBoost.findMany({
      where: status ? { status } : undefined,
      orderBy: { requestedAt: "asc" },
      include: {
        article: { select: { id: true, title: true } },
        seller: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
  }

  async validate(adminId: string, id: string, dto: ValidateListingBoostDto) {
    const boost = await this.prisma.listingBoost.findUnique({ where: { id } });
    if (!boost) throw new NotFoundException("Demande de boost introuvable.");
    if (boost.status !== BoostStatus.PENDING_PAYMENT) {
      throw new ConflictException("Cette demande a déjà été traitée.");
    }

    const now = new Date();
    const endsAt = new Date(now.getTime() + boost.durationDays * 24 * 60 * 60 * 1000);

    return this.prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          type: TransactionType.BOOST_PAYMENT,
          status: TransactionStatus.CONFIRMEE,
          amount: boost.amount,
          method: null,
          userId: boost.sellerId,
          confirmedByUserId: adminId,
          confirmedAt: now,
        },
      });

      await tx.article.update({ where: { id: boost.articleId }, data: { boostedUntil: endsAt } });

      return tx.listingBoost.update({
        where: { id: boost.id },
        data: {
          status: BoostStatus.ACTIVE,
          payoutMethod: dto.payoutMethod,
          payoutReference: dto.payoutReference,
          validatedByUserId: adminId,
          validatedAt: now,
          startsAt: now,
          endsAt,
        },
      });
    });
  }

  async cancel(sellerId: string, id: string) {
    const boost = await this.prisma.listingBoost.findUnique({ where: { id } });
    if (!boost) throw new NotFoundException("Demande de boost introuvable.");
    if (boost.sellerId !== sellerId) throw new ForbiddenException("Ce boost ne vous appartient pas.");
    if (boost.status !== BoostStatus.PENDING_PAYMENT) {
      throw new ConflictException("Seule une demande en attente de paiement peut être annulée.");
    }
    return this.prisma.listingBoost.update({ where: { id: boost.id }, data: { status: BoostStatus.CANCELLED } });
  }

  // Cron : bascule le statut ACTIVE → EXPIRED une fois la durée payée
  // écoulée, et nettoie le cache dénormalisé `Article.boostedUntil` — le tri
  // catalogue trie par nulls-last, donc une valeur passée mais non nettoyée
  // continuerait à primer sur les articles jamais boostés (§ Phase 10).
  @Cron(CronExpression.EVERY_5_MINUTES)
  async expireActiveBoosts() {
    const now = new Date();
    const expired = await this.prisma.listingBoost.findMany({
      where: { status: BoostStatus.ACTIVE, endsAt: { lt: now } },
      select: { id: true, articleId: true },
    });
    if (expired.length === 0) return;

    await this.prisma.listingBoost.updateMany({
      where: { id: { in: expired.map((b) => b.id) } },
      data: { status: BoostStatus.EXPIRED },
    });
    // Ne nettoie que si `boostedUntil` est bien dans le passé — évite
    // d'écraser un boost plus récent en cas de chevauchement sur le même
    // article.
    await this.prisma.article.updateMany({
      where: { id: { in: expired.map((b) => b.articleId) }, boostedUntil: { lt: now } },
      data: { boostedUntil: null },
    });
  }
}
