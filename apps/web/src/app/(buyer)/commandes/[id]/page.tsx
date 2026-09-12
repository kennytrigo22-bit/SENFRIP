import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { getOrderStatusLabel, getSubOrderStatusLabel } from "@/lib/order-status";
import { ValidateSubOrderButton } from "@/components/validate-suborder-button";
import { ReviewForm } from "@/components/review-form";

interface OrderDetail {
  id: string;
  status: string;
  receptionMode: string;
  deliveryFee: number;
  itemsTotal: number;
  totalAmount: number;
  createdAt: string;
  deliveryZone: { name: string } | null;
  deliveryAddress: { city: string; quartier: string; repere: string | null } | null;
  pickupPointRelais: { name: string; address: string } | null;
  subOrders: {
    id: string;
    status: string;
    depositDeadlineAt: string;
    validationDeadlineAt: string | null;
    depositPointRelais: { name: string };
    seller: { id: string; firstName: string | null; lastName: string | null };
    items: {
      id: string;
      price: number;
      discountAmount: number;
      article: { title: string; photos: { url: string }[] };
    }[];
  }[];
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
  return { order: (await res.json()) as OrderDetail };
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getOrder(id);
  if ("unauthenticated" in result) redirect("/connexion");
  if ("notFound" in result) notFound();

  const order = result.order;
  const orderStatus = getOrderStatusLabel(order.status, order.receptionMode);
  const isPickup = order.receptionMode === "POINT_RELAIS";

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader
        title="Commande"
        backHref="/commandes"
        action={<Badge variant={orderStatus.variant}>{orderStatus.label}</Badge>}
      />

      <Card className="mb-4 space-y-1 text-sm">
        <p className="text-muted">
          Passée le {new Date(order.createdAt).toLocaleString("fr-FR")}
        </p>
        {order.receptionMode === "POINT_RELAIS" && order.pickupPointRelais && (
          <p className="text-ink/80">
            Retrait au point relais <strong className="text-ink">{order.pickupPointRelais.name}</strong> (
            {order.pickupPointRelais.address})
          </p>
        )}
        {order.receptionMode === "DOMICILE" && order.deliveryAddress && (
          <p className="text-ink/80">
            Livraison à {order.deliveryAddress.quartier}, {order.deliveryAddress.city}
            {order.deliveryZone && ` (zone ${order.deliveryZone.name})`}
          </p>
        )}
      </Card>

      <div className="space-y-4">
        {order.subOrders.map((subOrder) => {
          const subStatus = getSubOrderStatusLabel(subOrder.status, order.receptionMode);
          return (
            <Card key={subOrder.id}>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm text-muted">
                  Vendu par{" "}
                  <Link href={`/vendeur/${subOrder.seller.id}`} className="font-semibold text-ink hover:underline">
                    {subOrder.seller.firstName} {subOrder.seller.lastName?.charAt(0)}.
                  </Link>
                </p>
                <Badge variant={subStatus.variant}>{subStatus.label}</Badge>
              </div>
              {subOrder.status === "EN_ATTENTE_DEPOT" && (
                <p className="mb-2 text-xs text-muted">
                  Dépôt attendu au point relais {subOrder.depositPointRelais.name} avant le{" "}
                  {new Date(subOrder.depositDeadlineAt).toLocaleString("fr-FR")}.
                </p>
              )}
              {subOrder.status === "LIVRE_ATTENTE_VALIDATION" && subOrder.validationDeadlineAt && (
                <>
                  <ValidateSubOrderButton
                    subOrderId={subOrder.id}
                    validationDeadlineAt={subOrder.validationDeadlineAt}
                  />
                  {subOrder.items[0] && (
                    <Link
                      href={`/litiges/nouveau/${subOrder.items[0].id}`}
                      className="mt-2 block text-center text-sm text-danger"
                    >
                      Signaler un problème avec cet article
                    </Link>
                  )}
                </>
              )}
              {subOrder.status === "CONFORME_VALIDE" && (
                <div className="mb-2 rounded-2xl border border-brand-100 bg-brand-50/60 p-3">
                  <p className="mb-2 text-xs font-semibold text-brand-700">
                    Commande validée — laissez un avis à la vendeuse
                  </p>
                  <ReviewForm subOrderId={subOrder.id} />
                </div>
              )}
              {subOrder.status === "LITIGE_SIGNALE" && (
                <p className="mb-2 text-xs text-muted">
                  Signalement en cours d&apos;examen par KatiKati.{" "}
                  <Link href="/litiges" className="text-brand-600">
                    Voir mes litiges →
                  </Link>
                </p>
              )}
              <div className="space-y-2">
                {subOrder.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-surface-soft">
                      {item.article.photos[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.article.photos[0].url} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink">{item.article.title}</p>
                      {item.discountAmount > 0 && (
                        <p className="text-xs font-semibold text-success">
                          Code promo : -{item.discountAmount.toLocaleString("fr-FR")} FCFA
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-medium text-ink">{item.price.toLocaleString("fr-FR")} FCFA</span>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">Articles</span>
          <span className="text-ink">{order.itemsTotal.toLocaleString("fr-FR")} FCFA</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Livraison</span>
          <span className="text-ink">
            {order.deliveryFee === 0 ? "Gratuit" : `${order.deliveryFee.toLocaleString("fr-FR")} FCFA`}
          </span>
        </div>
        <div className="flex justify-between border-t border-border pt-1 font-semibold">
          <span className="text-ink">{isPickup ? "Total à payer au retrait" : "Total à payer à la livraison"}</span>
          <span className="text-ink">{order.totalAmount.toLocaleString("fr-FR")} FCFA</span>
        </div>
      </Card>
    </main>
  );
}
