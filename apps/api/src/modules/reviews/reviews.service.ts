import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { SubOrderStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateReviewDto } from "./dto/create-review.dto";

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(buyerId: string, dto: CreateReviewDto) {
    const subOrder = await this.prisma.subOrder.findUnique({
      where: { id: dto.subOrderId },
      include: { order: true },
    });
    if (!subOrder) throw new NotFoundException("Sous-commande introuvable.");
    if (subOrder.order.buyerId !== buyerId) {
      throw new ForbiddenException("Cette sous-commande ne vous appartient pas.");
    }
    if (subOrder.status !== SubOrderStatus.CONFORME_VALIDE) {
      throw new BadRequestException(
        "Vous ne pouvez laisser un avis qu'après validation de la conformité de l'article.",
      );
    }
    const existing = await this.prisma.review.findUnique({ where: { subOrderId: dto.subOrderId } });
    if (existing) throw new ConflictException("Vous avez déjà laissé un avis pour cette commande.");

    const review = await this.prisma.review.create({
      data: {
        subOrderId: dto.subOrderId,
        buyerId,
        sellerId: subOrder.sellerId,
        rating: dto.rating,
        comment: dto.comment,
      },
    });

    await this.recomputeVendorRating(subOrder.sellerId);

    return review;
  }

  async getForSubOrder(buyerId: string, subOrderId: string) {
    const review = await this.prisma.review.findUnique({ where: { subOrderId } });
    if (!review) throw new NotFoundException("Aucun avis pour cette commande.");
    if (review.buyerId !== buyerId) throw new ForbiddenException("Cet avis ne vous appartient pas.");
    return review;
  }

  listBySeller(sellerId: string) {
    return this.prisma.review.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: { buyer: { select: { firstName: true, lastName: true } } },
    });
  }

  listMine(buyerId: string) {
    return this.prisma.review.findMany({
      where: { buyerId },
      orderBy: { createdAt: "desc" },
      include: { seller: { select: { firstName: true, lastName: true } } },
    });
  }

  // Modération admin : retire un avis abusif/inapproprié et recalcule la note
  // du vendeur pour qu'elle reste cohérente avec les avis restants.
  async remove(id: string) {
    const review = await this.prisma.review.findUnique({ where: { id } });
    if (!review) throw new NotFoundException("Avis introuvable.");
    await this.prisma.review.delete({ where: { id } });
    await this.recomputeVendorRating(review.sellerId);
    return { deleted: true };
  }

  private async recomputeVendorRating(sellerId: string) {
    const aggregate = await this.prisma.review.aggregate({
      where: { sellerId },
      _avg: { rating: true },
      _count: true,
    });
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { userId: sellerId } });
    if (!vendorProfile) return;

    await this.prisma.vendorProfile.update({
      where: { id: vendorProfile.id },
      data: {
        ratingAverage: aggregate._avg.rating ?? 0,
        ratingCount: aggregate._count,
      },
    });
  }
}
