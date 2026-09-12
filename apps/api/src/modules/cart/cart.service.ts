import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ArticleStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const CART_ITEM_INCLUDE = {
  items: {
    include: {
      article: {
        include: {
          photos: { orderBy: { sortOrder: "asc" as const }, take: 1 },
          seller: { select: { id: true, firstName: true, lastName: true } },
          grade: { select: { label: true } },
        },
      },
    },
    orderBy: { addedAt: "asc" as const },
  },
};

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getMine(buyerId: string) {
    const cart = await this.getOrCreateCart(buyerId);
    return this.prisma.cart.findUnique({ where: { id: cart.id }, include: CART_ITEM_INCLUDE });
  }

  async addItem(buyerId: string, articleId: string, quantity = 1) {
    const article = await this.prisma.article.findUnique({ where: { id: articleId } });
    if (!article) throw new NotFoundException("Article introuvable.");
    if (article.status !== ArticleStatus.EN_LIGNE) {
      throw new BadRequestException("Cet article n'est plus disponible.");
    }
    if (article.sellerId === buyerId) {
      throw new BadRequestException("Vous ne pouvez pas ajouter votre propre article au panier.");
    }

    const cart = await this.getOrCreateCart(buyerId);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_articleId: { cartId: cart.id, articleId } },
    });
    const nextQuantity = (existing?.quantity ?? 0) + quantity;
    if (nextQuantity > article.quantityAvailable) {
      throw new BadRequestException(
        `Seulement ${article.quantityAvailable} exemplaire(s) disponible(s) pour cet article.`,
      );
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_articleId: { cartId: cart.id, articleId } },
      update: { quantity: nextQuantity },
      create: { cartId: cart.id, articleId, quantity: nextQuantity },
    });

    return this.getMine(buyerId);
  }

  async updateItemQuantity(buyerId: string, articleId: string, quantity: number) {
    const article = await this.prisma.article.findUnique({ where: { id: articleId } });
    if (!article) throw new NotFoundException("Article introuvable.");
    if (quantity > article.quantityAvailable) {
      throw new BadRequestException(
        `Seulement ${article.quantityAvailable} exemplaire(s) disponible(s) pour cet article.`,
      );
    }

    const cart = await this.getOrCreateCart(buyerId);
    const result = await this.prisma.cartItem.updateMany({
      where: { cartId: cart.id, articleId },
      data: { quantity },
    });
    if (result.count === 0) throw new NotFoundException("Cet article n'est pas dans votre panier.");

    return this.getMine(buyerId);
  }

  async removeItem(buyerId: string, articleId: string) {
    const cart = await this.getOrCreateCart(buyerId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, articleId } });
    return this.getMine(buyerId);
  }

  private async getOrCreateCart(buyerId: string) {
    return this.prisma.cart.upsert({
      where: { buyerId },
      update: {},
      create: { buyerId },
    });
  }
}
