"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";

const STATUS_LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  BROUILLON: { label: "Brouillon", variant: "neutral" },
  EN_ATTENTE_MODERATION: { label: "En attente", variant: "warning" },
  EN_LIGNE: { label: "En ligne", variant: "success" },
  RESERVE: { label: "Réservé", variant: "warning" },
  VENDU: { label: "Vendu", variant: "brand" },
  RETIRE: { label: "Retiré", variant: "neutral" },
  REFUSE: { label: "Refusé", variant: "danger" },
};

const STATUS_FILTERS = ["", "EN_LIGNE", "VENDU", "RESERVE", "EN_ATTENTE_MODERATION", "RETIRE", "REFUSE", "BROUILLON"];

interface AdminArticle {
  id: string;
  title: string;
  price: number;
  status: string;
  quantityAvailable: number;
  quantitySold: number;
  soldUnits: number;
  buyers: string[];
  createdAt: string;
  photos: { url: string }[];
  seller: { id: string; firstName: string | null; lastName: string | null; phone: string | null };
}

interface ListResponse {
  items: AdminArticle[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function AdminArticlesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sellerId = searchParams.get("sellerId") ?? "";

  const [data, setData] = useState<ListResponse | null>(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (sellerId) params.set("sellerId", sellerId);
    if (q.trim()) params.set("q", q.trim());
    params.set("page", String(page));
    apiProxy(`/admin/articles?${params.toString()}`)
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }, [status, sellerId, q, page]);

  useEffect(load, [load]);

  async function handleDelete(id: string) {
    if (confirmingId !== id) {
      setConfirmingId(id);
      return;
    }
    setBusyId(id);
    setError(null);
    try {
      const result = await apiProxy(`/admin/articles/${id}`, { method: "DELETE" });
      setMessage(
        result.deleted
          ? "Article supprimé définitivement."
          : (result.message ?? "Article retiré du catalogue."),
      );
      setTimeout(() => setMessage(null), 5000);
      setConfirmingId(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Articles" backHref="/admin" />

      {sellerId && (
        <div className="mb-4 flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-2 text-sm text-brand-700">
          <span>Filtré sur un vendeur spécifique</span>
          <button
            onClick={() => router.push("/admin/articles")}
            className="font-semibold underline underline-offset-2"
          >
            Réinitialiser
          </button>
        </div>
      )}

      {message && (
        <div className="mb-4 rounded-2xl bg-brand-50 px-4 py-2 text-sm text-brand-700">{message}</div>
      )}
      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s || "TOUS"}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              status === s ? "bg-ink text-bg" : "bg-surface-soft text-ink"
            }`}
          >
            {s ? (STATUS_LABELS[s]?.label ?? s) : "Tous"}
          </button>
        ))}
      </div>

      <Input
        placeholder="Rechercher un article ou un vendeur..."
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPage(1);
        }}
        className="mb-4"
      />

      {data === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : data.items.length === 0 ? (
        <EmptyState icon={Package} title="Aucun article" description="Aucun article ne correspond à ce filtre." />
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {data.items.map((article) => {
              const statusInfo = STATUS_LABELS[article.status] ?? { label: article.status, variant: "neutral" as const };
              return (
                <Card key={article.id} className="flex items-start gap-3">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-surface-soft">
                    {article.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={article.photos[0].url} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-heading font-bold text-ink">{article.title}</p>
                      <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                    </div>
                    <p className="text-sm font-semibold text-brand-600">
                      {article.price.toLocaleString("fr-FR")} FCFA
                      {article.quantityAvailable > 1 && ` · ${article.quantityAvailable} en stock`}
                    </p>
                    <button
                      onClick={() => router.push(`/admin/articles?sellerId=${article.seller.id}`)}
                      className="mt-0.5 text-xs text-muted underline-offset-2 hover:underline"
                    >
                      Vendeur : {article.seller.firstName} {article.seller.lastName}
                      {article.seller.phone ? ` (${article.seller.phone})` : ""}
                    </button>
                    {article.buyers.length > 0 && (
                      <p className="mt-0.5 text-xs text-muted">
                        {article.buyers.length === 1
                          ? `Acheté par ${article.buyers[0]}`
                          : `Acheté par ${article.buyers.length} clients : ${article.buyers.join(", ")}`}
                        {article.soldUnits > article.buyers.length && ` (${article.soldUnits} unités)`}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <IconActionButton
                        icon={Trash2}
                        label={confirmingId === article.id ? "Confirmer la suppression ?" : "Supprimer"}
                        tone="danger"
                        showLabel
                        onClick={() => handleDelete(article.id)}
                        disabled={busyId === article.id}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between text-sm text-muted">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={data.page <= 1}
              className="flex items-center gap-1 disabled:opacity-30"
            >
              <ChevronLeft size={16} /> Précédent
            </button>
            <span>
              Page {data.page} / {data.totalPages || 1} ({data.total} article{data.total > 1 ? "s" : ""})
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={data.page >= data.totalPages}
              className="flex items-center gap-1 disabled:opacity-30"
            >
              Suivant <ChevronRight size={16} />
            </button>
          </div>
        </>
      )}
    </main>
  );
}

export default function AdminArticlesPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Chargement...</p>}>
      <AdminArticlesContent />
    </Suspense>
  );
}
