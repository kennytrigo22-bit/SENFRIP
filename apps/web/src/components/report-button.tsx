"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/input";
import { apiProxy, ApiError } from "@/lib/api";

const REASONS = [
  "Article non conforme à la description",
  "Contenu suspect ou frauduleux",
  "Vendeur injoignable ou irrespectueux",
  "Autre",
];

export function ReportButton({ articleId, vendorId }: { articleId: string; vendorId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/reports", {
        method: "POST",
        body: JSON.stringify({ articleId, vendorId, reason, description: description || undefined }),
      });
      setSent(true);
      setOpen(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return <Alert variant="success" className="mt-2">Signalement envoyé, merci.</Alert>;
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-xs text-neutral-500 underline">
        Signaler cet article
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 rounded-lg bg-neutral-50 p-3">
      <p className="mb-2 text-sm font-medium">Signaler cet article</p>
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="mb-2 h-11 w-full rounded-lg border border-neutral-300 bg-surface px-3 text-sm"
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Détails (optionnel)"
        rows={2}
        className="w-full rounded-lg border border-neutral-300 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      <FieldError message={error ?? undefined} />
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
          Annuler
        </Button>
        <Button type="submit" size="sm" loading={submitting}>
          Envoyer le signalement
        </Button>
      </div>
    </form>
  );
}
