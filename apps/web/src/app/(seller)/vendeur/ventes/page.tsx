"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Truck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { getSubOrderStatusLabel } from "@/lib/order-status";
import { cn } from "@/lib/utils";

interface SubOrderSummary {
  id: string;
  status: string;
  depositCode: string;
  depositDeadlineAt: string;
  depositPointRelais: { name: string };
  order: { createdAt: string; receptionMode: string };
  items: {
    id: string;
    price: number;
    sellerNetAmount: number;
    discountAmount: number;
    article: { title: string; photos: { url: string }[] };
  }[];
}

const STATUS_FILTERS = [
  "",
  "EN_ATTENTE_DEPOT",
  "DEPOSE_AU_POINT_RELAIS",
  "EN_COURS_CONSOLIDATION",
  "EN_COURS_LIVRAISON",
  "LIVRE_ATTENTE_VALIDATION",
  "CONFORME_VALIDE",
  "LITIGE_SIGNALE",
  "LIVRAISON_REFUSEE",
  "ANNULEE",
];

export default function SellerSalesPage() {
  const router = useRouter();
  const [subOrders, setSubOrders] = useState<SubOrderSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    apiProxy("/sub-orders/mine")
      .then(setSubOrders)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
        else setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (!subOrders) return null;
    return subOrders.filter((so) => {
      if (status && so.status !== status) return false;
      if (q.trim() && !so.items.some((i) => i.article.title.toLowerCase().includes(q.trim().toLowerCase()))) {
        return false;
      }
      const createdAt = new Date(so.order.createdAt);
      if (dateFrom && createdAt < new Date(dateFrom)) return false;
      if (dateTo && createdAt > new Date(`${dateTo}T23:59:59`)) return false;
      return true;
    });
  }, [subOrders, status, q, dateFrom, dateTo]);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes ventes" backHref="/vendeur" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <Card className="mb-4 space-y-3">
        <div className="relative">
          <Search size={16} strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un article vendu..."
            className="h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s || "TOUS"}
              onClick={() => setStatus(s)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                status === s ? "bg-brand-600 text-white" : "bg-surface-soft text-ink hover:bg-brand-50",
              )}
            >
              {s ? getSubOrderStatusLabel(s).label : "Tous"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Période :</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          <span className="text-xs text-muted">à</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          {(dateFrom || dateTo || status || q) && (
            <button
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setStatus("");
                setQ("");
              }}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Réinitialiser
            </button>
          )}
        </div>
      </Card>

      {filtered === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="Aucune vente"
          description={subOrders?.length ? "Aucune vente ne correspond à ces filtres." : "Vos ventes et leurs dépôts en point relais s'afficheront ici."}
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {filtered.map((subOrder) => {
            const statusInfo = getSubOrderStatusLabel(subOrder.status, subOrder.order.receptionMode);
            const netTotal = subOrder.items.reduce((sum, i) => sum + i.sellerNetAmount, 0);
            return (
              <Card key={subOrder.id}>
                <div className="mb-2 flex items-center justify-between">
                  <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                  <span className="text-sm font-heading font-bold text-brand-600">
                    {netTotal.toLocaleString("fr-FR")} FCFA net
                  </span>
                </div>
                <p className="mb-2 text-xs text-muted">
                  {new Date(subOrder.order.createdAt).toLocaleDateString("fr-FR")}
                </p>
                {subOrder.status === "EN_ATTENTE_DEPOT" && (
                  <div className="mb-3 rounded-2xl bg-brand-50 p-3 dark:bg-brand-900/20">
                    <p className="text-xs text-muted">
                      À déposer au point relais <strong className="text-ink">{subOrder.depositPointRelais.name}</strong>{" "}
                      avant le {new Date(subOrder.depositDeadlineAt).toLocaleString("fr-FR")}.
                    </p>
                    <p className="mt-1 text-sm">
                      Code de dépôt à présenter :{" "}
                      <span className="font-mono text-lg font-bold tracking-widest text-brand-600">
                        {subOrder.depositCode}
                      </span>
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  {subOrder.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-surface-soft">
                        {item.article.photos[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.article.photos[0].url} alt="" className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{item.article.title}</p>
                        {item.discountAmount > 0 && (
                          <p className="text-xs font-semibold text-success">
                            Acheté avec code promo (-{item.discountAmount.toLocaleString("fr-FR")} FCFA)
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
