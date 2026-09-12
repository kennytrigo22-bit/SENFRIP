import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { DISPUTE_STATUS_LABELS } from "@/lib/dispute-status";

interface DisputeSummary {
  id: string;
  status: string;
  reason: string;
  createdAt: string;
  subOrderItem: { article: { title: string } };
}

async function getMyDisputes() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/disputes/mine`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as DisputeSummary[];
}

export default async function MyDisputesPage() {
  const disputes = await getMyDisputes();
  if (disputes === null) redirect("/connexion");

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Mes litiges" backHref="/dashboard" />

      {disputes.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Aucun litige signalé"
          description="Tout s'est bien passé sur vos commandes jusqu'ici."
        />
      ) : (
        <div className="space-y-3">
          {disputes.map((d) => {
            const status = DISPUTE_STATUS_LABELS[d.status] ?? { label: d.status, variant: "neutral" as const };
            return (
              <Link key={d.id} href={`/litiges/${d.id}`}>
                <Card className="transition-colors active:bg-surface-soft">
                  <div className="flex items-center justify-between">
                    <p className="font-heading font-bold text-ink">{d.subOrderItem.article.title}</p>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">{d.reason}</p>
                  <p className="mt-1 text-xs text-muted/70">
                    {new Date(d.createdAt).toLocaleString("fr-FR")}
                  </p>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
