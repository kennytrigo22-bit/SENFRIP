"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Users, Smartphone, Monitor, Tablet, UserPlus, RotateCcw, MapPin } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { ClickHeatmap } from "@/components/click-heatmap";
import { SenegalSalesMap } from "@/components/senegal-sales-map";
import { apiProxy, ApiError } from "@/lib/api";

const DEVICE_ICONS: Record<string, typeof Smartphone> = {
  mobile: Smartphone,
  tablette: Tablet,
  ordinateur: Monitor,
};

interface Overview {
  totalPageViews: number;
  uniqueSessions: number;
  topPages: { path: string; views: number }[];
  eventCounts: { eventName: string; count: number }[];
}

interface Funnel {
  steps: { label: string; count: number }[];
}

interface Heatmap {
  totalClicks: number;
  points: { xPercent: number; yPercent: number }[];
  topTargets: { targetSelector: string; count: number }[];
}

interface TopProduct {
  articleId: string;
  title: string;
  price: number;
  views: number;
  seller: { firstName: string | null; lastName: string | null } | null;
}

interface PromoStats {
  totalRedemptions: number;
  totalDiscountGiven: number;
  topCodes: { code: string; uses: number; totalDiscount: number }[];
}

interface VisitorInsights {
  totalVisitors: number;
  newCount: number;
  returningCount: number;
  deviceCounts: Record<string, number>;
  topReferrers: { referrer: string; count: number }[];
}

interface ZoneSales {
  city: string;
  orderCount: number;
  totalAmount: number;
}

export default function AdminAnalyticsPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [funnel, setFunnel] = useState<Funnel | null>(null);
  const [heatmap, setHeatmap] = useState<Heatmap | null>(null);
  const [selectedPath, setSelectedPath] = useState("/");
  const [topProducts, setTopProducts] = useState<TopProduct[] | null>(null);
  const [promoStats, setPromoStats] = useState<PromoStats | null>(null);
  const [visitorInsights, setVisitorInsights] = useState<VisitorInsights | null>(null);
  const [salesByZone, setSalesByZone] = useState<ZoneSales[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/admin/analytics/overview?days=30")
      .then((data: Overview) => {
        setOverview(data);
        if (data.topPages[0]) setSelectedPath(data.topPages[0].path);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
    apiProxy("/admin/analytics/funnel?days=30").then(setFunnel).catch(() => undefined);
    apiProxy("/admin/analytics/top-products?days=30").then(setTopProducts).catch(() => undefined);
    apiProxy("/admin/promo-codes/stats").then(setPromoStats).catch(() => undefined);
    apiProxy("/admin/analytics/visitor-insights?days=30").then(setVisitorInsights).catch(() => undefined);
    apiProxy("/admin/analytics/sales-by-zone?days=30").then(setSalesByZone).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    apiProxy(`/admin/analytics/heatmap?days=30&path=${encodeURIComponent(selectedPath)}`)
      .then(setHeatmap)
      .catch(() => setHeatmap(null));
  }, [selectedPath]);

  const maxFunnelCount = funnel ? Math.max(1, ...funnel.steps.map((s) => s.count)) : 1;

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Comportement utilisateurs" backHref="/admin" />
      <p className="mb-6 text-sm text-muted">
        Pages vues, parcours d&apos;achat et carte de chaleur des clics — collectés sur KatiKati même,
        aucune donnée envoyée à un tiers.
      </p>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Eye size={20} strokeWidth={2} />
          </span>
          <div>
            <p className="font-heading text-xl font-extrabold text-ink">{overview?.totalPageViews ?? "—"}</p>
            <p className="text-xs font-semibold text-muted">Pages vues (30j)</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-100 text-accent-600 dark:bg-accent-500/20">
            <Users size={20} strokeWidth={2} />
          </span>
          <div>
            <p className="font-heading text-xl font-extrabold text-ink">{overview?.uniqueSessions ?? "—"}</p>
            <p className="text-xs font-semibold text-muted">Visiteurs uniques (30j)</p>
          </div>
        </Card>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-heading font-bold text-ink">Profil des visiteurs</h2>
          <p className="mb-3 text-xs text-muted">
            Basé sur les cookies de mesure d&apos;audience acceptés par les visiteurs.
          </p>
          {!visitorInsights ? (
            <p className="text-sm text-muted">Chargement...</p>
          ) : visitorInsights.totalVisitors === 0 ? (
            <p className="text-sm text-muted">Pas encore de données.</p>
          ) : (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2 rounded-2xl bg-surface-soft p-3">
                  <UserPlus size={18} strokeWidth={2} className="flex-shrink-0 text-brand-600" />
                  <div>
                    <p className="font-heading text-lg font-extrabold text-ink">{visitorInsights.newCount}</p>
                    <p className="text-[11px] font-semibold text-muted">Nouveaux visiteurs</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl bg-surface-soft p-3">
                  <RotateCcw size={18} strokeWidth={2} className="flex-shrink-0 text-brand-600" />
                  <div>
                    <p className="font-heading text-lg font-extrabold text-ink">{visitorInsights.returningCount}</p>
                    <p className="text-[11px] font-semibold text-muted">Visiteurs récurrents</p>
                  </div>
                </div>
              </div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Appareils</p>
              <div className="mb-4 space-y-1.5">
                {Object.entries(visitorInsights.deviceCounts).map(([device, count]) => {
                  const Icon = DEVICE_ICONS[device] ?? Monitor;
                  const pct = Math.round((count / visitorInsights.totalVisitors) * 100);
                  return (
                    <div key={device} className="flex items-center gap-2 text-sm">
                      <Icon size={14} strokeWidth={2} className="flex-shrink-0 text-muted" />
                      <span className="w-20 flex-shrink-0 capitalize text-ink">{device}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-soft">
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-9 flex-shrink-0 text-right text-xs text-muted">{pct}%</span>
                    </div>
                  );
                })}
              </div>
              {visitorInsights.topReferrers.length > 0 && (
                <>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Provenance</p>
                  <div className="space-y-1">
                    {visitorInsights.topReferrers.map((r) => (
                      <div key={r.referrer} className="flex items-center justify-between text-sm">
                        <span className="truncate text-ink">{r.referrer}</span>
                        <span className="flex-shrink-0 font-semibold text-brand-600">{r.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-heading font-bold text-ink">
            <MapPin size={18} strokeWidth={2} />
            Ventes par zone — Sénégal
          </h2>
          <p className="mb-3 text-xs text-muted">D&apos;après la ville de livraison ou de retrait des commandes.</p>
          {!salesByZone ? (
            <p className="text-sm text-muted">Chargement...</p>
          ) : salesByZone.length === 0 ? (
            <p className="text-sm text-muted">Pas encore de commandes livrées ou retirées.</p>
          ) : (
            <SenegalSalesMap zones={salesByZone} />
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Pages les plus vues</h2>
        {!overview || overview.topPages.length === 0 ? (
          <p className="text-sm text-muted">Pas encore de données.</p>
        ) : (
          <div className="space-y-2">
            {overview.topPages.map((p) => (
              <div key={p.path} className="flex items-center justify-between text-sm">
                <span className="truncate font-mono text-ink">{p.path}</span>
                <span className="font-semibold text-brand-600">{p.views}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Produits les plus vus</h2>
        {!topProducts || topProducts.length === 0 ? (
          <p className="text-sm text-muted">Pas encore de données.</p>
        ) : (
          <div className="space-y-2">
            {topProducts.map((p) => (
              <div key={p.articleId} className="flex items-center justify-between text-sm">
                <div className="min-w-0">
                  <p className="truncate text-ink">{p.title}</p>
                  <p className="text-xs text-muted">
                    {p.seller?.firstName} {p.seller?.lastName} · {p.price.toLocaleString("fr-FR")} FCFA
                  </p>
                </div>
                <span className="flex-shrink-0 font-semibold text-brand-600">{p.views} vues</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-heading font-bold text-ink">Codes promo</h2>
          <Link href="/admin/promo-codes" className="text-xs font-semibold text-brand-600">
            Gérer →
          </Link>
        </div>
        {!promoStats ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : promoStats.totalRedemptions === 0 ? (
          <p className="text-sm text-muted">Aucun code promo utilisé pour le moment.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink">
              <strong>{promoStats.totalRedemptions}</strong> utilisation(s) ·{" "}
              <strong>{promoStats.totalDiscountGiven.toLocaleString("fr-FR")} FCFA</strong> remisés au total
            </p>
            <div className="space-y-2">
              {promoStats.topCodes.map((c) => (
                <div key={c.code} className="flex items-center justify-between text-sm">
                  <span className="font-mono text-ink">{c.code}</span>
                  <span className="text-muted">
                    {c.uses} fois · {c.totalDiscount.toLocaleString("fr-FR")} FCFA
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Parcours d&apos;achat</h2>
        {!funnel ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="space-y-3">
            {funnel.steps.map((step, i) => {
              const prev = i > 0 ? funnel.steps[i - 1].count : null;
              const conversion = prev && prev > 0 ? Math.round((step.count / prev) * 100) : null;
              return (
                <div key={step.label}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-ink">{step.label}</span>
                    <span className="font-semibold text-ink">
                      {step.count}
                      {conversion !== null && <span className="ml-1 text-xs text-muted">({conversion}%)</span>}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-soft">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${(step.count / maxFunnelCount) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-ink">Carte de chaleur des clics</h2>
          <select
            value={selectedPath}
            onChange={(e) => setSelectedPath(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-2 text-xs"
          >
            {(overview?.topPages ?? []).map((p) => (
              <option key={p.path} value={p.path}>
                {p.path}
              </option>
            ))}
            {overview && overview.topPages.every((p) => p.path !== "/") && <option value="/">/</option>}
          </select>
        </div>

        <ClickHeatmap points={heatmap?.points ?? []} />

        {heatmap && heatmap.topTargets.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <p className="text-xs font-semibold text-muted">Éléments les plus cliqués</p>
            {heatmap.topTargets.map((t) => (
              <div key={t.targetSelector} className="flex items-center justify-between text-xs">
                <span className="truncate font-mono text-ink">{t.targetSelector}</span>
                <span className="font-semibold text-brand-600">{t.count}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </main>
  );
}
