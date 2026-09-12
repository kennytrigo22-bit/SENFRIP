import { Injectable } from "@nestjs/common";
import {
  ArticleStatus,
  DisputeStatus,
  OrderStatus,
  ReportStatus,
  SettlementStatus,
  SubOrderStatus,
  TicketStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class AdminStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalOrders,
      commissionAggregate,
      pendingSettlementsAggregate,
      paidSettlementsAggregate,
      refundedAggregate,
      refusedCount,
      deliveredCount,
      topVendorsRaw,
      topCategoriesRaw,
    ] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.transaction.aggregate({
        where: { type: TransactionType.COMMISSION_KATIKATI, status: TransactionStatus.CONFIRMEE },
        _sum: { amount: true },
      }),
      this.prisma.vendorSettlement.aggregate({
        where: { status: SettlementStatus.PENDING },
        _sum: { amount: true },
      }),
      this.prisma.vendorSettlement.aggregate({
        where: { status: SettlementStatus.PAID },
        _sum: { amount: true },
      }),
      this.prisma.transaction.aggregate({
        where: { type: TransactionType.REMBOURSEMENT_ACHETEUR, status: TransactionStatus.CONFIRMEE },
        _sum: { amount: true },
      }),
      this.prisma.subOrder.count({ where: { status: SubOrderStatus.LIVRAISON_REFUSEE } }),
      this.prisma.subOrder.count({
        where: {
          status: {
            in: [SubOrderStatus.LIVRAISON_REFUSEE, SubOrderStatus.LIVRE_ATTENTE_VALIDATION, SubOrderStatus.CONFORME_VALIDE],
          },
        },
      }),
      this.prisma.vendorSettlement.groupBy({
        by: ["sellerId"],
        where: { status: SettlementStatus.PAID },
        _sum: { amount: true },
        _count: true,
        orderBy: { _sum: { amount: "desc" } },
        take: 5,
      }),
      this.prisma.article.groupBy({
        by: ["categoryId"],
        where: { status: ArticleStatus.VENDU },
        _count: true,
        orderBy: { _count: { categoryId: "desc" } },
        take: 5,
      }),
    ]);

    const vendorIds = topVendorsRaw.map((v) => v.sellerId);
    const vendors = await this.prisma.user.findMany({
      where: { id: { in: vendorIds } },
      select: { id: true, firstName: true, lastName: true },
    });
    const topVendors = topVendorsRaw.map((v) => ({
      seller: vendors.find((u) => u.id === v.sellerId) ?? null,
      totalPaid: v._sum.amount ?? 0,
      salesCount: v._count,
    }));

    const categoryIds = topCategoriesRaw.map((c) => c.categoryId);
    const categories = await this.prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const topCategories = topCategoriesRaw.map((c) => ({
      category: categories.find((cat) => cat.id === c.categoryId) ?? null,
      articlesVendus: c._count,
    }));

    return {
      totalOrders,
      commissionCollectee: commissionAggregate._sum.amount ?? 0,
      montantEnAttenteReglement: pendingSettlementsAggregate._sum.amount ?? 0,
      montantDejaRegle: paidSettlementsAggregate._sum.amount ?? 0,
      totalRembourse: refundedAggregate._sum.amount ?? 0,
      tauxRefusLivraison: deliveredCount > 0 ? refusedCount / deliveredCount : 0,
      topVendors,
      topCategories,
    };
  }

  // KPIs pour le vrai tableau de bord admin (§ demande client : utilisateurs,
  // articles dispo/vendus, vendeurs, clients n'ayant jamais vendu, commission,
  // + série de ventes/jour pour le graphique).
  async getDashboard() {
    const days = 14;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      totalVendors,
      totalClients,
      availableArticles,
      soldArticles,
      commissionAggregate,
      recentSubOrders,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { vendorProfile: { isNot: null } } }),
      this.prisma.user.count({ where: { articles: { none: { status: ArticleStatus.VENDU } } } }),
      this.prisma.article.count({ where: { status: ArticleStatus.EN_LIGNE } }),
      this.prisma.article.count({ where: { status: ArticleStatus.VENDU } }),
      this.prisma.transaction.aggregate({
        where: { type: TransactionType.COMMISSION_KATIKATI, status: TransactionStatus.CONFIRMEE },
        _sum: { amount: true },
      }),
      this.prisma.subOrder.findMany({
        where: { status: SubOrderStatus.CONFORME_VALIDE, validatedAt: { gte: since } },
        include: { items: true },
      }),
    ]);

    const dayBuckets = new Map<string, { count: number; revenue: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const key = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      dayBuckets.set(key, { count: 0, revenue: 0 });
    }
    for (const subOrder of recentSubOrders) {
      const key = subOrder.validatedAt!.toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (!bucket) continue;
      for (const item of subOrder.items) {
        bucket.count += 1;
        bucket.revenue += item.price;
      }
    }
    const salesOverTime = [...dayBuckets.entries()].map(([date, v]) => ({ date, ...v }));

    return {
      totalUsers,
      totalVendors,
      totalClients,
      availableArticles,
      soldArticles,
      totalCommission: commissionAggregate._sum.amount ?? 0,
      salesOverTime,
    };
  }

  async getPendingCounts() {
    const [moderation, signalements, pendingDeposits, readyForConsolidation, readyForDelivery, reglements, litiges, tickets] =
      await Promise.all([
        this.prisma.article.count({ where: { status: ArticleStatus.EN_ATTENTE_MODERATION } }),
        this.prisma.report.count({ where: { status: ReportStatus.OPEN } }),
        this.prisma.subOrder.count({ where: { status: SubOrderStatus.EN_ATTENTE_DEPOT } }),
        this.prisma.order.count({ where: { status: OrderStatus.EN_COURS_CONSOLIDATION } }),
        this.prisma.order.count({ where: { status: OrderStatus.EN_COURS_LIVRAISON } }),
        this.prisma.vendorSettlement.count({ where: { status: SettlementStatus.PENDING } }),
        this.prisma.dispute.count({ where: { status: { in: [DisputeStatus.SIGNALE, DisputeStatus.EN_EXAMEN] } } }),
        this.prisma.supportTicket.count({ where: { status: TicketStatus.OUVERT } }),
      ]);

    return {
      "/admin/moderation": moderation,
      "/admin/signalements": signalements,
      "/admin/operations": pendingDeposits + readyForConsolidation + readyForDelivery,
      "/admin/reglements": reglements,
      "/admin/litiges": litiges,
      "/admin/tickets": tickets,
    };
  }
}
