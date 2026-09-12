"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search, X, ClipboardList } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { getOrderStatusLabel, ORDER_STATUS_KEYS } from "@/lib/order-status";
import { LinkPendingOverlay } from "@/components/ui/link-pending-overlay";

interface OrderRow {
  id: string;
  status: string;
  totalAmount: number;
  receptionMode: string;
  createdAt: string;
  buyer: { id: string; firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
  subOrders: { id: string; status: string; seller: { id: string; firstName: string | null; lastName: string | null } }[];
}

interface VendorOption {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
}

const STATUS_OPTIONS = ORDER_STATUS_KEYS;

const selectClass =
  "h-11 rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function startOfWeek(d: Date) {
  const x = startOfDay(d);
  const day = (x.getDay() + 6) % 7; // lundi = 0
  x.setDate(x.getDate() - day);
  return x;
}
function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function startOfYear(d: Date) {
  return new Date(d.getFullYear(), 0, 1);
}

const PRESETS: { label: string; from: () => Date }[] = [
  { label: "Aujourd'hui", from: () => startOfDay(new Date()) },
  { label: "Cette semaine", from: () => startOfWeek(new Date()) },
  { label: "Ce mois", from: () => startOfMonth(new Date()) },
  { label: "Cette année", from: () => startOfYear(new Date()) },
];

export default function AdminOrdersPage() {
  const [items, setItems] = useState<OrderRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [vendorQuery, setVendorQuery] = useState("");
  const [vendorResults, setVendorResults] = useState<VendorOption[]>([]);
  const [selectedVendor, setSelectedVendor] = useState<VendorOption | null>(null);

  function load() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (dateFrom) params.set("dateFrom", new Date(dateFrom).toISOString());
    if (dateTo) params.set("dateTo", new Date(dateTo).toISOString());
    if (selectedVendor) params.set("sellerId", selectedVendor.id);
    params.set("page", String(page));
    apiProxy(`/orders/admin/all?${params.toString()}`)
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [page, status, dateFrom, dateTo, selectedVendor]);

  useEffect(() => {
    if (vendorQuery.trim().length < 2) {
      setVendorResults([]);
      return;
    }
    const t = setTimeout(() => {
      apiProxy(`/admin/users?role=VENDOR&q=${encodeURIComponent(vendorQuery)}&page=1`)
        .then((data) => setVendorResults(data.items ?? []))
        .catch(() => setVendorResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [vendorQuery]);

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setActivePreset(preset.label);
    setDateFrom(preset.from().toISOString().slice(0, 10));
    setDateTo("");
    setPage(1);
  }

  function resetDates() {
    setActivePreset(null);
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  return (
    <main className="mx-auto w-full max-w-7xl">
      <PageHeader title="Commandes" backHref="/admin" />

      <Card className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={16}
              strokeWidth={2}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (setPage(1), load())}
              placeholder="Acheteur : nom, téléphone, email..."
              className="h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className={selectClass}
          >
            <option value="">Tous statuts</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {getOrderStatusLabel(s).label}
              </option>
            ))}
          </select>

          <div className="relative min-w-[200px]">
            {selectedVendor ? (
              <span className="flex h-11 items-center gap-2 rounded-xl border border-brand-300 bg-brand-50 px-3 text-sm font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                {selectedVendor.firstName} {selectedVendor.lastName}
                <button
                  onClick={() => {
                    setSelectedVendor(null);
                    setVendorQuery("");
                    setPage(1);
                  }}
                  aria-label="Retirer le filtre vendeur"
                >
                  <X size={14} strokeWidth={2.5} />
                </button>
              </span>
            ) : (
              <input
                value={vendorQuery}
                onChange={(e) => setVendorQuery(e.target.value)}
                placeholder="Filtrer par vendeur..."
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            )}
            {!selectedVendor && vendorResults.length > 0 && (
              <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-border bg-surface shadow-pop">
                {vendorResults.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setSelectedVendor(v);
                      setVendorResults([]);
                      setPage(1);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-surface-soft"
                  >
                    <span className="text-ink">
                      {v.firstName} {v.lastName}
                    </span>
                    <span className="text-xs text-muted">{v.phone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button size="sm" onClick={() => (setPage(1), load())}>
            Rechercher
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Période :</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              onClick={() => applyPreset(preset)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                activePreset === preset.label ? "bg-brand-600 text-white" : "bg-surface-soft text-ink hover:bg-brand-50"
              }`}
            >
              {preset.label}
            </button>
          ))}
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setActivePreset(null);
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          <span className="text-xs text-muted">à</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setActivePreset(null);
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-surface px-2 text-xs"
          />
          {(dateFrom || dateTo || activePreset) && (
            <button onClick={resetDates} className="text-xs font-semibold text-brand-600 hover:underline">
              Réinitialiser
            </button>
          )}
        </div>
      </Card>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {items === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aucune commande" description="Aucune commande ne correspond à ces filtres." />
      ) : (
        <>
          <p className="mb-2 px-1 text-xs font-semibold text-muted">{total} commande(s)</p>
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {items.map((order, index) => {
              const status = getOrderStatusLabel(order.status, order.receptionMode);
              const sellers = Array.from(
                new Map(order.subOrders.map((so) => [so.seller.id, so.seller])).values(),
              );
              return (
                <Link
                  key={order.id}
                  href={`/admin/commandes/${order.id}`}
                  className={`relative flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-soft sm:flex-nowrap ${index > 0 ? "border-t border-border" : ""}`}
                >
                  <LinkPendingOverlay />
                  <span className="w-24 flex-shrink-0 text-xs text-muted">
                    {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {order.buyer.firstName} {order.buyer.lastName}
                    </p>
                    <p className="truncate text-xs text-muted">
                      Vendeur(s) : {sellers.map((s) => `${s.firstName} ${s.lastName}`).join(", ")}
                    </p>
                  </div>
                  <Badge variant={status.variant} className="flex-shrink-0">
                    {status.label}
                  </Badge>
                  <span className="w-28 flex-shrink-0 text-right font-semibold text-ink">
                    {order.totalAmount.toLocaleString("fr-FR")} FCFA
                  </span>
                  <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3 text-sm">
              {page > 1 && (
                <Button size="sm" variant="outline" onClick={() => setPage((p) => p - 1)}>
                  ← Précédent
                </Button>
              )}
              <span className="text-muted">
                {page} / {totalPages}
              </span>
              {page < totalPages && (
                <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)}>
                  Suivant →
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
