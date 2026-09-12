"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LifeBuoy, MessageSquareText } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { TICKET_STATUS_LABELS, TICKET_CATEGORY_LABELS } from "@/lib/ticket-status";

const STATUS_FILTERS = ["", "OUVERT", "EN_COURS", "RESOLU", "FERME"] as const;

interface TicketSummary {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  updatedAt: string;
  user: { firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
  messages: { text: string | null }[];
  _count: { messages: number };
}

interface FeedbackEntry {
  id: string;
  category: string;
  rating: number | null;
  message: string;
  createdAt: string;
  user: { firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
}

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<TicketSummary[] | null>(null);
  const [feedback, setFeedback] = useState<FeedbackEntry[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("");
  const [error, setError] = useState<string | null>(null);

  function load() {
    apiProxy(`/admin/tickets${statusFilter ? `?status=${statusFilter}` : ""}`)
      .then(setTickets)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [statusFilter]);
  useEffect(() => {
    apiProxy("/admin/feedback").then(setFeedback).catch(() => setFeedback([]));
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Tickets support" backHref="/admin" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s || "TOUS"}
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              statusFilter === s ? "bg-ink text-bg" : "bg-surface-soft text-ink"
            }`}
          >
            {s ? (TICKET_STATUS_LABELS[s]?.label ?? s) : "Tous"}
          </button>
        ))}
      </div>

      {tickets === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : tickets.length === 0 ? (
        <EmptyState icon={LifeBuoy} title="Aucun ticket" description="Aucun ticket ne correspond à ce filtre." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {tickets.map((t) => {
            const status = TICKET_STATUS_LABELS[t.status] ?? { label: t.status, variant: "neutral" as const };
            const lastMessage = t.messages[0]?.text;
            return (
              <Link key={t.id} href={`/admin/tickets/${t.id}`}>
                <Card className="active:scale-[0.98]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-muted">{t.ticketNumber}</span>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-semibold text-ink">{t.subject}</p>
                  <p className="mt-1 text-xs text-muted">
                    {t.user.firstName} {t.user.lastName} ({t.user.phone ?? t.user.email}) ·{" "}
                    {TICKET_CATEGORY_LABELS[t.category] ?? t.category}
                  </p>
                  {lastMessage && <p className="mt-1 truncate text-xs text-muted">{lastMessage}</p>}
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <h2 className="mb-3 mt-8 flex items-center gap-2 font-heading font-bold text-ink">
        <MessageSquareText size={18} strokeWidth={2} />
        Suggestions & avis site ({feedback?.length ?? 0})
      </h2>
      {feedback === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : feedback.length === 0 ? (
        <p className="text-sm text-muted">Aucun retour pour l&apos;instant.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {feedback.map((f) => (
            <Card key={f.id}>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="brand">{f.category}</Badge>
                {f.rating && <span className="text-sm font-semibold text-amber-500">{f.rating} / 5</span>}
              </div>
              <p className="mt-1.5 text-sm text-ink">{f.message}</p>
              <p className="mt-1 text-xs text-muted">
                {f.user.firstName} {f.user.lastName} · {new Date(f.createdAt).toLocaleDateString("fr-FR")}
              </p>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
