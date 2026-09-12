"use client";

import { useEffect, useState } from "react";
import { Rocket } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";

interface Boost {
  id: string;
  amount: number;
  durationDays: number;
  status: string;
  requestedAt: string;
  endsAt: string | null;
  article: { id: string; title: string; photos: { url: string }[] };
}

const STATUS_LABELS: Record<string, { label: string; variant: "success" | "neutral" | "danger" | "warning" }> = {
  PENDING_PAYMENT: { label: "En attente de validation", variant: "warning" },
  ACTIVE: { label: "Actif", variant: "success" },
  EXPIRED: { label: "Expiré", variant: "neutral" },
  CANCELLED: { label: "Annulé", variant: "danger" },
};

export default function VendorBoostsPage() {
  const [boosts, setBoosts] = useState<Boost[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/listing-boosts/mine")
      .then(setBoosts)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }, []);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes mises en avant" backHref="/vendeur" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {boosts === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : boosts.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="Aucune mise en avant"
          description="Boostez un article en ligne depuis « Mes articles » pour le faire remonter dans le catalogue."
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {boosts.map((b) => {
            const status = STATUS_LABELS[b.status] ?? { label: b.status, variant: "neutral" as const };
            return (
              <Card key={b.id} className="flex gap-3">
                <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-surface-soft">
                  {b.article.photos[0] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={b.article.photos[0].url} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading font-bold text-ink">{b.article.title}</p>
                  <p className="text-sm text-muted">
                    {b.durationDays} j — {b.amount.toLocaleString("fr-FR")} FCFA
                  </p>
                  {b.endsAt && b.status === "ACTIVE" && (
                    <p className="text-xs text-muted">
                      Jusqu&apos;au {new Date(b.endsAt).toLocaleDateString("fr-FR")}
                    </p>
                  )}
                  <Badge variant={status.variant} className="mt-1">
                    {status.label}
                  </Badge>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
