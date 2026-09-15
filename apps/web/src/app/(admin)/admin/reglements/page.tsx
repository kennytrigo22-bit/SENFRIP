"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, History, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Settlement {
  id: string;
  amount: number;
  status: string;
  payoutMethod: string | null;
  payoutNumber: string | null;
  scheduledWindowEnd: string;
  paidAt: string | null;
  transaction: { reference: string } | null;
  seller: { firstName: string | null; lastName: string | null; phone: string | null };
  subOrderItem: { article: { title: string } };
}

const TABS = [
  { key: "PENDING", label: "En attente" },
  { key: "PAID", label: "Historique (payés)" },
] as const;

function payoutLabel(method: string | null) {
  return method === "WAVE" ? "Wave" : method === "ORANGE_MONEY" ? "Orange Money" : "—";
}

export default function AdminSettlementsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("PENDING");
  const [settlements, setSettlements] = useState<Settlement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reference, setReference] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    setSettlements(null);
    apiProxy(`/admin/vendor-settlements?status=${tab}`)
      .then(setSettlements)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [tab]);

  async function handleConfirm(settlement: Settlement) {
    const ref = reference[settlement.id]?.trim();
    if (!ref) {
      setError("Renseignez la référence de la transaction Wave/Orange Money.");
      return;
    }
    setError(null);
    setBusyId(settlement.id);
    try {
      await apiProxy(`/admin/vendor-settlements/${settlement.id}/confirm-payout`, {
        method: "POST",
        body: JSON.stringify({ reference: ref }),
      });
      setMessage(`Règlement de ${settlement.amount.toLocaleString("fr-FR")} FCFA confirmé.`);
      setSettlements((prev) => prev?.filter((s) => s.id !== settlement.id) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Règlements vendeurs" backHref="/admin" />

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

      {settlements === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : settlements.length === 0 ? (
        <EmptyState
          icon={tab === "PENDING" ? CheckCircle2 : History}
          title={tab === "PENDING" ? "Aucun règlement en attente" : "Aucun règlement payé pour le moment"}
          description={tab === "PENDING" ? "Tous les vendeurs sont à jour." : undefined}
        />
      ) : tab === "PENDING" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {settlements.map((s) => (
            <Card key={s.id}>
              <div className="flex items-center justify-between">
                <p className="font-semibold text-ink">{s.subOrderItem.article.title}</p>
                <Badge variant="warning">Échéance {new Date(s.scheduledWindowEnd).toLocaleDateString("fr-FR")}</Badge>
              </div>
              <p className="text-sm text-muted">
                {s.seller.firstName} {s.seller.lastName} ({s.seller.phone})
              </p>
              <p className="mt-1 font-heading text-xl font-extrabold text-brand-600">
                {s.amount.toLocaleString("fr-FR")} FCFA
              </p>
              <p className="text-sm text-muted">
                À verser via {payoutLabel(s.payoutMethod)}
                {s.payoutNumber ? ` (${s.payoutNumber})` : " — numéro non configuré"}
              </p>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Input
                  placeholder="Référence de la transaction"
                  value={reference[s.id] ?? ""}
                  onChange={(e) => setReference((prev) => ({ ...prev, [s.id]: e.target.value }))}
                  className="flex-1"
                />
                <Button className="gap-1.5" onClick={() => handleConfirm(s)} disabled={busyId === s.id}>
                  <CheckCircle2 size={16} strokeWidth={2.25} />
                  {busyId === s.id ? "..." : "Confirmer"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Effectuez d&apos;abord le virement depuis l&apos;application Wave/Orange Money, puis confirmez ici
                avec la référence obtenue.
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
          {settlements.map((s, index) => (
            <div key={s.id} className={`flex items-center gap-3 px-4 py-3.5 ${index > 0 ? "border-t border-border" : ""}`}>
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-success dark:bg-brand-900/30">
                <Wallet size={16} strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{s.subOrderItem.article.title}</p>
                <p className="truncate text-xs text-muted">
                  {s.seller.firstName} {s.seller.lastName} · {payoutLabel(s.payoutMethod)}
                  {s.payoutNumber ? ` (${s.payoutNumber})` : ""}
                  {s.transaction?.reference && ` · Réf. ${s.transaction.reference}`}
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="font-heading font-bold text-ink">{s.amount.toLocaleString("fr-FR")} FCFA</p>
                {s.paidAt && <p className="text-xs text-muted">{new Date(s.paidAt).toLocaleDateString("fr-FR")}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
