"use client";

import { FormEvent, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { DISPUTE_STATUS_LABELS } from "@/lib/dispute-status";

interface DisputeDetail {
  id: string;
  status: string;
  reason: string;
  description: string;
  decisionNote: string | null;
  recoveryDeadlineAt: string | null;
  refundMethod: string | null;
  refundNumber: string | null;
  refundedAt: string | null;
  photos: { url: string }[];
  subOrderItem: { article: { title: string; photos: { url: string }[] } };
  subOrder: { depositPointRelais: { name: string; address: string; city: string } };
}

export default function DisputeDetailPage() {
  const params = useParams<{ id: string }>();
  const [dispute, setDispute] = useState<DisputeDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<"WAVE" | "ORANGE_MONEY" | "">("");
  const [number, setNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [depositing, setDepositing] = useState(false);

  function load() {
    apiProxy(`/disputes/${params.id}`)
      .then(setDispute)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [params.id]);

  async function handleConfirmDeposit() {
    setError(null);
    setDepositing(true);
    try {
      await apiProxy(`/disputes/${params.id}/confirm-return-deposit`, { method: "POST" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setDepositing(false);
    }
  }

  async function handleSubmitRefundDetails(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!method) {
      setError("Choisissez un moyen de remboursement.");
      return;
    }
    setSubmitting(true);
    try {
      await apiProxy(`/disputes/${params.id}/refund-details`, {
        method: "POST",
        body: JSON.stringify({ method, number }),
      });
      setSuccess(true);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!dispute) {
    return (
      <main className="mx-auto max-w-md px-5 py-8">
        <p className="text-sm text-muted">Chargement...</p>
      </main>
    );
  }

  const status = DISPUTE_STATUS_LABELS[dispute.status] ?? { label: dispute.status, variant: "neutral" as const };
  const canSubmitRefundDetails =
    (dispute.status === "FONDE_ATTENTE_RECUPERATION" || dispute.status === "ARTICLE_RECUPERE") &&
    !dispute.refundMethod;

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader
        title={dispute.subOrderItem.article.title}
        backHref="/litiges"
        action={<Badge variant={status.variant}>{status.label}</Badge>}
      />

      <Card className="mb-4 space-y-2 text-sm">
        <p>
          <span className="text-muted">Motif : </span>
          {dispute.reason}
        </p>
        <p className="whitespace-pre-wrap text-ink/80">{dispute.description}</p>
        <div className="flex flex-wrap gap-2">
          {dispute.photos.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.url} src={p.url} alt="" className="h-20 w-20 rounded-lg object-cover" />
          ))}
        </div>
      </Card>

      {dispute.decisionNote && (
        <Alert variant={dispute.status === "REJETE" ? "danger" : "neutral"} className="mb-4">
          Décision KatiKati : {dispute.decisionNote}
        </Alert>
      )}

      {dispute.status === "FONDE_ATTENTE_RECUPERATION" && (
        <Card className="mb-4 space-y-2">
          <p className="text-sm text-ink">
            Déposez l&apos;article au point relais{" "}
            <strong>{dispute.subOrder.depositPointRelais.name}</strong> (
            {dispute.subOrder.depositPointRelais.address}, {dispute.subOrder.depositPointRelais.city})
            {dispute.recoveryDeadlineAt && (
              <> avant le {new Date(dispute.recoveryDeadlineAt).toLocaleString("fr-FR")}</>
            )}
            .
          </p>
          <FieldError message={error ?? undefined} />
          <Button onClick={handleConfirmDeposit} loading={depositing} className="w-full">
            J&apos;ai déposé l&apos;article au point relais
          </Button>
        </Card>
      )}

      {canSubmitRefundDetails && (
        <Card className="mb-4">
          <h2 className="mb-2 font-medium">Moyen de remboursement</h2>
          <form onSubmit={handleSubmitRefundDetails} className="space-y-3">
            <div>
              <Label htmlFor="method">Moyen</Label>
              <select
                id="method"
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="h-11 w-full rounded-lg border border-neutral-300 bg-surface px-3 text-sm"
              >
                <option value="">—</option>
                <option value="WAVE">Wave</option>
                <option value="ORANGE_MONEY">Orange Money</option>
              </select>
            </div>
            <div>
              <Label htmlFor="number">Numéro</Label>
              <Input
                id="number"
                placeholder="+221771234567"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                required
              />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Valider
            </Button>
          </form>
        </Card>
      )}

      {dispute.refundMethod && dispute.status !== "REMBOURSE" && (
        <Card className="mb-4 text-sm text-neutral-600">
          Remboursement prévu via {dispute.refundMethod === "WAVE" ? "Wave" : "Orange Money"} (
          {dispute.refundNumber})
        </Card>
      )}

      {success && <Alert variant="success">Moyen de remboursement enregistré.</Alert>}

      {dispute.status === "REMBOURSE" && dispute.refundedAt && (
        <Alert variant="success">
          Remboursé le {new Date(dispute.refundedAt).toLocaleString("fr-FR")} via{" "}
          {dispute.refundMethod === "WAVE" ? "Wave" : "Orange Money"}.
        </Alert>
      )}
    </main>
  );
}
