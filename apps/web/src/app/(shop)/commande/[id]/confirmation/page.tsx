import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface OrderSummary {
  id: string;
  totalAmount: number;
  receptionMode: string;
  pickupPointRelais: { name: string } | null;
}

async function getOrder(id: string) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return { unauthenticated: true as const };

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/orders/${id}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (res.status === 404) return { notFound: true as const };
  if (!res.ok) return { unauthenticated: true as const };
  return { order: (await res.json()) as OrderSummary };
}

export default async function OrderConfirmationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getOrder(id);
  if ("unauthenticated" in result) redirect("/connexion");
  if ("notFound" in result) notFound();

  const order = result.order;
  const isPickup = order.receptionMode === "POINT_RELAIS";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-8 text-center">
      <Card>
        <p className="animate-float text-4xl">🎉</p>
        <h1 className="mt-3 font-heading text-2xl font-extrabold text-ink">Commande confirmée !</h1>
        <p className="mt-2 text-sm text-muted">
          {isPickup ? "Total à payer au retrait" : "Total à payer à la livraison"} :{" "}
          <strong className="text-ink">{order.totalAmount.toLocaleString("fr-FR")} FCFA</strong>
        </p>
        {order.receptionMode === "POINT_RELAIS" && order.pickupPointRelais && (
          <p className="mt-1 text-sm text-muted">
            Vous serez notifié quand votre commande sera prête au point relais{" "}
            {order.pickupPointRelais.name}.
          </p>
        )}
        <div className="mt-6 space-y-2">
          <Link href={`/commandes/${order.id}`}>
            <Button className="w-full">Suivre ma commande</Button>
          </Link>
          <Link href="/">
            <Button variant="outline" className="w-full">
              Continuer mes achats
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
