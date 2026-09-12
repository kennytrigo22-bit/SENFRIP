"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { DISPUTE_STATUS_LABELS } from "@/lib/dispute-status";

interface Dispute {
  id: string;
  status: string;
  reason: string;
  description: string;
  recoveryDeadlineAt: string | null;
  photos: { url: string }[];
  subOrderItem: { article: { title: string } };
  subOrder: { depositPointRelais: { name: string; address: string; city: string } };
}

export default function SellerDisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    apiProxy("/disputes/mine/selling")
      .then(setDisputes)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Litiges sur mes ventes" backHref="/vendeur" />

      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      {disputes === null ? (
        <p className="text-sm text-neutral-400">Chargement...</p>
      ) : disputes.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Aucun litige sur vos ventes"
          description="Vos ventes se déroulent sans accroc pour l'instant."
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {disputes.map((d) => {
            const status = DISPUTE_STATUS_LABELS[d.status] ?? { label: d.status, variant: "neutral" as const };
            return (
              <Card key={d.id}>
                <div className="flex items-center justify-between">
                  <p className="font-heading font-bold text-neutral-900">{d.subOrderItem.article.title}</p>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </div>
                <p className="mt-1 text-sm text-neutral-600">{d.reason}</p>
                <p className="mt-1 text-sm text-neutral-500">{d.description}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {d.photos.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={p.url} src={p.url} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  ))}
                </div>

                {d.status === "FONDE_ATTENTE_RECUPERATION" && (
                  <p className="mt-3 text-xs text-neutral-500">
                    En attente du dépôt du retour par l&apos;acheteur au point relais{" "}
                    {d.subOrder.depositPointRelais.name}.
                  </p>
                )}
                {d.status === "ARTICLE_RECUPERE" && (
                  <p className="mt-3 text-xs font-semibold text-brand-700">
                    L&apos;article est disponible au point relais {d.subOrder.depositPointRelais.name} (
                    {d.subOrder.depositPointRelais.address}, {d.subOrder.depositPointRelais.city}) — venez le
                    récupérer quand vous le souhaitez.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
