import { Injectable } from "@nestjs/common";
import { AnalyticsEventType } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { TrackEventsBatchDto } from "./dto/track-events.dto";

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordEvents(dto: TrackEventsBatchDto) {
    await this.prisma.analyticsEvent.createMany({
      data: dto.events.map((event) => ({
        sessionId: dto.sessionId,
        type: event.type,
        path: event.path,
        eventName: event.eventName,
        targetSelector: event.targetSelector,
        xPercent: event.xPercent,
        yPercent: event.yPercent,
        viewportWidth: event.viewportWidth,
        viewportHeight: event.viewportHeight,
        metadata: event.metadata,
      })),
    });
    return { recorded: dto.events.length };
  }

  private since(days: number) {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  }

  async getOverview(days: number) {
    const since = this.since(days);

    const [totalPageViews, sessions, topPagesRaw, topEventsRaw] = await Promise.all([
      this.prisma.analyticsEvent.count({
        where: { type: AnalyticsEventType.PAGE_VIEW, createdAt: { gte: since } },
      }),
      this.prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: since } },
        distinct: ["sessionId"],
        select: { sessionId: true },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ["path"],
        where: { type: AnalyticsEventType.PAGE_VIEW, createdAt: { gte: since } },
        _count: true,
        orderBy: { _count: { path: "desc" } },
        take: 8,
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ["eventName"],
        where: { type: AnalyticsEventType.CUSTOM, createdAt: { gte: since }, eventName: { not: null } },
        _count: true,
      }),
    ]);

    return {
      totalPageViews,
      uniqueSessions: sessions.length,
      topPages: topPagesRaw.map((p) => ({ path: p.path, views: p._count })),
      eventCounts: topEventsRaw.map((e) => ({ eventName: e.eventName as string, count: e._count })),
    };
  }

  async getHeatmap(path: string, days: number) {
    const since = this.since(days);

    const [points, topTargetsRaw, totalClicks] = await Promise.all([
      this.prisma.analyticsEvent.findMany({
        where: {
          type: AnalyticsEventType.CLICK,
          path,
          createdAt: { gte: since },
          xPercent: { not: null },
          yPercent: { not: null },
        },
        select: { xPercent: true, yPercent: true },
        take: 2000,
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.analyticsEvent.groupBy({
        by: ["targetSelector"],
        where: {
          type: AnalyticsEventType.CLICK,
          path,
          createdAt: { gte: since },
          targetSelector: { not: null },
        },
        _count: true,
        orderBy: { _count: { targetSelector: "desc" } },
        take: 10,
      }),
      this.prisma.analyticsEvent.count({
        where: { type: AnalyticsEventType.CLICK, path, createdAt: { gte: since } },
      }),
    ]);

    return {
      totalClicks,
      points: points.map((p) => ({ xPercent: p.xPercent as number, yPercent: p.yPercent as number })),
      topTargets: topTargetsRaw.map((t) => ({ targetSelector: t.targetSelector as string, count: t._count })),
    };
  }

  async getTopProducts(days: number) {
    const since = this.since(days);

    const topPaths = await this.prisma.analyticsEvent.groupBy({
      by: ["path"],
      where: {
        type: AnalyticsEventType.PAGE_VIEW,
        path: { startsWith: "/produit/" },
        createdAt: { gte: since },
      },
      _count: true,
      orderBy: { _count: { path: "desc" } },
      take: 10,
    });

    const articleIds = topPaths.map((p) => p.path.replace("/produit/", ""));
    const articles = await this.prisma.article.findMany({
      where: { id: { in: articleIds } },
      select: {
        id: true,
        title: true,
        price: true,
        viewCount: true,
        seller: { select: { firstName: true, lastName: true } },
      },
    });

    return topPaths
      .map((p) => {
        const articleId = p.path.replace("/produit/", "");
        const article = articles.find((a) => a.id === articleId);
        if (!article) return null;
        return { articleId, title: article.title, price: article.price, views: p._count, seller: article.seller };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  }

  // Profil visiteurs anonyme (nouveau/récurrent, appareil, référent) — aide
  // à cibler la vente (ex. prioriser le mobile, relancer les nouveaux
  // visiteurs) sans donnée personnelle identifiable.
  async getVisitorInsights(days: number) {
    const since = this.since(days);
    const events = await this.prisma.analyticsEvent.findMany({
      where: { eventName: "visitor_profile", createdAt: { gte: since } },
      select: { metadata: true },
    });

    let newCount = 0;
    let returningCount = 0;
    const deviceCounts: Record<string, number> = {};
    const referrerCounts: Record<string, number> = {};

    for (const e of events) {
      const meta = (e.metadata as Record<string, string> | null) ?? {};
      if (meta.visitorType === "returning") returningCount++;
      else newCount++;
      const device = meta.deviceType || "inconnu";
      deviceCounts[device] = (deviceCounts[device] ?? 0) + 1;
      const referrer = meta.referrerDomain || "direct";
      referrerCounts[referrer] = (referrerCounts[referrer] ?? 0) + 1;
    }

    const topReferrers = Object.entries(referrerCounts)
      .map(([referrer, count]) => ({ referrer, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return {
      totalVisitors: events.length,
      newCount,
      returningCount,
      deviceCounts,
      topReferrers,
    };
  }

  // Ventes par ville de livraison (adresse domicile ou ville du point relais
  // de retrait) — sert à positionner les points rouges sur la carte du
  // Sénégal côté admin.
  async getSalesByZone(days: number) {
    const since = this.since(days);
    const orders = await this.prisma.order.findMany({
      where: {
        createdAt: { gte: since },
        status: { notIn: ["EN_ATTENTE_PAIEMENT", "ANNULEE"] },
      },
      select: {
        totalAmount: true,
        deliveryAddress: { select: { city: true } },
        pickupPointRelais: { select: { city: true } },
      },
    });

    const byCity: Record<string, { orderCount: number; totalAmount: number }> = {};
    for (const order of orders) {
      const city = (order.deliveryAddress?.city || order.pickupPointRelais?.city || "").trim();
      if (!city) continue;
      const key = city;
      if (!byCity[key]) byCity[key] = { orderCount: 0, totalAmount: 0 };
      byCity[key].orderCount += 1;
      byCity[key].totalAmount += order.totalAmount;
    }

    return Object.entries(byCity)
      .map(([city, data]) => ({ city, ...data }))
      .sort((a, b) => b.orderCount - a.orderCount);
  }

  async getFunnel(days: number) {
    const since = this.since(days);
    const where = (eventName: string | null, type: AnalyticsEventType) => ({
      type,
      eventName: eventName ?? undefined,
      createdAt: { gte: since },
    });

    const [catalogueViews, productViews, addToCart, checkoutStart, orderPlaced] = await Promise.all([
      this.prisma.analyticsEvent.count({
        where: { type: AnalyticsEventType.PAGE_VIEW, path: "/", createdAt: { gte: since } },
      }),
      this.prisma.analyticsEvent.count({
        where: { type: AnalyticsEventType.PAGE_VIEW, path: { startsWith: "/produit/" }, createdAt: { gte: since } },
      }),
      this.prisma.analyticsEvent.count({ where: where("add_to_cart", AnalyticsEventType.CUSTOM) }),
      this.prisma.analyticsEvent.count({ where: where("checkout_start", AnalyticsEventType.CUSTOM) }),
      this.prisma.analyticsEvent.count({ where: where("order_placed", AnalyticsEventType.CUSTOM) }),
    ]);

    return {
      steps: [
        { label: "Catalogue vu", count: catalogueViews },
        { label: "Fiche produit vue", count: productViews },
        { label: "Ajout au panier", count: addToCart },
        { label: "Checkout démarré", count: checkoutStart },
        { label: "Commande passée", count: orderPlaced },
      ],
    };
  }
}
