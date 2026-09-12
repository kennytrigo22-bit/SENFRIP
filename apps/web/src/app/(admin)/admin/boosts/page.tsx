"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, History, Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Boost {
  id: string;
  amount: number;
  durationDays: number;
  status: string;
  requestedAt: string;
  endsAt: string | null;
  payerPhone: string | null;
  article: { id: string; title: string };
  seller: { firstName: string | null; lastName: string | null; phone: string | null };
}

const TABS = [
  { key: "PENDING_PAYMENT", label: "En attente" },
  { key: "HISTORY", label: "Historique" },
] as const;

const STATUS_LABELS: Record<string, { label: string; variant: "success" | "neutral" | "danger" }> = {
  ACTIVE: { label: "Actif", variant: "success" },
  EXPIRED: { label: "Expiré", variant: "neutral" },
  CANCELLED: { label: "Annulé", variant: "danger" },
};

export default function AdminBoostsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("PENDING_PAYMENT");
  const [boosts, setBoosts] = useState<Boost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    setBoosts(null);
    const query = tab === "PENDING_PAYMENT" ? "?status=PENDING_PAYMENT" : "";
    apiProxy(`/admin/listing-boosts${query}`)
      .then((data: Boost[]) => setBoosts(tab === "HISTORY" ? data.filter((b) => b.status !== "PENDING_PAYMENT") : data))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [tab]);

  async function handleValidate(boost: Boost) {
    setError(null);
    setBusyId(boost.id);
    try {
      await apiProxy(`/admin/listing-boosts/${boost.id}/validate`, { method: "PATCH", body: JSON.stringify({}) });
      setMessage(`Boost de ${boost.amount.toLocaleString("fr-FR")} FCFA validé pour "${boost.article.title}".`);
      setBoosts((prev) => prev?.filter((b) => b.id !== boost.id) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Mises en avant" backHref="/admin" />

      <div className="mb-5 flex gap-1 rounded-full bg-surface-soft p-1 sm:w-fit">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex-1 rounded-full px-4 py-2 text-sm font-bold transition-colors sm:flex-none",
              tab === t.key ? "bg-brand-600 text-white" : "text-muted hover:text-ink",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {message && (
        <Alert variant="success" className="mb-4">
          {message}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {boosts === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : boosts.length === 0 ? (
        <EmptyState
          icon={tab === "PENDING_PAYMENT" ? CheckCircle2 : History}
          title={tab === "PENDING_PAYMENT" ? "Aucune demande en attente" : "Aucun boost dans l'historique"}
        />
      ) : tab === "PENDING_PAYMENT" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {boosts.map((b) => (
            <Card key={b.id}>
              <div className="flex items-center justify-between">
                <p className="font-semibold text-ink">{b.article.title}</p>
                <Badge variant="warning">{b.durationDays} j</Badge>
              </div>
              <p className="text-sm text-muted">
                {b.seller.firstName} {b.seller.lastName} ({b.seller.phone})
              </p>
              <p className="mt-1 font-heading text-xl font-extrabold text-brand-600">
                {b.amount.toLocaleString("fr-FR")} FCFA
              </p>
              {b.payerPhone && (
                <p className="text-sm text-ink">
                  Dépôt déclaré depuis : <span className="font-semibold">{b.payerPhone}</span>
                </p>
              )}
              <p className="text-xs text-muted">
                Demandé le {new Date(b.requestedAt).toLocaleDateString("fr-FR")}
              </p>
              <Button
                className="mt-3 gap-1.5"
                onClick={() => handleValidate(b)}
                loading={busyId === b.id}
              >
                <CheckCircle2 size={16} strokeWidth={2.25} />
                Valider le paiement
              </Button>
              <p className="mt-2 text-xs text-muted">
                À faire une fois le paiement Wave/Orange Money reçu du vendeur.
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
          {boosts.map((b, index) => {
            const status = STATUS_LABELS[b.status] ?? { label: b.status, variant: "neutral" as const };
            return (
              <div key={b.id} className={`flex items-center gap-3 px-4 py-3.5 ${index > 0 ? "border-t border-border" : ""}`}>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/20">
                  <Rocket size={16} strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{b.article.title}</p>
                  <p className="truncate text-xs text-muted">
                    {b.seller.firstName} {b.seller.lastName} · {b.durationDays} j
                    {b.endsAt && ` · jusqu'au ${new Date(b.endsAt).toLocaleDateString("fr-FR")}`}
                  </p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="font-heading font-bold text-ink">{b.amount.toLocaleString("fr-FR")} FCFA</p>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
