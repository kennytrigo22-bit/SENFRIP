"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Ban, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";

interface QueueDispute {
  id: string;
  reason: string;
  description: string;
  photos: { url: string }[];
  buyer: { firstName: string | null; lastName: string | null };
  subOrderItem: {
    article: { title: string; photos: { url: string }[] };
  };
  subOrder: { seller: { firstName: string | null; lastName: string | null } };
}

interface RefundDispute {
  id: string;
  refundMethod: string | null;
  refundNumber: string | null;
  subOrderItem: { price: number; article: { title: string } };
  buyer: { firstName: string | null; lastName: string | null; phone: string | null };
}

interface BanCandidate {
  vendorProfileId: string;
  incidentCount: number;
  user: { firstName: string | null; lastName: string | null; phone: string | null };
}

export default function AdminDisputesPage() {
  const [queue, setQueue] = useState<QueueDispute[] | null>(null);
  const [refunds, setRefunds] = useState<RefundDispute[] | null>(null);
  const [banQueue, setBanQueue] = useState<BanCandidate[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [refs, setRefs] = useState<Record<string, string>>({});
  const [banNotes, setBanNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function loadAll() {
    apiProxy("/admin/disputes").then(setQueue).catch(() => setQueue([]));
    apiProxy("/admin/disputes/awaiting-refund").then(setRefunds).catch(() => setRefunds([]));
    apiProxy("/admin/vendor-sanctions/ban-review-queue").then(setBanQueue).catch(() => setBanQueue([]));
  }

  useEffect(loadAll, []);

  function show(msg: string) {
    setMessage(msg);
    setTimeout(() => setMessage(null), 5000);
  }

  async function decide(id: string, action: "reject" | "uphold") {
    const decisionNote = notes[id]?.trim();
    if (!decisionNote || decisionNote.length < 5) {
      setError("Précisez un motif de décision (au moins 5 caractères).");
      return;
    }
    setError(null);
    setBusyId(id);
    try {
      await apiProxy(`/admin/disputes/${id}/${action}`, { method: "POST", body: JSON.stringify({ decisionNote }) });
      show(action === "reject" ? "Litige rejeté." : "Litige jugé fondé.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRefund(id: string) {
    const reference = refs[id]?.trim();
    if (!reference) {
      setError("Renseignez la référence de la transaction de remboursement.");
      return;
    }
    setError(null);
    setBusyId(id);
    try {
      await apiProxy(`/admin/disputes/${id}/confirm-refund`, { method: "POST", body: JSON.stringify({ reference }) });
      show("Remboursement confirmé.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  async function banVendor(vendorProfileId: string) {
    const note = banNotes[vendorProfileId]?.trim();
    if (!note || note.length < 5) {
      setError("Précisez le motif du bannissement (au moins 5 caractères).");
      return;
    }
    setError(null);
    setBusyId(vendorProfileId);
    try {
      await apiProxy(`/admin/vendor-sanctions/${vendorProfileId}/ban`, { method: "POST", body: JSON.stringify({ note }) });
      show("Vendeur banni.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl">
      <PageHeader title="Litiges" backHref="/admin" />

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      <h2 className="mb-3 font-heading font-bold text-ink">File d&apos;examen ({queue?.length ?? 0})</h2>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {queue?.length === 0 && (
          <div className="lg:col-span-2">
            <EmptyState icon={ShieldCheck} title="Aucun litige en attente" description="La file d'examen est vide." />
          </div>
        )}
        {queue?.map((d) => (
          <Card key={d.id}>
            <p className="font-semibold text-ink">{d.subOrderItem.article.title}</p>
            <p className="text-sm text-muted">
              Acheteur : {d.buyer.firstName} {d.buyer.lastName} · Vendeur : {d.subOrder.seller.firstName}{" "}
              {d.subOrder.seller.lastName}
            </p>
            <p className="mt-1 text-sm">
              <span className="text-muted">Motif : </span>
              {d.reason}
            </p>
            <p className="text-sm text-muted">{d.description}</p>

            <div className="mt-2 flex gap-2 overflow-x-auto">
              <div>
                <p className="text-xs text-muted">Photos vendeur (publication)</p>
                <div className="flex gap-1">
                  {d.subOrderItem.article.photos.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p.url} src={p.url} alt="" className="h-16 w-16 rounded object-cover" />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted">Photos signalement acheteur</p>
                <div className="flex gap-1">
                  {d.photos.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p.url} src={p.url} alt="" className="h-16 w-16 rounded object-cover" />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Input
                placeholder="Motif de la décision"
                value={notes[d.id] ?? ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                className="min-w-[160px] flex-1"
              />
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => decide(d.id, "reject")} disabled={busyId === d.id}>
                <XCircle size={15} strokeWidth={2.25} />
                Rejeter
              </Button>
              <Button size="sm" variant="danger" className="gap-1.5" onClick={() => decide(d.id, "uphold")} disabled={busyId === d.id}>
                <CheckCircle2 size={15} strokeWidth={2.25} />
                Fondé — retour requis
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 font-heading font-bold text-ink">En attente de remboursement ({refunds?.length ?? 0})</h2>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {refunds?.length === 0 && (
          <div className="lg:col-span-2">
            <EmptyState icon={CheckCircle2} title="Aucun remboursement en attente" />
          </div>
        )}
        {refunds?.map((d) => (
          <Card key={d.id}>
            <p className="font-semibold text-ink">{d.subOrderItem.article.title}</p>
            <p className="text-sm text-muted">
              {d.buyer.firstName} {d.buyer.lastName} ({d.buyer.phone})
            </p>
            <p className="mt-1 text-lg font-semibold">{d.subOrderItem.price.toLocaleString("fr-FR")} FCFA</p>
            <p className="text-sm text-muted">
              Via {d.refundMethod === "WAVE" ? "Wave" : d.refundMethod === "ORANGE_MONEY" ? "Orange Money" : "—"}
              {d.refundNumber ? ` (${d.refundNumber})` : " — non renseigné par l'acheteur"}
            </p>
            <div className="mt-2 flex gap-2">
              <Input
                placeholder="Référence de la transaction"
                value={refs[d.id] ?? ""}
                onChange={(e) => setRefs((prev) => ({ ...prev, [d.id]: e.target.value }))}
                className="flex-1"
              />
              <Button className="gap-1.5" onClick={() => confirmRefund(d.id)} disabled={busyId === d.id || !d.refundMethod}>
                <CheckCircle2 size={16} strokeWidth={2.25} />
                Confirmer
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 font-heading font-bold text-ink">Revue avant bannissement ({banQueue?.length ?? 0})</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {banQueue?.length === 0 && (
          <div className="lg:col-span-2">
            <EmptyState icon={ShieldCheck} title="Aucun vendeur à revoir" />
          </div>
        )}
        {banQueue?.map((v) => (
          <Card key={v.vendorProfileId}>
            <div className="flex items-center justify-between">
              <p className="font-semibold text-ink">
                {v.user.firstName} {v.user.lastName} ({v.user.phone})
              </p>
              <Badge variant="danger">{v.incidentCount} incidents</Badge>
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder="Motif du bannissement"
                value={banNotes[v.vendorProfileId] ?? ""}
                onChange={(e) => setBanNotes((prev) => ({ ...prev, [v.vendorProfileId]: e.target.value }))}
                className="flex-1"
              />
              <Button
                variant="danger"
                className="gap-1.5"
                onClick={() => banVendor(v.vendorProfileId)}
                disabled={busyId === v.vendorProfileId}
              >
                <Ban size={16} strokeWidth={2.25} />
                Bannir
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </main>
  );
}
