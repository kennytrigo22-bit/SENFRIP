"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LifeBuoy, MessageSquareText, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { TICKET_STATUS_LABELS, TICKET_CATEGORY_LABELS } from "@/lib/ticket-status";

interface TicketSummary {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  updatedAt: string;
  messages: { text: string | null }[];
  _count: { messages: number };
}

export default function SupportPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/tickets/mine")
      .then(setTickets)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
        else setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader
        title="Support"
        backHref="/dashboard"
        action={
          <Link href="/support/nouveau">
            <Button size="sm" className="flex items-center gap-1.5">
              <Plus size={16} strokeWidth={2.5} />
              Nouveau
            </Button>
          </Link>
        }
      />

      <Link href="/support/avis">
        <Card className="mb-5 flex items-center gap-3 active:scale-[0.98]">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <MessageSquareText size={18} strokeWidth={2} />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-ink">Donner votre avis sur KatiKati</p>
            <p className="text-xs text-muted">Suggestion, avis, note du site</p>
          </div>
        </Card>
      </Link>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {tickets === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title="Aucun ticket pour l'instant"
          description="Besoin d'aide ? Créez un ticket et notre équipe vous répondra rapidement."
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const status = TICKET_STATUS_LABELS[t.status] ?? { label: t.status, variant: "neutral" as const };
            const lastMessage = t.messages[0]?.text;
            return (
              <Link key={t.id} href={`/support/${t.id}`}>
                <Card className="active:scale-[0.98]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-neutral-400">{t.ticketNumber}</span>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold text-ink">{t.subject}</p>
                  <div className="mt-1 flex items-center justify-between">
                    <p className="truncate text-xs text-muted">
                      {TICKET_CATEGORY_LABELS[t.category] ?? t.category}
                      {lastMessage ? ` — ${lastMessage}` : ""}
                    </p>
                    <span className="flex-shrink-0 text-xs text-muted">{t._count.messages}</span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
