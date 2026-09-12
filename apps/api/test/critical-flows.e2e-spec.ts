import { Test } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import { randomUUID } from "crypto";
import {
  ArticleStatus,
  DisputeStatus,
  PayoutMethod,
  SettlementStatus,
  SubOrderStatus,
  TransactionType,
} from "@prisma/client";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/prisma/prisma.service";
import { OrdersService } from "../src/modules/orders/orders.service";
import { DisputesService } from "../src/modules/disputes/disputes.service";
import { VendorSettlementsService } from "../src/modules/vendor-settlements/vendor-settlements.service";
import { SystemParametersService } from "../src/system-parameters/system-parameters.service";

// Tests d'intégration des flux critiques (§9 — durcissement) : ils appellent
// directement les services métier (pas la couche HTTP/guards, déjà vérifiée
// manuellement à travers les phases 1-8) contre la vraie base Postgres de
// développement, pour exercer les vraies transactions Prisma — en particulier
// la réservation atomique anti-double-vente, qui ne peut pas être testée
// sérieusement avec une base mockée.
describe("Flux critiques KatiKati", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ordersService: OrdersService;
  let disputesService: DisputesService;
  let vendorSettlements: VendorSettlementsService;
  let systemParameters: SystemParametersService;

  let categoryId: string;
  let gradeId: string;
  let pointRelaisId: string;

  const createdUserIds: string[] = [];
  const createdArticleIds: string[] = [];
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    ordersService = app.get(OrdersService);
    disputesService = app.get(DisputesService);
    vendorSettlements = app.get(VendorSettlementsService);
    systemParameters = app.get(SystemParametersService);

    const category = await prisma.category.findFirstOrThrow({ where: { isActive: true } });
    const grade = await prisma.grade.findFirstOrThrow({ where: { isActive: true } });
    const pointRelais = await prisma.pointRelais.findFirstOrThrow({ where: { isActive: true } });
    categoryId = category.id;
    gradeId = grade.id;
    pointRelaisId = pointRelais.id;
  });

  afterAll(async () => {
    // Nettoyage explicite (pas de cascade User→Order dans le schéma — voir
    // docs/DATABASE.md) : transactions/règlements/litiges avant les commandes,
    // commandes avant les articles, articles avant les utilisateurs.
    await prisma.transaction.deleteMany({ where: { orderId: { in: createdOrderIds } } });
    await prisma.vendorSettlement.deleteMany({ where: { sellerId: { in: createdUserIds } } });
    await prisma.dispute.deleteMany({ where: { buyerId: { in: createdUserIds } } });
    await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    await prisma.article.deleteMany({ where: { id: { in: createdArticleIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });

    // Ferme le contexte Nest (et désenregistre les jobs planifiés @Cron) avant
    // de couper Prisma, sans quoi les crons tentent d'interroger un client
    // déconnecté et Jest ne se termine jamais proprement.
    await app.close();
  });

  async function createBuyer() {
    const user = await prisma.user.create({
      data: {
        phone: `+000test${randomUUID().slice(0, 8)}`,
        firstName: "TestE2E",
        lastName: "Acheteur",
        phoneVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function createSeller() {
    const user = await prisma.user.create({
      data: {
        phone: `+000test${randomUUID().slice(0, 8)}`,
        firstName: "TestE2E",
        lastName: "Vendeur",
        phoneVerifiedAt: new Date(),
        vendorProfile: {
          create: { preferredPointRelaisId: pointRelaisId, payoutMethod: PayoutMethod.WAVE, payoutNumber: "+221700000000" },
        },
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function createAdmin() {
    const user = await prisma.user.create({
      data: {
        phone: `+000test${randomUUID().slice(0, 8)}`,
        firstName: "TestE2E",
        lastName: "Admin",
        phoneVerifiedAt: new Date(),
        isAdmin: true,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function createArticle(sellerId: string, price = 10000) {
    const article = await prisma.article.create({
      data: {
        sellerId,
        categoryId,
        gradeId,
        title: `Article test E2E ${randomUUID().slice(0, 8)}`,
        description: "Article créé pour les tests d'intégration des flux critiques.",
        price,
        status: ArticleStatus.EN_LIGNE,
      },
    });
    createdArticleIds.push(article.id);
    return article;
  }

  async function addToCart(buyerId: string, articleId: string) {
    await prisma.cart.upsert({
      where: { buyerId },
      create: { buyerId, items: { create: { articleId } } },
      update: { items: { create: { articleId } } },
    });
  }

  // --------------------------------------------------------------------
  // 1. Anti-double-vente au checkout
  // --------------------------------------------------------------------
  it("empêche deux acheteurs d'acheter simultanément le même article", async () => {
    const seller = await createSeller();
    const article = await createArticle(seller.id);
    const buyerA = await createBuyer();
    const buyerB = await createBuyer();

    await addToCart(buyerA.id, article.id);
    await addToCart(buyerB.id, article.id);

    const checkoutDto = {
      receptionMode: "POINT_RELAIS" as const,
      pickupPointRelaisId: pointRelaisId,
      acceptCgv: true,
    };

    const results = await Promise.allSettled([
      ordersService.checkout(buyerA.id, checkoutDto),
      ordersService.checkout(buyerB.id, checkoutDto),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason.message).toMatch(/n'est plus disponible/);

    const winningOrder = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof ordersService.checkout>>>).value;
    createdOrderIds.push(winningOrder.id);

    const finalArticle = await prisma.article.findUniqueOrThrow({ where: { id: article.id } });
    expect(finalArticle.status).toBe(ArticleStatus.RESERVE);

    const subOrderItemCount = await prisma.subOrderItem.count({ where: { articleId: article.id } });
    expect(subOrderItemCount).toBe(1);
  });

  // --------------------------------------------------------------------
  // 2. Calcul de commission et règlement vendeur
  // --------------------------------------------------------------------
  it("calcule la commission/le gain vendeur et programme le règlement après validation", async () => {
    const seller = await createSeller();
    const buyer = await createBuyer();
    const price = 12345; // volontairement non-arrondi pour vérifier Math.round
    const article = await createArticle(seller.id, price);
    await addToCart(buyer.id, article.id);

    const order = await ordersService.checkout(buyer.id, {
      receptionMode: "POINT_RELAIS",
      pickupPointRelaisId: pointRelaisId,
      acceptCgv: true,
    });
    createdOrderIds.push(order.id);

    const commissionRatePercent = systemParameters.getDecimal("commission_rate_percent" as never);
    const expectedCommission = Math.round((price * commissionRatePercent) / 100);
    const expectedNet = price - expectedCommission;

    const subOrderItem = await prisma.subOrderItem.findFirstOrThrow({ where: { articleId: article.id } });
    expect(subOrderItem.price).toBe(price);
    expect(subOrderItem.commissionAmount).toBe(expectedCommission);
    expect(subOrderItem.sellerNetAmount).toBe(expectedNet);
    expect(subOrderItem.commissionAmount + subOrderItem.sellerNetAmount).toBe(price);

    const subOrder = await prisma.subOrder.findFirstOrThrow({ where: { orderId: order.id } });

    // Fait avancer le cycle dépôt → consolidation → livraison via les vrais
    // services (comme le ferait l'agent point relais / l'admin, Phase 4) :
    // confirmDeposit fait aussi passer la commande globale en consolidation
    // dès que toutes ses sous-commandes sont déposées.
    await ordersService.confirmDeposit(seller.id, true, subOrder.depositCode);
    await ordersService.confirmConsolidation(order.id, pointRelaisId);
    await ordersService.confirmDelivery(seller.id, true, order.id, price);

    // Validation explicite de l'acheteur → déclenche le règlement (§7.2).
    await ordersService.validateSubOrder(buyer.id, subOrder.id);

    const settlement = await prisma.vendorSettlement.findUniqueOrThrow({
      where: { subOrderItemId: subOrderItem.id },
    });
    expect(settlement.amount).toBe(expectedNet);
    expect(settlement.status).toBe(SettlementStatus.PENDING);
    expect(settlement.sellerId).toBe(seller.id);

    const commissionTransaction = await prisma.transaction.findFirstOrThrow({
      where: { subOrderItemId: subOrderItem.id, type: TransactionType.COMMISSION_KATIKATI },
    });
    expect(commissionTransaction.amount).toBe(expectedCommission);

    const cashTransaction = await prisma.transaction.findFirstOrThrow({
      where: { orderId: order.id, type: TransactionType.CASH_COLLECTE },
    });
    expect(cashTransaction.amount).toBe(price);

    const finalArticle = await prisma.article.findUniqueOrThrow({ where: { id: article.id } });
    expect(finalArticle.status).toBe(ArticleStatus.VENDU);

    // Confirmation admin du virement Wave/OM (règlement manuel V1, §7.2).
    const paidSettlement = await vendorSettlements.confirmPayout(seller.id, settlement.id, {
      reference: `TEST-PAYOUT-${randomUUID().slice(0, 8)}`,
    });
    expect(paidSettlement.status).toBe(SettlementStatus.PAID);
  });

  // --------------------------------------------------------------------
  // 3. Cycle complet d'un litige : signalement → fondé → récupération →
  //    remboursement
  // --------------------------------------------------------------------
  it("traite un litige fondé jusqu'au remboursement de l'acheteur", async () => {
    const seller = await createSeller();
    const buyer = await createBuyer();
    const admin = await createAdmin();
    const price = 8000;
    const article = await createArticle(seller.id, price);
    await addToCart(buyer.id, article.id);

    const order = await ordersService.checkout(buyer.id, {
      receptionMode: "POINT_RELAIS",
      pickupPointRelaisId: pointRelaisId,
      acceptCgv: true,
    });
    createdOrderIds.push(order.id);

    const subOrder = await prisma.subOrder.findFirstOrThrow({ where: { orderId: order.id } });
    const subOrderItem = await prisma.subOrderItem.findFirstOrThrow({ where: { subOrderId: subOrder.id } });

    await ordersService.confirmDeposit(admin.id, true, subOrder.depositCode);
    await ordersService.confirmConsolidation(order.id, pointRelaisId);
    await ordersService.confirmDelivery(admin.id, true, order.id, price);

    // L'acheteur signale un défaut dans le délai (§7.6).
    const dispute = await disputesService.create(buyer.id, {
      subOrderItemId: subOrderItem.id,
      reason: "Article non conforme à la description",
      description: "L'article reçu présente un défaut non mentionné dans l'annonce.",
      photoUrls: ["https://example.com/photo-litige.jpg"],
    });
    expect(dispute.status).toBe(DisputeStatus.SIGNALE);

    const afterSignal = await prisma.subOrder.findUniqueOrThrow({ where: { id: subOrder.id } });
    expect(afterSignal.status).toBe(SubOrderStatus.LITIGE_SIGNALE);

    // Examen admin → litige jugé fondé (§7.7 étape 2).
    await disputesService.startExamination(admin.id, dispute.id);
    const upheld = await disputesService.uphold(admin.id, dispute.id, "Défaut confirmé sur les photos fournies.");
    expect(upheld.status).toBe(DisputeStatus.FONDE_ATTENTE_RECUPERATION);
    expect(upheld.recoveryDeadlineAt).not.toBeNull();

    // L'acheteur renseigne son moyen de remboursement.
    await disputesService.submitRefundDetails(buyer.id, dispute.id, {
      method: PayoutMethod.WAVE,
      number: "+221700000001",
    });

    // L'acheteur confirme avoir déposé le retour au point relais (§7.7 étape 3).
    const recovered = await disputesService.confirmReturnDeposit(buyer.id, dispute.id);
    expect(recovered.status).toBe(DisputeStatus.ARTICLE_RECUPERE);
    expect(recovered.refundDeadlineAt).not.toBeNull();

    // L'admin confirme le remboursement effectué manuellement via Wave.
    const refunded = await disputesService.confirmRefund(admin.id, dispute.id, {
      reference: `TEST-REFUND-${randomUUID().slice(0, 8)}`,
    });
    expect(refunded.status).toBe(DisputeStatus.REMBOURSE);
    expect(refunded.refundedAt).not.toBeNull();

    const refundTransaction = await prisma.transaction.findFirstOrThrow({
      where: { subOrderItemId: subOrderItem.id, type: TransactionType.REMBOURSEMENT_ACHETEUR },
    });
    expect(refundTransaction.amount).toBe(price);
    expect(refundTransaction.userId).toBe(buyer.id);

    // La sous-commande remboursée est annulée : aucun règlement vendeur ne
    // doit avoir été créé pour cet article (§7.7 — pas de gain pour un article
    // finalement remboursé).
    const finalSubOrder = await prisma.subOrder.findUniqueOrThrow({ where: { id: subOrder.id } });
    expect(finalSubOrder.status).toBe(SubOrderStatus.ANNULEE);
    const settlementCount = await prisma.vendorSettlement.count({ where: { subOrderItemId: subOrderItem.id } });
    expect(settlementCount).toBe(0);
  });
});
