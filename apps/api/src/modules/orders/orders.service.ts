import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import {
  ArticleStatus,
  CguCgvType,
  OrderStatus,
  PaymentMethod,
  Prisma,
  ReceptionMode,
  SubOrderStatus,
  TransactionStatus,
  TransactionType,
  VendorIncidentType,
} from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { AgreementsService } from "../agreements/agreements.service";
import { ArticlesService } from "../articles/articles.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { VendorSettlementsService } from "../vendor-settlements/vendor-settlements.service";
import { VendorSanctionsService } from "../vendor-sanctions/vendor-sanctions.service";
import { PromoCodesService } from "../promo-codes/promo-codes.service";
import { BundleDiscountsService } from "../bundle-discounts/bundle-discounts.service";
import { ChatService } from "../chat/chat.service";
import { CheckoutDto } from "./dto/checkout.dto";
import { generateDepositCode } from "./orders.utils";

// Porte l'articleId en échec jusqu'au catch englobant (hors transaction,
// déjà annulée) pour savoir si un prix négocié doit être expiré — voir
// checkout() et le commentaire sur la course de stock (Phase 6 du plan
// "Vinted du Sénégal").
class StockUnavailableError extends Error {
  constructor(
    public readonly articleId: string,
    message: string,
  ) {
    super(message);
  }
}

const ORDER_DETAIL_INCLUDE = {
  deliveryZone: true,
  deliveryAddress: true,
  pickupPointRelais: true,
  consolidationPointRelais: true,
  subOrders: {
    include: {
      depositPointRelais: true,
      seller: { select: { id: true, firstName: true, lastName: true } },
      items: { include: { article: { include: { photos: { take: 1, orderBy: { sortOrder: "asc" as const } } } } } },
    },
  },
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly agreementsService: AgreementsService,
    private readonly articlesService: ArticlesService,
    private readonly notifications: NotificationsService,
    private readonly vendorSettlements: VendorSettlementsService,
    private readonly vendorSanctions: VendorSanctionsService,
    private readonly promoCodesService: PromoCodesService,
    private readonly bundleDiscountsService: BundleDiscountsService,
    private readonly chatService: ChatService,
  ) {}

  // Compare, par vendeur, le total remisé du code promo à celui de la
  // remise multi-articles (bundle) et garde la source la plus avantageuse
  // pour l'acheteur sur les lignes de ce vendeur — jamais de cumul des deux
  // (§ décision déjà validée, Phase 7 "Vinted du Sénégal").
  private resolveBestDiscount(
    itemsBySeller: Map<string, { articleId: string; quantity: number }[]>,
    promoPerItem: Map<string, number>,
    bundlePerItem: Map<string, number>,
  ): { amounts: Map<string, number>; sources: Map<string, "promo" | "bundle"> } {
    const amounts = new Map<string, number>();
    const sources = new Map<string, "promo" | "bundle">();
    for (const [, items] of itemsBySeller) {
      const promoTotal = items.reduce((sum, item) => sum + (promoPerItem.get(item.articleId) ?? 0) * item.quantity, 0);
      const bundleTotal = items.reduce((sum, item) => sum + (bundlePerItem.get(item.articleId) ?? 0) * item.quantity, 0);
      const useBundle = bundleTotal > promoTotal;
      const winningMap = useBundle ? bundlePerItem : promoPerItem;
      const source = useBundle ? "bundle" : "promo";
      for (const item of items) {
        const amount = winningMap.get(item.articleId) ?? 0;
        if (amount > 0) {
          amounts.set(item.articleId, amount);
          sources.set(item.articleId, source);
        }
      }
    }
    return { amounts, sources };
  }

  async previewDiscounts(buyerId: string, code?: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { buyerId },
      include: { items: { include: { article: true } } },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException("Votre panier est vide.");
    }

    const negotiatedPriceByArticleId = new Map<string, number>();
    for (const item of cart.items) {
      const negotiated = await this.chatService.getNegotiatedPrice(buyerId, item.articleId);
      if (negotiated != null) negotiatedPriceByArticleId.set(item.articleId, negotiated);
    }
    const nonNegotiatedItems = cart.items.filter((item) => !negotiatedPriceByArticleId.has(item.articleId));

    let promoValid: boolean | null = null;
    let promoMessage: string | undefined;
    const promoPerItem = new Map<string, number>();
    if (code) {
      const promoResult = await this.promoCodesService.computeDiscount(
        nonNegotiatedItems.map((item) => ({
          articleId: item.articleId,
          price: item.article.price,
          sellerId: item.article.sellerId,
        })),
        code,
      );
      promoValid = promoResult.valid;
      promoMessage = promoResult.message;
      if (promoResult.valid) {
        for (const item of promoResult.perItem) promoPerItem.set(item.articleId, item.discountAmount);
      }
    }

    const bundleResult = await this.bundleDiscountsService.computeDiscount(
      nonNegotiatedItems.map((item) => ({
        articleId: item.articleId,
        price: item.article.price,
        sellerId: item.article.sellerId,
        quantity: item.quantity,
      })),
    );
    const bundlePerItem = new Map(bundleResult.perItem.map((item) => [item.articleId, item.discountAmount]));

    const itemsBySeller = new Map<string, typeof cart.items>();
    for (const item of nonNegotiatedItems) {
      const list = itemsBySeller.get(item.article.sellerId) ?? [];
      list.push(item);
      itemsBySeller.set(item.article.sellerId, list);
    }

    const { amounts, sources } = this.resolveBestDiscount(itemsBySeller, promoPerItem, bundlePerItem);

    const perSeller = [...itemsBySeller.entries()].map(([sellerId, items]) => {
      const winningArticleId = items.find((item) => amounts.has(item.articleId))?.articleId;
      const totalDiscount = items.reduce((sum, item) => sum + (amounts.get(item.articleId) ?? 0) * item.quantity, 0);
      return {
        sellerId,
        source: winningArticleId ? (sources.get(winningArticleId) ?? null) : null,
        totalDiscount,
      };
    });

    return {
      promoValid,
      promoMessage,
      perSeller,
      totalDiscount: perSeller.reduce((sum, s) => sum + s.totalDiscount, 0),
    };
  }

  async checkout(buyerId: string, dto: CheckoutDto, ipAddress?: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { buyerId },
      include: { items: { include: { article: true } } },
    });
    if (!cart || cart.items.length === 0) {
      throw new BadRequestException("Votre panier est vide.");
    }

    const hasAcceptedCgv = await this.agreementsService.hasAccepted(buyerId, CguCgvType.CGV_ACHETEUR);
    if (!hasAcceptedCgv) {
      if (!dto.acceptCgv) {
        throw new ForbiddenException(
          "Vous devez accepter les Conditions Générales de Vente acheteur avant de valider votre première commande.",
        );
      }
      await this.agreementsService.accept(buyerId, CguCgvType.CGV_ACHETEUR, ipAddress);
    }

    let deliveryFee = 0;
    let deliveryZoneId: string | undefined;
    let deliveryAddressId: string | undefined;
    let pickupPointRelaisId: string | undefined;
    let consolidationPointRelaisId: string | undefined;

    if (dto.receptionMode === ReceptionMode.DOMICILE) {
      const zone = await this.prisma.deliveryZone.findUnique({ where: { id: dto.deliveryZoneId } });
      if (!zone || !zone.isActive) throw new BadRequestException("Zone de livraison invalide.");
      deliveryFee = zone.price;
      deliveryZoneId = zone.id;

      if (dto.addressId) {
        const address = await this.prisma.address.findUnique({ where: { id: dto.addressId } });
        if (!address || address.userId !== buyerId) {
          throw new BadRequestException("Adresse de livraison invalide.");
        }
        deliveryAddressId = address.id;
      } else if (dto.newAddress) {
        const address = await this.prisma.address.create({
          data: { ...dto.newAddress, userId: buyerId, deliveryZoneId: zone.id },
        });
        deliveryAddressId = address.id;
      } else {
        throw new BadRequestException("Adresse de livraison requise.");
      }
    } else {
      const pointRelais = await this.prisma.pointRelais.findUnique({
        where: { id: dto.pickupPointRelaisId },
      });
      if (!pointRelais || !pointRelais.isActive) {
        throw new BadRequestException("Point relais de retrait invalide.");
      }
      pickupPointRelaisId = pointRelais.id;
      consolidationPointRelaisId = pointRelais.id;
    }

    const depositDelayHours = this.systemParameters.getInt(
      SystemParameterKey.DELAI_DEPOT_VENDEUR_HEURES,
    );
    const depositDeadlineAt = new Date(Date.now() + depositDelayHours * 60 * 60 * 1000);

    let promoCodeId: string | undefined;
    const discountByArticleId = new Map<string, number>();
    if (dto.promoCode) {
      const discount = await this.promoCodesService.computeDiscount(
        cart.items.map((item) => ({
          articleId: item.articleId,
          price: item.article.price,
          sellerId: item.article.sellerId,
        })),
        dto.promoCode,
      );
      if (!discount.valid) {
        throw new BadRequestException(discount.message ?? "Code promo invalide.");
      }
      promoCodeId = discount.promoCodeId;
      for (const item of discount.perItem) {
        discountByArticleId.set(item.articleId, item.discountAmount);
      }
    }

    // Un prix négocié dans le chat (Phase 4/5) prime sur toute remise
    // promo/bundle pour cette ligne précise — jamais de cumul (§ décision
    // déjà validée). Strictement scopé à ce buyerId : `getNegotiatedPrice`
    // ne renvoie jamais le prix négocié d'un autre acheteur.
    const negotiatedPriceByArticleId = new Map<string, number>();
    for (const item of cart.items) {
      const negotiated = await this.chatService.getNegotiatedPrice(buyerId, item.articleId);
      if (negotiated != null) negotiatedPriceByArticleId.set(item.articleId, negotiated);
    }

    // Les lignes à prix négocié portent déjà leur propre prix arrêté :
    // exclues du seuil et de l'éligibilité bundle (§ Phase 7).
    const nonNegotiatedItems = cart.items.filter((item) => !negotiatedPriceByArticleId.has(item.articleId));
    const bundleResult = await this.bundleDiscountsService.computeDiscount(
      nonNegotiatedItems.map((item) => ({
        articleId: item.articleId,
        price: item.article.price,
        sellerId: item.article.sellerId,
        quantity: item.quantity,
      })),
    );
    const bundlePerItem = new Map(bundleResult.perItem.map((item) => [item.articleId, item.discountAmount]));

    const itemsBySellerForDiscount = new Map<string, typeof cart.items>();
    for (const item of nonNegotiatedItems) {
      const list = itemsBySellerForDiscount.get(item.article.sellerId) ?? [];
      list.push(item);
      itemsBySellerForDiscount.set(item.article.sellerId, list);
    }
    const { amounts: finalDiscountByArticleId, sources: discountSourceByArticleId } = this.resolveBestDiscount(
      itemsBySellerForDiscount,
      discountByArticleId,
      bundlePerItem,
    );

    const effectiveDiscount = (articleId: string, listedPrice: number) => {
      const negotiated = negotiatedPriceByArticleId.get(articleId);
      if (negotiated != null) return listedPrice - negotiated;
      return finalDiscountByArticleId.get(articleId) ?? 0;
    };

    let order;
    try {
      order = await this.prisma.$transaction(async (tx) => {
      // Réservation atomique anti-double-vente : le stock disponible doit
      // couvrir la quantité demandée au moment du checkout, sans quoi la
      // commande est annulée. Le statut ne repasse RESERVE que lorsque le
      // stock restant tombe à zéro (§ lots identiques — Phase 5).
      for (const item of cart.items) {
        const result = await tx.article.updateMany({
          where: { id: item.articleId, status: ArticleStatus.EN_LIGNE, quantityAvailable: { gte: item.quantity } },
          data: { quantityAvailable: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new StockUnavailableError(
            item.articleId,
            `L'article "${item.article.title}" n'est plus disponible dans la quantité demandée. Ajustez ou retirez-le de votre panier.`,
          );
        }
        const updatedArticle = await tx.article.findUniqueOrThrow({ where: { id: item.articleId } });
        if (updatedArticle.quantityAvailable === 0) {
          await tx.article.update({ where: { id: item.articleId }, data: { status: ArticleStatus.RESERVE } });
        }
      }

      const itemsTotal = cart.items.reduce(
        (sum, item) => sum + (item.article.price - effectiveDiscount(item.articleId, item.article.price)) * item.quantity,
        0,
      );
      const totalAmount = itemsTotal + deliveryFee;

      const createdOrder = await tx.order.create({
        data: {
          buyerId,
          receptionMode: dto.receptionMode,
          deliveryZoneId,
          deliveryAddressId,
          pickupPointRelaisId,
          consolidationPointRelaisId,
          deliveryFee,
          itemsTotal,
          totalAmount,
          status: OrderStatus.CONFIRMEE,
        },
      });
      await tx.orderStatusHistory.create({
        data: { orderId: createdOrder.id, status: OrderStatus.CONFIRMEE, actorUserId: buyerId },
      });

      const itemsBySeller = new Map<string, typeof cart.items>();
      for (const item of cart.items) {
        const list = itemsBySeller.get(item.article.sellerId) ?? [];
        list.push(item);
        itemsBySeller.set(item.article.sellerId, list);
      }

      for (const [sellerId, items] of itemsBySeller) {
        const vendorProfile = await tx.vendorProfile.findUnique({ where: { userId: sellerId } });
        if (!vendorProfile?.preferredPointRelaisId) {
          throw new BadRequestException(
            "Un vendeur de cette commande n'a pas encore configuré de point relais de dépôt.",
          );
        }

        const subOrder = await tx.subOrder.create({
          data: {
            orderId: createdOrder.id,
            sellerId,
            // Point relais par défaut = préférence du vendeur ; modifiable par le
            // vendeur avant le dépôt effectif (Phase 4).
            depositPointRelaisId: vendorProfile.preferredPointRelaisId,
            depositCode: generateDepositCode(),
            status: SubOrderStatus.EN_ATTENTE_DEPOT,
            depositDeadlineAt,
          },
        });
        await tx.orderStatusHistory.create({
          data: { subOrderId: subOrder.id, status: SubOrderStatus.EN_ATTENTE_DEPOT, actorUserId: buyerId },
        });

        for (const item of items) {
          const isNegotiated = negotiatedPriceByArticleId.has(item.articleId);
          const discountAmount = effectiveDiscount(item.articleId, item.article.price);
          // La remise bundle ne crée jamais de PromoCodeRedemption — ce
          // n'est pas la provenance de cette remise, même si un code promo
          // a par ailleurs été fourni au checkout mais a perdu la
          // comparaison pour ce vendeur (§ resolveBestDiscount, Phase 7).
          const isPromoSourced = discountSourceByArticleId.get(item.articleId) === "promo";
          const pricing = this.articlesService.getPricing(item.article.price - discountAmount);
          // Une ligne SubOrderItem par unité physique (même pour un lot
          // identique acheté en quantité > 1), afin que le reste de la
          // comptabilité (règlements, litiges, promo) continue de raisonner
          // "1 ligne = 1 exemplaire" sans aucune adaptation (§ Phase 5).
          for (let i = 0; i < item.quantity; i++) {
            const subOrderItem = await tx.subOrderItem.create({
              data: {
                subOrderId: subOrder.id,
                articleId: item.articleId,
                price: pricing.price,
                commissionAmount: pricing.commissionAmount,
                sellerNetAmount: pricing.sellerNetAmount,
                discountAmount,
                // Un prix négocié ne crée jamais de PromoCodeRedemption —
                // ce n'est pas la provenance de cette remise, même si un
                // code promo était par ailleurs fourni au checkout.
                promoCodeId: discountAmount > 0 && !isNegotiated && isPromoSourced ? promoCodeId : undefined,
              },
            });
            if (discountAmount > 0 && promoCodeId && !isNegotiated && isPromoSourced) {
              await tx.promoCodeRedemption.create({
                data: { promoCodeId, subOrderItemId: subOrderItem.id, buyerId, discountAmount },
              });
            }
          }
        }
      }

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

        return createdOrder;
      });
    } catch (err) {
      if (err instanceof StockUnavailableError) {
        // La réservation de stock n'a pas été touchée par ce prix négocié
        // (aucune réservation dédiée, § décision déjà validée) — si cet
        // article précis avait un prix validé pour cet acheteur, il est
        // maintenant obsolète : quelqu'un d'autre a fini son achat en
        // premier. On le nettoie et on explique clairement pourquoi.
        if (negotiatedPriceByArticleId.has(err.articleId)) {
          await this.chatService.expireNegotiatedPrice(buyerId, err.articleId);
          throw new ConflictException(
            `${err.message} Le prix négocié pour cet article a été annulé — quelqu'un d'autre a finalisé l'achat avant vous.`,
          );
        }
        throw new ConflictException(err.message);
      }
      throw err;
    }

    await this.sendCheckoutNotifications(order.id, buyerId);

    return this.findOne(buyerId, order.id, false);
  }

  async findMine(buyerId: string) {
    return this.prisma.order.findMany({
      where: { buyerId },
      orderBy: { createdAt: "desc" },
      include: ORDER_DETAIL_INCLUDE,
    });
  }

  async findOne(userId: string, id: string, checkOwnership = true) {
    const order = await this.prisma.order.findUnique({ where: { id }, include: ORDER_DETAIL_INCLUDE });
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (checkOwnership && order.buyerId !== userId) {
      throw new ForbiddenException("Cette commande ne vous appartient pas.");
    }
    return order;
  }

  async adminList(query: {
    status?: OrderStatus;
    sellerId?: string;
    q?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const where: Prisma.OrderWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.sellerId) where.subOrders = { some: { sellerId: query.sellerId } };
    if (query.q) {
      where.buyer = {
        OR: [
          { firstName: { contains: query.q, mode: "insensitive" } },
          { lastName: { contains: query.q, mode: "insensitive" } },
          { phone: { contains: query.q } },
          { email: { contains: query.q, mode: "insensitive" } },
        ],
      };
    }
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {
        ...(query.dateFrom ? { gte: new Date(query.dateFrom) } : {}),
        ...(query.dateTo ? { lte: new Date(query.dateTo) } : {}),
      };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          buyer: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
          subOrders: {
            select: {
              id: true,
              status: true,
              seller: { select: { id: true, firstName: true, lastName: true } },
              items: { select: { id: true } },
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async adminFindOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        ...ORDER_DETAIL_INCLUDE,
        buyer: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        statusHistory: { orderBy: { changedAt: "asc" } },
      },
    });
    if (!order) throw new NotFoundException("Commande introuvable.");
    return order;
  }

  async findMySubOrders(sellerId: string) {
    return this.prisma.subOrder.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: {
        depositPointRelais: true,
        order: { select: { id: true, receptionMode: true, createdAt: true } },
        items: { include: { article: { include: { photos: { take: 1, orderBy: { sortOrder: "asc" } } } } } },
      },
    });
  }

  async findSubOrderOne(sellerId: string, id: string) {
    const subOrder = await this.prisma.subOrder.findUnique({
      where: { id },
      include: {
        depositPointRelais: true,
        order: true,
        items: { include: { article: { include: { photos: { orderBy: { sortOrder: "asc" } } } } } },
      },
    });
    if (!subOrder) throw new NotFoundException("Sous-commande introuvable.");
    if (subOrder.sellerId !== sellerId) throw new ForbiddenException("Cette sous-commande ne vous appartient pas.");
    return subOrder;
  }

  // --------------------------------------------------------------------
  // Dépôt vendeur (§5.5)
  // --------------------------------------------------------------------

  async listPendingDeposits(userId: string, isAdmin: boolean) {
    const pointRelaisId = await this.resolveScopedPointRelaisId(userId, isAdmin);
    return this.prisma.subOrder.findMany({
      where: {
        status: SubOrderStatus.EN_ATTENTE_DEPOT,
        ...(pointRelaisId ? { depositPointRelaisId: pointRelaisId } : {}),
      },
      orderBy: { depositDeadlineAt: "asc" },
      include: {
        depositPointRelais: true,
        seller: { select: { id: true, firstName: true, lastName: true, phone: true } },
        items: { include: { article: { select: { title: true } } } },
      },
    });
  }

  async confirmDeposit(userId: string, isAdmin: boolean, code: string) {
    const subOrder = await this.prisma.subOrder.findUnique({ where: { depositCode: code.toUpperCase() } });
    if (!subOrder) throw new NotFoundException("Code de dépôt invalide.");
    if (subOrder.status !== SubOrderStatus.EN_ATTENTE_DEPOT) {
      throw new ConflictException("Cette sous-commande n'est plus en attente de dépôt.");
    }
    await this.assertOpsAccess(userId, isAdmin, subOrder.depositPointRelaisId);

    const updated = await this.prisma.subOrder.update({
      where: { id: subOrder.id },
      data: {
        status: SubOrderStatus.DEPOSE_AU_POINT_RELAIS,
        depositedAt: new Date(),
        depositConfirmedByAgentId: userId,
      },
    });
    await this.prisma.orderStatusHistory.create({
      data: { subOrderId: subOrder.id, status: SubOrderStatus.DEPOSE_AU_POINT_RELAIS, actorUserId: userId },
    });

    await this.notifications.notifyUser(subOrder.sellerId, {
      template: "sub_order_deposited",
      subject: "Dépôt confirmé — KatiKati",
      text: "Votre article a bien été déposé et réceptionné au point relais.",
    });

    await this.maybeAdvanceToConsolidation(subOrder.orderId);

    return updated;
  }

  // Job planifié : une sous-commande dont le délai de dépôt est dépassé est
  // annulée, l'article redevient disponible, et un incident est enregistré
  // sur le profil du vendeur (§5.5 — alimente la politique de sanction du §7.7,
  // appliquée en Phase 6).
  @Cron(CronExpression.EVERY_5_MINUTES)
  async expireOverdueDeposits() {
    const overdue = await this.prisma.subOrder.findMany({
      where: { status: SubOrderStatus.EN_ATTENTE_DEPOT, depositDeadlineAt: { lt: new Date() } },
      include: {
        items: true,
        order: true,
        seller: { include: { vendorProfile: true } },
      },
    });

    for (const subOrder of overdue) {
      await this.prisma.$transaction(async (tx) => {
        await tx.subOrder.update({ where: { id: subOrder.id }, data: { status: SubOrderStatus.ANNULEE } });
        await tx.orderStatusHistory.create({
          data: { subOrderId: subOrder.id, status: SubOrderStatus.ANNULEE, note: "Délai de dépôt expiré" },
        });
        for (const item of subOrder.items) {
          await tx.article.update({
            where: { id: item.articleId },
            data: { status: ArticleStatus.EN_LIGNE, quantityAvailable: { increment: 1 } },
          });
        }
        if (subOrder.seller.vendorProfile) {
          await tx.vendorIncident.create({
            data: {
              vendorProfileId: subOrder.seller.vendorProfile.id,
              type: VendorIncidentType.NON_DEPOT,
              relatedSubOrderId: subOrder.id,
            },
          });
        }
        const remaining = await tx.subOrder.count({
          where: { orderId: subOrder.orderId, status: { not: SubOrderStatus.ANNULEE } },
        });
        if (remaining === 0) {
          await tx.order.update({ where: { id: subOrder.orderId }, data: { status: OrderStatus.ANNULEE } });
          await tx.orderStatusHistory.create({
            data: { orderId: subOrder.orderId, status: OrderStatus.ANNULEE, note: "Toutes les sous-commandes annulées" },
          });
        }
      });

      await this.notifications.notifyUser(subOrder.order.buyerId, {
        template: "sub_order_deposit_expired",
        subject: "Article non déposé — KatiKati",
        text: "Un vendeur n'a pas déposé son article à temps. Cette partie de votre commande est annulée, aucun paiement n'est dû.",
      });
      await this.notifications.notifyUser(subOrder.sellerId, {
        template: "sub_order_deposit_expired_seller",
        subject: "Délai de dépôt expiré — KatiKati",
        text: "Vous n'avez pas déposé votre article dans le délai imparti. La vente est annulée et un incident a été enregistré sur votre profil.",
      });

      if (subOrder.seller.vendorProfile) {
        await this.vendorSanctions.evaluateSanction(subOrder.seller.vendorProfile.id);
      }
    }
  }

  // --------------------------------------------------------------------
  // Consolidation (§5.4, §5.5)
  // --------------------------------------------------------------------

  private async maybeAdvanceToConsolidation(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { subOrders: true } });
    if (!order || order.status !== OrderStatus.CONFIRMEE) return;

    const activeSubOrders = order.subOrders.filter((so) => so.status !== SubOrderStatus.ANNULEE);
    if (activeSubOrders.length === 0) return;

    const depositedOrBeyond: SubOrderStatus[] = [
      SubOrderStatus.DEPOSE_AU_POINT_RELAIS,
      SubOrderStatus.EN_COURS_CONSOLIDATION,
      SubOrderStatus.EN_COURS_LIVRAISON,
    ];
    const allDeposited = activeSubOrders.every((so) => depositedOrBeyond.includes(so.status));
    if (!allDeposited) return;

    await this.prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.EN_COURS_CONSOLIDATION } });
    await this.prisma.orderStatusHistory.create({
      data: { orderId, status: OrderStatus.EN_COURS_CONSOLIDATION },
    });
    await this.notifications.notifyUser(order.buyerId, {
      template: "order_consolidating",
      subject: "Votre commande est en préparation — KatiKati",
      text: "Tous vos articles ont été déposés. Votre commande est en cours de préparation pour la livraison.",
    });
  }

  listReadyForConsolidation() {
    return this.prisma.order.findMany({
      where: { status: OrderStatus.EN_COURS_CONSOLIDATION },
      orderBy: { createdAt: "asc" },
      include: ORDER_DETAIL_INCLUDE,
    });
  }

  async confirmConsolidation(orderId: string, consolidationPointRelaisId?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (order.status !== OrderStatus.EN_COURS_CONSOLIDATION) {
      throw new ConflictException("Cette commande n'est pas en cours de consolidation.");
    }

    let finalPointRelaisId = order.consolidationPointRelaisId;
    if (!finalPointRelaisId) {
      if (!consolidationPointRelaisId) {
        throw new BadRequestException(
          "Choisissez le point relais de consolidation pour cette livraison à domicile.",
        );
      }
      const pointRelais = await this.prisma.pointRelais.findUnique({
        where: { id: consolidationPointRelaisId },
      });
      if (!pointRelais || !pointRelais.isActive) throw new BadRequestException("Point relais invalide.");
      finalPointRelaisId = pointRelais.id;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.EN_COURS_LIVRAISON, consolidationPointRelaisId: finalPointRelaisId },
      });
      await tx.subOrder.updateMany({
        where: { orderId, status: SubOrderStatus.DEPOSE_AU_POINT_RELAIS },
        data: { status: SubOrderStatus.EN_COURS_LIVRAISON, consolidatedAt: new Date() },
      });
      await tx.orderStatusHistory.create({ data: { orderId, status: OrderStatus.EN_COURS_LIVRAISON } });
    });

    let pickupText = "Votre commande est en cours de livraison.";
    if (order.receptionMode === ReceptionMode.POINT_RELAIS) {
      const pointRelais = await this.prisma.pointRelais.findUnique({ where: { id: finalPointRelaisId } });
      const links = [
        pointRelais?.mapsUrl ? `Itinéraire Google Maps : ${pointRelais.mapsUrl}` : null,
        pointRelais?.yangoUrl ? `Réserver un Yango : ${pointRelais.yangoUrl}` : null,
      ]
        .filter(Boolean)
        .join(" — ");
      pickupText = `Votre commande est prête à être retirée au point relais ${pointRelais?.name ?? ""} (${pointRelais?.address ?? ""}, ${pointRelais?.city ?? ""}).${links ? ` ${links}` : ""}`;
    }

    await this.notifications.notifyUser(order.buyerId, {
      template: "order_ready_for_delivery",
      subject: "Votre commande est prête — KatiKati",
      text: pickupText,
    });

    return this.findOne(order.buyerId, orderId, false);
  }

  // --------------------------------------------------------------------
  // Livraison, encaissement, refus (§5.8, §7.5)
  // --------------------------------------------------------------------

  async listReadyForDelivery(userId: string, isAdmin: boolean) {
    const pointRelaisId = await this.resolveScopedPointRelaisId(userId, isAdmin);
    return this.prisma.order.findMany({
      where: {
        status: OrderStatus.EN_COURS_LIVRAISON,
        ...(pointRelaisId ? { consolidationPointRelaisId: pointRelaisId } : {}),
      },
      orderBy: { createdAt: "asc" },
      include: ORDER_DETAIL_INCLUDE,
    });
  }

  async listAtPointRelais(userId: string, isAdmin: boolean) {
    const pointRelaisId = await this.resolveScopedPointRelaisId(userId, isAdmin);
    const subOrders = await this.prisma.subOrder.findMany({
      where: {
        status: {
          in: [SubOrderStatus.DEPOSE_AU_POINT_RELAIS, SubOrderStatus.EN_COURS_CONSOLIDATION, SubOrderStatus.EN_COURS_LIVRAISON],
        },
      },
      orderBy: { depositedAt: "asc" },
      include: {
        depositPointRelais: { select: { id: true, name: true } },
        order: { select: { receptionMode: true, consolidationPointRelais: { select: { id: true, name: true } } } },
        seller: { select: { firstName: true, lastName: true, phone: true } },
        items: { include: { article: { select: { title: true } } } },
      },
    });

    // Une fois consolidé, l'article est physiquement transféré au point de
    // consolidation/retrait choisi — son emplacement réel n'est donc plus le
    // point de dépôt initial du vendeur.
    const withCurrentLocation = subOrders.map((so) => {
      const currentPointRelais =
        so.status !== SubOrderStatus.DEPOSE_AU_POINT_RELAIS && so.order.consolidationPointRelais
          ? so.order.consolidationPointRelais
          : so.depositPointRelais;
      return { ...so, currentPointRelais };
    });

    return pointRelaisId
      ? withCurrentLocation.filter((so) => so.currentPointRelais.id === pointRelaisId)
      : withCurrentLocation;
  }

  async confirmDelivery(userId: string, isAdmin: boolean, orderId: string, cashCollected: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { subOrders: { include: { items: true } } },
    });
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (order.status !== OrderStatus.EN_COURS_LIVRAISON) {
      throw new ConflictException("Cette commande n'est pas prête pour la livraison.");
    }
    if (!order.consolidationPointRelaisId) {
      throw new ConflictException("Point relais de consolidation manquant.");
    }
    await this.assertOpsAccess(userId, isAdmin, order.consolidationPointRelaisId);

    if (cashCollected !== order.totalAmount) {
      throw new BadRequestException(
        `Le montant encaissé (${cashCollected} FCFA) ne correspond pas au total attendu (${order.totalAmount} FCFA).`,
      );
    }

    const signalementDelayHours = this.systemParameters.getInt(
      SystemParameterKey.DELAI_SIGNALEMENT_RETOUR_HEURES,
    );
    const validationDeadlineAt = new Date(Date.now() + signalementDelayHours * 60 * 60 * 1000);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      for (const subOrder of order.subOrders) {
        if (subOrder.status !== SubOrderStatus.EN_COURS_LIVRAISON) continue;
        const subOrderCash = subOrder.items.reduce((sum, item) => sum + item.price, 0);
        await tx.subOrder.update({
          where: { id: subOrder.id },
          data: {
            status: SubOrderStatus.LIVRE_ATTENTE_VALIDATION,
            deliveredAt: now,
            deliveryConfirmedByUserId: userId,
            cashCollected: subOrderCash,
            validationDeadlineAt,
          },
        });
        await tx.orderStatusHistory.create({
          data: { subOrderId: subOrder.id, status: SubOrderStatus.LIVRE_ATTENTE_VALIDATION, actorUserId: userId },
        });
      }
      await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.LIVREE_ATTENTE_VALIDATION } });
      await tx.orderStatusHistory.create({
        data: { orderId, status: OrderStatus.LIVREE_ATTENTE_VALIDATION, actorUserId: userId },
      });
      await tx.transaction.create({
        data: {
          type: TransactionType.CASH_COLLECTE,
          status: TransactionStatus.CONFIRMEE,
          amount: cashCollected,
          method: PaymentMethod.CASH,
          orderId,
          confirmedByUserId: userId,
          confirmedAt: now,
        },
      });
    });

    const isPickup = order.receptionMode === ReceptionMode.POINT_RELAIS;
    await this.notifications.notifyUser(order.buyerId, {
      template: "order_delivered",
      subject: isPickup ? "Commande récupérée — KatiKati" : "Commande livrée — KatiKati",
      text: `${isPickup ? "Votre commande a été retirée au point relais." : "Votre commande a été remise."} Vous avez ${signalementDelayHours}h pour signaler un problème, sans quoi elle sera considérée conforme.`,
    });
    for (const subOrder of order.subOrders) {
      await this.notifications.notifyUser(subOrder.sellerId, {
        template: "sub_order_delivered",
        subject: isPickup ? "Vente récupérée par l'acheteur — KatiKati" : "Vente livrée — KatiKati",
        text: `Votre article a été ${isPickup ? "récupéré par l'acheteur au point relais" : "livré à l'acheteur"}. Le règlement sera déclenché après validation.`,
      });
    }

    return this.findOne(order.buyerId, orderId, false);
  }

  async refuseDelivery(userId: string, isAdmin: boolean, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { subOrders: { include: { items: true } } },
    });
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (order.status !== OrderStatus.EN_COURS_LIVRAISON) {
      throw new ConflictException("Cette commande n'est pas prête pour la livraison.");
    }
    if (!order.consolidationPointRelaisId) {
      throw new ConflictException("Point relais de consolidation manquant.");
    }
    await this.assertOpsAccess(userId, isAdmin, order.consolidationPointRelaisId);

    await this.prisma.$transaction(async (tx) => {
      for (const subOrder of order.subOrders) {
        if (subOrder.status !== SubOrderStatus.EN_COURS_LIVRAISON) continue;
        await tx.subOrder.update({
          where: { id: subOrder.id },
          data: { status: SubOrderStatus.LIVRAISON_REFUSEE },
        });
        await tx.orderStatusHistory.create({
          data: { subOrderId: subOrder.id, status: SubOrderStatus.LIVRAISON_REFUSEE, actorUserId: userId },
        });
        // L'article redevient disponible à la vente par défaut ; le vendeur
        // peut le retirer manuellement s'il préfère le récupérer (§7.5).
        for (const item of subOrder.items) {
          await tx.article.update({
            where: { id: item.articleId },
            data: { status: ArticleStatus.EN_LIGNE, quantityAvailable: { increment: 1 } },
          });
        }
      }
      await tx.order.update({ where: { id: orderId }, data: { status: OrderStatus.LIVRAISON_REFUSEE } });
      await tx.orderStatusHistory.create({
        data: { orderId, status: OrderStatus.LIVRAISON_REFUSEE, actorUserId: userId },
      });
      await tx.user.update({ where: { id: order.buyerId }, data: { refusalCount: { increment: 1 } } });
    });

    const isPickupRefusal = order.receptionMode === ReceptionMode.POINT_RELAIS;
    await this.notifications.notifyUser(order.buyerId, {
      template: "order_refused",
      subject: isPickupRefusal ? "Non-récupération constatée — KatiKati" : "Livraison refusée — KatiKati",
      text: isPickupRefusal
        ? "Vous n'avez pas récupéré votre commande au point relais. Aucun paiement n'est dû."
        : "Vous avez refusé la livraison de votre commande. Aucun paiement n'est dû.",
    });
    for (const subOrder of order.subOrders) {
      await this.notifications.notifyUser(subOrder.sellerId, {
        template: "sub_order_refused",
        subject: isPickupRefusal ? "Article non récupéré par l'acheteur — KatiKati" : "Livraison refusée par l'acheteur — KatiKati",
        text: isPickupRefusal
          ? "L'acheteur n'a pas récupéré son article au point relais. Votre article est repassé en ligne."
          : "L'acheteur a refusé la livraison. Votre article est repassé en ligne.",
      });
    }

    return this.findOne(order.buyerId, orderId, false);
  }

  // --------------------------------------------------------------------
  // Validation de conformité, explicite ou tacite (§7.6) — déclenche le
  // règlement vendeur (§7.2, Phase 5)
  // --------------------------------------------------------------------

  async validateSubOrder(buyerId: string, subOrderId: string) {
    const subOrder = await this.prisma.subOrder.findUnique({
      where: { id: subOrderId },
      include: { order: true },
    });
    if (!subOrder) throw new NotFoundException("Sous-commande introuvable.");
    if (subOrder.order.buyerId !== buyerId) {
      throw new ForbiddenException("Cette sous-commande ne vous appartient pas.");
    }
    if (subOrder.status !== SubOrderStatus.LIVRE_ATTENTE_VALIDATION) {
      throw new ConflictException("Cette sous-commande n'est pas en attente de validation.");
    }

    await this.markSubOrderValidated(subOrderId, buyerId);
    return this.findOne(buyerId, subOrder.orderId, false);
  }

  // Job planifié : passé le délai de signalement (2h par défaut, §7.6), une
  // sous-commande livrée sans réclamation est considérée conforme (validation
  // tacite) et déclenche le même règlement qu'une validation explicite.
  @Cron(CronExpression.EVERY_5_MINUTES)
  async tacitValidateOverdueDeliveries() {
    const overdue = await this.prisma.subOrder.findMany({
      where: {
        status: SubOrderStatus.LIVRE_ATTENTE_VALIDATION,
        validationDeadlineAt: { lt: new Date() },
      },
    });
    for (const subOrder of overdue) {
      await this.markSubOrderValidated(subOrder.id, null);
    }
  }

  // Public : réutilisé par DisputesService quand un litige est jugé non fondé
  // (l'article redevient conforme/validé et suit le même circuit de règlement).
  async markSubOrderValidated(subOrderId: string, validatedByUserId: string | null) {
    const now = new Date();
    const subOrder = await this.prisma.subOrder.update({
      where: { id: subOrderId },
      data: { status: SubOrderStatus.CONFORME_VALIDE, validatedAt: now },
      include: { items: true },
    });
    // La vente est définitivement conclue pour ces unités : quantitySold
    // augmente, et l'article ne passe VENDU que lorsque tout le stock est
    // épuisé (§ lots identiques — Phase 5) — sinon il reste EN_LIGNE pour
    // les exemplaires restants.
    const articleIds = [...new Set(subOrder.items.map((item) => item.articleId))];
    for (const articleId of articleIds) {
      const quantitySoldHere = subOrder.items.filter((item) => item.articleId === articleId).length;
      await this.prisma.article.update({
        where: { id: articleId },
        data: { quantitySold: { increment: quantitySoldHere } },
      });
      const updatedArticle = await this.prisma.article.findUniqueOrThrow({ where: { id: articleId } });
      if (updatedArticle.quantityAvailable === 0) {
        await this.prisma.article.update({
          where: { id: articleId },
          data: { status: ArticleStatus.VENDU, soldAt: now },
        });
      }
    }
    await this.prisma.orderStatusHistory.create({
      data: {
        subOrderId,
        status: SubOrderStatus.CONFORME_VALIDE,
        actorUserId: validatedByUserId ?? undefined,
        note: validatedByUserId ? undefined : "Validation tacite (délai de signalement expiré)",
      },
    });

    await this.notifications.notifyUser(subOrder.sellerId, {
      template: "sub_order_validated",
      subject: "Vente validée — KatiKati",
      text: "L'acheteur a confirmé la conformité de l'article (ou le délai de signalement a expiré). Votre règlement va être programmé.",
    });

    await this.vendorSettlements.createForSubOrder(subOrderId);
    await this.maybeCompleteOrder(subOrder.orderId);
  }

  // Public : réutilisé par DisputesService après un remboursement (la
  // sous-commande devient ANNULEE, ce qui peut clore la commande globale).
  async maybeCompleteOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { subOrders: true } });
    if (!order || order.status === OrderStatus.CONFORME_VALIDEE) return;

    const terminalStatuses: SubOrderStatus[] = [
      SubOrderStatus.CONFORME_VALIDE,
      SubOrderStatus.ANNULEE,
      SubOrderStatus.LIVRAISON_REFUSEE,
      SubOrderStatus.RETIRE_EN_POINT_RELAIS,
    ];
    const allTerminal = order.subOrders.every((so) => terminalStatuses.includes(so.status));
    if (!allTerminal) return;

    await this.prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.CONFORME_VALIDEE } });
    await this.prisma.orderStatusHistory.create({
      data: { orderId, status: OrderStatus.CONFORME_VALIDEE },
    });
    await this.notifications.notifyUser(order.buyerId, {
      template: "order_completed",
      subject: "Commande terminée — KatiKati",
      text: "Votre commande est terminée. Merci d'avoir utilisé KatiKati !",
    });
  }

  // --------------------------------------------------------------------
  // Contrôle d'accès opérations point relais
  // --------------------------------------------------------------------

  private async resolveScopedPointRelaisId(userId: string, isAdmin: boolean): Promise<string | null> {
    if (isAdmin) return null;
    const agent = await this.prisma.pointRelaisAgent.findUnique({ where: { userId } });
    if (!agent || !agent.isActive) {
      throw new ForbiddenException("Vous n'êtes pas agent d'un point relais.");
    }
    return agent.pointRelaisId;
  }

  private async assertOpsAccess(userId: string, isAdmin: boolean, pointRelaisId: string) {
    if (isAdmin) return;
    const agent = await this.prisma.pointRelaisAgent.findUnique({ where: { userId } });
    if (!agent || !agent.isActive || agent.pointRelaisId !== pointRelaisId) {
      throw new ForbiddenException("Vous n'êtes pas autorisé pour ce point relais.");
    }
  }

  private async sendCheckoutNotifications(orderId: string, buyerId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { subOrders: { include: { items: { include: { article: true } }, depositPointRelais: true } } },
    });
    if (!order) return;

    await this.notifications.notifyUser(buyerId, {
      template: "order_confirmed",
      subject: "Commande confirmée — KatiKati",
      text: `Votre commande de ${order.totalAmount.toLocaleString("fr-FR")} FCFA est confirmée. Vous serez notifié à chaque étape.`,
    });

    for (const subOrder of order.subOrders) {
      const titles = subOrder.items.map((i) => i.article.title).join(", ");
      const deadline = subOrder.depositDeadlineAt.toLocaleString("fr-FR");
      await this.notifications.notifyUser(subOrder.sellerId, {
        template: "sub_order_to_deposit",
        subject: "Vous avez une vente — KatiKati",
        text: `Vous avez vendu : ${titles}. Déposez l'article au point relais ${subOrder.depositPointRelais.name} avant le ${deadline}.`,
      });
    }
  }
}
