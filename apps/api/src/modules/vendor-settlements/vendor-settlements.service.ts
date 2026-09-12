import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  PaymentMethod,
  PayoutMethod,
  SettlementStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { PAYOUT_PROVIDER, PayoutProvider } from "../../common/providers/payout/payout-provider.interface";
import { ConfirmPayoutDto } from "./dto/confirm-payout.dto";

const SETTLEMENT_INCLUDE = {
  subOrderItem: {
    include: { article: { select: { title: true } } },
  },
  transaction: { select: { reference: true } },
};

@Injectable()
export class VendorSettlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly notifications: NotificationsService,
    @Inject(PAYOUT_PROVIDER) private readonly payoutProvider: PayoutProvider,
  ) {}

  // Appelé quand une sous-commande devient CONFORME_VALIDE (explicitement ou
  // tacitement) : programme le règlement de chaque article vendu dans la
  // fenêtre [min, max] heures paramétrable (§7.2), en figeant le moyen et le
  // numéro de reversement actuels du vendeur pour la traçabilité.
  async createForSubOrder(subOrderId: string) {
    const subOrder = await this.prisma.subOrder.findUnique({
      where: { id: subOrderId },
      include: { items: true, seller: { include: { vendorProfile: true } } },
    });
    if (!subOrder) return;

    const minHours = this.systemParameters.getInt(SystemParameterKey.REGLEMENT_VENDEUR_MIN_HEURES);
    const maxHours = this.systemParameters.getInt(SystemParameterKey.REGLEMENT_VENDEUR_MAX_HEURES);
    const now = new Date();
    const scheduledWindowStart = new Date(now.getTime() + minHours * 60 * 60 * 1000);
    const scheduledWindowEnd = new Date(now.getTime() + maxHours * 60 * 60 * 1000);

    for (const item of subOrder.items) {
      await this.prisma.$transaction(async (tx) => {
        const existing = await tx.vendorSettlement.findUnique({ where: { subOrderItemId: item.id } });
        if (existing) return;

        await tx.transaction.create({
          data: {
            type: TransactionType.COMMISSION_KATIKATI,
            status: TransactionStatus.CONFIRMEE,
            amount: item.commissionAmount,
            subOrderItemId: item.id,
            confirmedAt: now,
          },
        });

        await tx.vendorSettlement.create({
          data: {
            subOrderItemId: item.id,
            sellerId: subOrder.sellerId,
            amount: item.sellerNetAmount,
            scheduledWindowStart,
            scheduledWindowEnd,
            payoutMethod: subOrder.seller.vendorProfile?.payoutMethod,
            payoutNumber: subOrder.seller.vendorProfile?.payoutNumber,
            status: SettlementStatus.PENDING,
          },
        });
      });
    }

    await this.notifications.notifyUser(subOrder.sellerId, {
      template: "settlement_scheduled",
      subject: "Règlement programmé — KatiKati",
      text: `Votre règlement sera versé entre le ${scheduledWindowStart.toLocaleString("fr-FR")} et le ${scheduledWindowEnd.toLocaleString("fr-FR")}.`,
    });
  }

  listMine(sellerId: string) {
    return this.prisma.vendorSettlement.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: SETTLEMENT_INCLUDE,
    });
  }

  listAdmin(status?: SettlementStatus) {
    return this.prisma.vendorSettlement.findMany({
      where: status ? { status } : undefined,
      orderBy: { scheduledWindowEnd: "asc" },
      include: {
        ...SETTLEMENT_INCLUDE,
        seller: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
  }

  async confirmPayout(adminId: string, settlementId: string, dto: ConfirmPayoutDto) {
    const settlement = await this.prisma.vendorSettlement.findUnique({ where: { id: settlementId } });
    if (!settlement) throw new NotFoundException("Règlement introuvable.");
    if (settlement.status !== SettlementStatus.PENDING) {
      throw new ConflictException("Ce règlement a déjà été traité.");
    }

    const method = dto.payoutMethod ?? settlement.payoutMethod;
    const number = dto.payoutNumber ?? settlement.payoutNumber;
    if (!method || !number) {
      throw new BadRequestException(
        "Le vendeur n'a pas de moyen de reversement configuré ; renseignez-le manuellement pour confirmer.",
      );
    }

    const result = await this.payoutProvider.payout({
      method,
      number,
      amount: settlement.amount,
      reference: dto.reference,
    });
    if (!result.success) {
      throw new BadRequestException("Le règlement n'a pas pu être confirmé.");
    }

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          type: TransactionType.REGLEMENT_VENDEUR,
          status: TransactionStatus.CONFIRMEE,
          amount: settlement.amount,
          method: method === PayoutMethod.WAVE ? PaymentMethod.WAVE : PaymentMethod.ORANGE_MONEY,
          reference: result.providerReference,
          userId: settlement.sellerId,
          confirmedByUserId: adminId,
          confirmedAt: now,
        },
      });

      return tx.vendorSettlement.update({
        where: { id: settlementId },
        data: {
          status: SettlementStatus.PAID,
          paidAt: now,
          payoutMethod: method,
          payoutNumber: number,
          confirmedByUserId: adminId,
          transactionId: transaction.id,
        },
      });
    });

    await this.notifications.notifyUser(settlement.sellerId, {
      template: "settlement_paid",
      subject: "Règlement effectué — KatiKati",
      text: `Vous avez reçu ${settlement.amount.toLocaleString("fr-FR")} FCFA via ${method === PayoutMethod.WAVE ? "Wave" : "Orange Money"}.`,
    });

    return updated;
  }
}
