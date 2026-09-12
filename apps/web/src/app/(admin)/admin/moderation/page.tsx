"use client";

import { useEffect, useState } from "react";
import { Check, X, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";

interface QueueArticle {
  id: string;
  title: string;
  description: string;
  price: number;
  brand: string | null;
  size: string | null;
  photos: { url: string }[];
  category: { name: string };
  grade: { label: string };
  seller: { firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
}

export default function ModerationPage() {
  const [items, setItems] = useState<QueueArticle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasonDraft, setReasonDraft] = useState<Record<string, string>>({});

  function load() {
    apiProxy("/admin/articles/moderation-queue")
      .then(setItems)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function approve(id: string) {
    setBusyId(id);
    try {
      await apiProxy(`/admin/articles/${id}/approve`, { method: "POST" });
      setItems((prev) => prev?.filter((a) => a.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  async function reject(id: string) {
    const reason = reasonDraft[id]?.trim();
    if (!reason || reason.length < 5) {
      setError("Précisez un motif de refus (au moins 5 caractères).");
      return;
    }
    setBusyId(id);
    try {
      await apiProxy(`/admin/articles/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setItems((prev) => prev?.filter((a) => a.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Modération des articles" backHref="/admin" />

      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      {items === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : items.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="Aucun article en attente" description="La file de modération est vide." />
      ) : (
        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {items.map((article) => (
            <Card key={article.id} className="flex gap-4">
              <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-surface-soft">
                {article.photos[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.photos[0].url} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-heading font-bold text-ink">{article.title}</p>
                <p className="text-sm text-muted">
                  {article.category.name} · {article.grade.label} · {article.price.toLocaleString("fr-FR")} FCFA
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{article.description}</p>
                <p className="mt-1 text-xs text-muted">
                  Vendeur : {article.seller.firstName} {article.seller.lastName} (
                  {article.seller.phone ?? article.seller.email})
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button size="sm" className="gap-1.5" onClick={() => approve(article.id)} disabled={busyId === article.id}>
                    <Check size={15} strokeWidth={2.5} />
                    Approuver
                  </Button>
                  <input
                    placeholder="Motif de refus"
                    value={reasonDraft[article.id] ?? ""}
                    onChange={(e) =>
                      setReasonDraft((prev) => ({ ...prev, [article.id]: e.target.value }))
                    }
                    className="h-9 min-w-[140px] flex-1 rounded-lg border border-border bg-surface px-2 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                  />
                  <Button
                    size="sm"
                    variant="danger"
                    className="gap-1.5"
                    onClick={() => reject(article.id)}
                    disabled={busyId === article.id}
                  >
                    <X size={15} strokeWidth={2.5} />
                    Refuser
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
