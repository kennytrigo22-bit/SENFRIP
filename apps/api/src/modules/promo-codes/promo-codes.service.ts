import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PromoCodeScope } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreatePromoCodeDto } from "./dto/create-promo-code.dto";
import { UpdatePromoCodeDto } from "./dto/update-promo-code.dto";

interface DiscountableItem {
  articleId: string;
  price: number;
  sellerId: string;
}

interface DiscountResult {
  valid: boolean;
  message?: string;
  promoCodeId?: string;
  discountPercent?: number;
  totalDiscount: number;
  perItem: { articleId: string; discountAmount: number }[];
}

@Injectable()
export class PromoCodesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertVendorProfile(sellerId: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { userId: sellerId } });
    if (!vendorProfile) {
      throw new BadRequestException("Complétez votre profil vendeur avant de créer un code promo.");
    }
  }

  async createVendorCode(sellerId: string, dto: CreatePromoCodeDto) {
    await this.assertVendorProfile(sellerId);
    return this.create(dto, { scope: PromoCodeScope.VENDOR, createdByUserId: sellerId, vendorSellerId: sellerId });
  }

  async createAdminCode(adminId: string, dto: CreatePromoCodeDto) {
    return this.create(dto, { scope: PromoCodeScope.SITE_WIDE, createdByUserId: adminId, vendorSellerId: null });
  }

  private async create(
    dto: CreatePromoCodeDto,
    extra: { scope: PromoCodeScope; createdByUserId: string; vendorSellerId: string | null },
  ) {
    const code = dto.code.toUpperCase();
    const existing = await this.prisma.promoCode.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException("Ce code promo existe déjà.");
    }
    return this.prisma.promoCode.create({
      data: {
        code,
        discountPercent: dto.discountPercent,
        maxUses: dto.maxUses,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        ...extra,
      },
    });
  }

  async listMine(sellerId: string) {
    const codes = await this.prisma.promoCode.findMany({
      where: { vendorSellerId: sellerId, scope: PromoCodeScope.VENDOR },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { redemptions: true } } },
    });
    return this.withUsageAmount(codes);
  }

  async listAll() {
    const codes = await this.prisma.promoCode.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { redemptions: true } } },
    });
    const creatorIds = [...new Set(codes.map((c) => c.createdByUserId))];
    const creators = await this.prisma.user.findMany({
      where: { id: { in: creatorIds } },
      select: { id: true, firstName: true, lastName: true },
    });
    const withCreators = codes.map((c) => ({
      ...c,
      createdBy: creators.find((u) => u.id === c.createdByUserId) ?? null,
    }));
    return this.withUsageAmount(withCreators);
  }

  private async withUsageAmount<T extends { id: string }>(codes: T[]) {
    const totals = await this.prisma.promoCodeRedemption.groupBy({
      by: ["promoCodeId"],
      where: { promoCodeId: { in: codes.map((c) => c.id) } },
      _sum: { discountAmount: true },
    });
    return codes.map((c) => ({
      ...c,
      totalDiscountGiven: totals.find((t) => t.promoCodeId === c.id)?._sum.discountAmount ?? 0,
    }));
  }

  async update(id: string, actorUserId: string, isAdmin: boolean, dto: UpdatePromoCodeDto) {
    const code = await this.getOwned(id, actorUserId, isAdmin);
    return this.prisma.promoCode.update({
      where: { id: code.id },
      data: {
        discountPercent: dto.discountPercent,
        maxUses: dto.maxUses,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        isActive: dto.isActive,
      },
    });
  }

  async remove(id: string, actorUserId: string, isAdmin: boolean) {
    const code = await this.getOwned(id, actorUserId, isAdmin);
    await this.prisma.promoCode.delete({ where: { id: code.id } });
    return { deleted: true };
  }

  private async getOwned(id: string, actorUserId: string, isAdmin: boolean) {
    const code = await this.prisma.promoCode.findUnique({ where: { id } });
    if (!code) throw new NotFoundException("Code promo introuvable.");
    if (!isAdmin && code.createdByUserId !== actorUserId) {
      throw new ForbiddenException("Ce code promo ne vous appartient pas.");
    }
    return code;
  }

  // Calcule la remise applicable pour un panier donné — utilisé à la fois par
  // l'aperçu (POST /orders/preview-promo-code) et par le checkout réel, pour
  // garantir que le montant appliqué en base est toujours recalculé côté
  // serveur (jamais confiance dans un montant envoyé par le client).
  async computeDiscount(items: DiscountableItem[], rawCode: string): Promise<DiscountResult> {
    const code = rawCode.trim().toUpperCase();
    const promoCode = await this.prisma.promoCode.findUnique({ where: { code } });

    if (!promoCode || !promoCode.isActive) {
      return { valid: false, message: "Code promo invalide.", totalDiscount: 0, perItem: [] };
    }
    if (promoCode.expiresAt && promoCode.expiresAt < new Date()) {
      return { valid: false, message: "Ce code promo a expiré.", totalDiscount: 0, perItem: [] };
    }
    if (promoCode.maxUses) {
      const usageCount = await this.prisma.promoCodeRedemption.count({ where: { promoCodeId: promoCode.id } });
      if (usageCount >= promoCode.maxUses) {
        return { valid: false, message: "Ce code promo a atteint sa limite d'utilisation.", totalDiscount: 0, perItem: [] };
      }
    }

    const eligibleItems = items.filter(
      (item) => promoCode.scope === PromoCodeScope.SITE_WIDE || item.sellerId === promoCode.vendorSellerId,
    );
    if (eligibleItems.length === 0) {
      return {
        valid: false,
        message: "Ce code promo ne s'applique à aucun article de votre panier.",
        totalDiscount: 0,
        perItem: [],
      };
    }

    const perItem = eligibleItems.map((item) => ({
      articleId: item.articleId,
      discountAmount: Math.round((item.price * promoCode.discountPercent) / 100),
    }));

    return {
      valid: true,
      promoCodeId: promoCode.id,
      discountPercent: promoCode.discountPercent,
      totalDiscount: perItem.reduce((sum, i) => sum + i.discountAmount, 0),
      perItem,
    };
  }

  async getVendorStats(sellerId: string) {
    return this.getStats({ vendorSellerId: sellerId, scope: PromoCodeScope.VENDOR });
  }

  async getAdminStats() {
    return this.getStats({});
  }

  private async getStats(where: { vendorSellerId?: string; scope?: PromoCodeScope }) {
    const codes = await this.prisma.promoCode.findMany({ where, select: { id: true, code: true } });
    const codeIds = codes.map((c) => c.id);

    const [redemptionsByCode, totalRedemptions, totalDiscountAggregate] = await Promise.all([
      this.prisma.promoCodeRedemption.groupBy({
        by: ["promoCodeId"],
        where: { promoCodeId: { in: codeIds } },
        _count: true,
        _sum: { discountAmount: true },
        orderBy: { _count: { promoCodeId: "desc" } },
      }),
      this.prisma.promoCodeRedemption.count({ where: { promoCodeId: { in: codeIds } } }),
      this.prisma.promoCodeRedemption.aggregate({
        where: { promoCodeId: { in: codeIds } },
        _sum: { discountAmount: true },
      }),
    ]);

    const topCodes = redemptionsByCode
      .map((r) => ({
        code: codes.find((c) => c.id === r.promoCodeId)?.code ?? "—",
        uses: r._count,
        totalDiscount: r._sum.discountAmount ?? 0,
      }))
      .slice(0, 10);

    return {
      totalRedemptions,
      totalDiscountGiven: totalDiscountAggregate._sum.discountAmount ?? 0,
      topCodes,
    };
  }
}
