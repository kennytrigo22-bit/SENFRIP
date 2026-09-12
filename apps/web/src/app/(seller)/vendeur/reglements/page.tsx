import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface Settlement {
  id: string;
  amount: number;
  status: string;
  payoutMethod: string | null;
  payoutNumber: string | null;
  scheduledWindowStart: string;
  scheduledWindowEnd: string;
  paidAt: string | null;
  subOrderItem: { article: { title: string } };
}

const STATUS_LABELS: Record<string, { label: string; variant: "neutral" | "success" | "warning" | "danger" }> = {
  PENDING: { label: "Programmé", variant: "warning" },
  PAID: { label: "Versé", variant: "success" },
  CANCELLED: { label: "Annulé", variant: "neutral" },
};

async function getMySettlements() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/vendor-settlements/mine`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as Settlement[];
}

export default async function SellerSettlementsPage() {
  const settlements = await getMySettlements();
  if (settlements === null) redirect("/connexion");

  const totalPaid = settlements.filter((s) => s.status === "PAID").reduce((sum, s) => sum + s.amount, 0);
  const totalPending = settlements.filter((s) => s.status === "PENDING").reduce((sum, s) => sum + s.amount, 0);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes règlements" backHref="/vendeur" />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:max-w-md">
        <Card className="text-center">
          <p className="text-xs font-semibold text-neutral-400">Déjà versé</p>
          <p className="font-heading text-lg font-extrabold text-success">{totalPaid.toLocaleString("fr-FR")} FCFA</p>
        </Card>
        <Card className="text-center">
          <p className="text-xs font-semibold text-neutral-400">En attente</p>
          <p className="font-heading text-lg font-extrabold text-warning">{totalPending.toLocaleString("fr-FR")} FCFA</p>
        </Card>
      </div>

      {settlements.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Aucun règlement pour le moment"
          description="Vos versements Wave/Orange Money apparaîtront ici après vos premières ventes."
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {settlements.map((s) => {
            const status = STATUS_LABELS[s.status] ?? { label: s.status, variant: "neutral" as const };
            return (
              <Card key={s.id}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-neutral-900">{s.subOrderItem.article.title}</p>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </div>
                <p className="mt-1 font-heading text-lg font-extrabold text-neutral-900">
                  {s.amount.toLocaleString("fr-FR")} FCFA
                </p>
                {s.status === "PENDING" ? (
                  <p className="text-xs text-neutral-500">
                    Versement prévu entre le {new Date(s.scheduledWindowStart).toLocaleString("fr-FR")} et le{" "}
                    {new Date(s.scheduledWindowEnd).toLocaleString("fr-FR")}
                  </p>
                ) : s.status === "PAID" && s.paidAt ? (
                  <p className="text-xs text-neutral-500">
                    Versé le {new Date(s.paidAt).toLocaleString("fr-FR")} via{" "}
                    {s.payoutMethod === "WAVE" ? "Wave" : "Orange Money"} ({s.payoutNumber})
                  </p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
