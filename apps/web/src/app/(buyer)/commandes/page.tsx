import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { getOrderStatusLabel } from "@/lib/order-status";
import { LinkPendingOverlay } from "@/components/ui/link-pending-overlay";

interface OrderSummary {
  id: string;
  status: string;
  receptionMode: string;
  totalAmount: number;
  createdAt: string;
  subOrders: { items: { article: { title: string } }[] }[];
}

async function getOrders() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/orders/mine`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as OrderSummary[];
}

export default async function OrdersPage() {
  const orders = await getOrders();
  if (orders === null) redirect("/connexion");

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes commandes" backHref="/dashboard" />

      {orders.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="Aucune commande pour l'instant"
          description="Vos achats et leur suivi apparaîtront ici."
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {orders.map((order) => {
            const status = getOrderStatusLabel(order.status, order.receptionMode);
            const titles = order.subOrders.flatMap((so) => so.items.map((i) => i.article.title)).join(", ");
            return (
              <Link key={order.id} href={`/commandes/${order.id}`} className="relative block rounded-card">
                <LinkPendingOverlay />
                <Card className="active:scale-[0.98]">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted">
                      {new Date(order.createdAt).toLocaleDateString("fr-FR")}
                    </p>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </div>
                  <p className="mt-1.5 truncate text-sm text-muted">{titles}</p>
                  <p className="mt-1 font-heading font-extrabold text-ink">
                    {order.totalAmount.toLocaleString("fr-FR")} FCFA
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
