import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { UpsertBundleRuleDto } from "./dto/upsert-bundle-rule.dto";

interface DiscountableItem {
  articleId: string;
  price: number;
  sellerId: string;
  quantity: number;
}

interface DiscountResult {
  totalDiscount: number;
  perItem: { articleId: string; discountAmount: number }[];
  appliedSellerIds: string[];
}

@Injectable()
export class BundleDiscountsService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertVendorProfile(sellerId: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { userId: sellerId } });
    if (!vendorProfile) {
      throw new BadRequestException("Complétez votre profil vendeur avant de configurer une remise multi-articles.");
    }
  }

  async getMine(sellerId: string) {
    return this.prisma.sellerBundleRule.findUnique({ where: { sellerId } });
  }

  async upsertMine(sellerId: string, dto: UpsertBundleRuleDto) {
    await this.assertVendorProfile(sellerId);
    return this.prisma.sellerBundleRule.upsert({
      where: { sellerId },
      create: { sellerId, minItems: dto.minItems, discountPercent: dto.discountPercent, isActive: dto.isActive ?? true },
      update: { minItems: dto.minItems, discountPercent: dto.discountPercent, isActive: dto.isActive },
    });
  }

  async removeMine(sellerId: string) {
    await this.prisma.sellerBundleRule.deleteMany({ where: { sellerId } });
    return { deleted: true };
  }

  // Calcule la remise multi-articles applicable pour un panier donné —
  // regroupe par vendeur, et n'applique la remise que si le nombre total
  // d'unités achetées chez ce vendeur atteint le seuil configuré. Les
  // lignes à prix négocié (Phase 6) ne doivent jamais être passées ici :
  // l'appelant (OrdersService) les filtre en amont.
  async computeDiscount(items: DiscountableItem[]): Promise<DiscountResult> {
    const itemsBySeller = new Map<string, DiscountableItem[]>();
    for (const item of items) {
      const list = itemsBySeller.get(item.sellerId) ?? [];
      list.push(item);
      itemsBySeller.set(item.sellerId, list);
    }

    const sellerIds = [...itemsBySeller.keys()];
    const rules = await this.prisma.sellerBundleRule.findMany({
      where: { sellerId: { in: sellerIds }, isActive: true },
    });

    const perItem: { articleId: string; discountAmount: number }[] = [];
    const appliedSellerIds: string[] = [];
    for (const [sellerId, sellerItems] of itemsBySeller) {
      const rule = rules.find((r) => r.sellerId === sellerId);
      if (!rule) continue;
      const totalUnits = sellerItems.reduce((sum, item) => sum + item.quantity, 0);
      if (totalUnits < rule.minItems) continue;
      appliedSellerIds.push(sellerId);
      for (const item of sellerItems) {
        perItem.push({ articleId: item.articleId, discountAmount: Math.round((item.price * rule.discountPercent) / 100) });
      }
    }

    return {
      totalDiscount: perItem.reduce((sum, i) => sum + i.discountAmount, 0),
      perItem,
      appliedSellerIds,
    };
  }
}
