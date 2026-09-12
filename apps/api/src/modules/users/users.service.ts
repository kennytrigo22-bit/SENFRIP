import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ArticleStatus, DisputeStatus, SettlementStatus, SubOrderStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UpsertVendorProfileDto } from "./dto/upsert-vendor-profile.dto";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { vendorProfile: true },
    });
    if (!user) throw new NotFoundException("Utilisateur introuvable.");
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: dto });
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async getVendorProfile(userId: string) {
    const profile = await this.prisma.vendorProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("Profil vendeur non créé.");
    return profile;
  }

  async upsertVendorProfile(userId: string, dto: UpsertVendorProfileDto) {
    if (dto.preferredPointRelaisId) {
      const pointRelais = await this.prisma.pointRelais.findUnique({
        where: { id: dto.preferredPointRelaisId },
      });
      if (!pointRelais || !pointRelais.isActive) {
        throw new BadRequestException("Point relais préféré invalide ou inactif.");
      }
    }
    if ((dto.payoutMethod && !dto.payoutNumber) || (!dto.payoutMethod && dto.payoutNumber)) {
      throw new BadRequestException(
        "Le moyen de reversement et le numéro associé doivent être renseignés ensemble.",
      );
    }

    return this.prisma.vendorProfile.upsert({
      where: { userId },
      update: dto,
      create: { userId, ...dto },
    });
  }

  // Tableau de bord vendeur (§5.11) : articles en ligne/vendus/en attente de
  // dépôt, revenus cumulés (réglés) et en attente, note moyenne.
  async getSellerDashboard(userId: string) {
    const [
      articlesEnLigne,
      articlesVendus,
      subOrdersEnAttenteDepot,
      paidAggregate,
      pendingAggregate,
      pendingSettlementsCount,
      openDisputesCount,
      vendorProfile,
    ] = await Promise.all([
      this.prisma.article.count({ where: { sellerId: userId, status: ArticleStatus.EN_LIGNE } }),
      this.prisma.article.count({ where: { sellerId: userId, status: ArticleStatus.VENDU } }),
      this.prisma.subOrder.count({ where: { sellerId: userId, status: SubOrderStatus.EN_ATTENTE_DEPOT } }),
      this.prisma.vendorSettlement.aggregate({
        where: { sellerId: userId, status: SettlementStatus.PAID },
        _sum: { amount: true },
      }),
      this.prisma.vendorSettlement.aggregate({
        where: { sellerId: userId, status: SettlementStatus.PENDING },
        _sum: { amount: true },
      }),
      this.prisma.vendorSettlement.count({ where: { sellerId: userId, status: SettlementStatus.PENDING } }),
      this.prisma.dispute.count({
        where: { subOrder: { sellerId: userId }, status: { in: [DisputeStatus.SIGNALE, DisputeStatus.EN_EXAMEN] } },
      }),
      this.prisma.vendorProfile.findUnique({ where: { userId } }),
    ]);

    return {
      articlesEnLigne,
      articlesVendus,
      subOrdersEnAttenteDepot,
      revenusCumules: paidAggregate._sum.amount ?? 0,
      montantEnAttente: pendingAggregate._sum.amount ?? 0,
      pendingSettlementsCount,
      openDisputesCount,
      ratingAverage: vendorProfile?.ratingAverage ?? 0,
      ratingCount: vendorProfile?.ratingCount ?? 0,
      suspendedUntil: vendorProfile?.suspendedUntil ?? null,
      bannedAt: vendorProfile?.bannedAt ?? null,
    };
  }
}
