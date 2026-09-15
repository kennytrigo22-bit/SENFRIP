"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";
import { getOrderStatusLabel, getSubOrderStatusLabel } from "@/lib/order-status";

interface OrderDetail {
  id: string;
  status: string;
  receptionMode: string;
  deliveryFee: number;
  itemsTotal: number;
  totalAmount: number;
  createdAt: string;
  buyer: { id: string; firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
  deliveryZone: { name: string } | null;
  deliveryAddress: { city: string; quartier: string; repere: string | null } | null;
  pickupPointRelais: { name: string; address: string } | null;
  consolidationPointRelais: { id: string; name: string } | null;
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
  statusHistory: { id: string; status: string; note: string | null; changedAt: string }[];
}

interface PointRelais {
  id: string;
  name: string;
  city: string;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pointsRelais, setPointsRelais] = useState<PointRelais[]>([]);
  const [consolidationChoice, setConsolidationChoice] = useState("");
  const [cashCollected, setCashCollected] = useState("");

  function load() {
    apiProxy(`/orders/admin/${params.id}`)
      .then(setOrder)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [params.id]);
  useEffect(() => {
    apiPublic("/points-relais").then(setPointsRelais).catch(() => setPointsRelais([]));
  }, []);

  function show(text: string) {
    setMessage(text);
    setTimeout(() => setMessage(null), 5000);
  }

  async function confirmConsolidation() {
    setBusy(true);
    setError(null);
    try {
      await apiProxy(`/ops/orders/${params.id}/confirm-consolidation`, {
        method: "POST",
        body: JSON.stringify(
          order?.consolidationPointRelais ? {} : { consolidationPointRelaisId: consolidationChoice },
        ),
      });
      show("Consolidation confirmée.");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelivery() {
    setBusy(true);
    setError(null);
    const cash = parseInt(cashCollected, 10);
    if (Number.isNaN(cash)) {
      setError("Renseignez le montant encaissé.");
      setBusy(false);
      return;
    }
    try {
      await apiProxy(`/ops/orders/${params.id}/confirm-delivery`, {
        method: "POST",
        body: JSON.stringify({ cashCollected: cash }),
      });
      show("Livraison confirmée.");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function refuseDelivery() {
    setBusy(true);
    setError(null);
    try {
      await apiProxy(`/ops/orders/${params.id}/refuse-delivery`, { method: "POST" });
      show("Refus de livraison enregistré.");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <main className="mx-auto w-full max-w-4xl">
        <PageHeader title="Commande" backHref="/admin/commandes" />
        {error ? <p className="text-sm text-danger">{error}</p> : <p className="text-sm text-muted">Chargement...</p>}
      </main>
    );
  }

  const orderStatus = getOrderStatusLabel(order.status, order.receptionMode);
  const hasDispute = order.subOrders.some((so) => so.status === "LITIGE_SIGNALE");

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader
        title={`Commande #${order.id.slice(-8).toUpperCase()}`}
        backHref="/admin/commandes"
        action={<Badge variant={orderStatus.variant}>{orderStatus.label}</Badge>}
      />

      {message && (
        <Alert variant="success" className="mb-4">
          {message}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {hasDispute && (
        <div className="mb-4 rounded-2xl bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-700/20 dark:text-warning-300">
          Un litige est en cours sur cette commande.{" "}
          <Link href="/admin/litiges" className="font-semibold underline">
            Traiter dans Litiges →
          </Link>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[1fr_320px] lg:items-start lg:gap-6">
        <div>
          <Card className="mb-4 space-y-1 text-sm">
            <p className="font-heading font-bold text-ink">
              {order.buyer.firstName} {order.buyer.lastName}
            </p>
            <p className="text-muted">{order.buyer.phone ?? order.buyer.email}</p>
            <p className="text-muted">Passée le {new Date(order.createdAt).toLocaleString("fr-FR")}</p>
            {order.receptionMode === "POINT_RELAIS" && order.pickupPointRelais && (
              <p className="text-ink">
                Retrait au point relais <strong>{order.pickupPointRelais.name}</strong> ({order.pickupPointRelais.address})
              </p>
            )}
            {order.receptionMode === "DOMICILE" && order.deliveryAddress && (
              <p className="text-ink">
                Livraison à {order.deliveryAddress.quartier}, {order.deliveryAddress.city}
                {order.deliveryZone && ` (zone ${order.deliveryZone.name})`}
              </p>
            )}
          </Card>

          <div className="space-y-4">
            {order.subOrders.map((subOrder) => {
              const subStatus =
                getSubOrderStatusLabel(subOrder.status, order.receptionMode);
              return (
                <Card key={subOrder.id}>
                  <div className="mb-2 flex items-center justify-between">
                    <Link
                      href={`/admin/utilisateurs/${subOrder.seller.id}`}
                      className="text-sm font-semibold text-ink hover:text-brand-600"
                    >
                      Vendu par {subOrder.seller.firstName} {subOrder.seller.lastName}
                    </Link>
                    <Badge variant={subStatus.variant}>{subStatus.label}</Badge>
                  </div>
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
              <span className="text-ink">Total</span>
              <span className="text-ink">{order.totalAmount.toLocaleString("fr-FR")} FCFA</span>
            </div>
          </Card>
        </div>

        <div className="mt-4 space-y-4 lg:mt-0">
          {(order.status === "EN_COURS_CONSOLIDATION" || order.status === "EN_COURS_LIVRAISON") && (
            <Card>
              <h2 className="mb-3 font-heading font-bold text-ink">Actions</h2>
              {order.status === "EN_COURS_CONSOLIDATION" && (
                <div className="space-y-2">
                  {!order.consolidationPointRelais && (
                    <select
                      value={consolidationChoice}
                      onChange={(e) => setConsolidationChoice(e.target.value)}
                      className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
                    >
                      <option value="">Point relais de consolidation —</option>
                      {pointsRelais.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          {pr.name} ({pr.city})
                        </option>
                      ))}
                    </select>
                  )}
                  <Button size="sm" className="w-full" onClick={confirmConsolidation} loading={busy}>
                    Confirmer la consolidation
                  </Button>
                </div>
              )}
              {order.status === "EN_COURS_LIVRAISON" && (
                <div className="space-y-2">
                  <input
                    type="number"
                    value={cashCollected}
                    onChange={(e) => setCashCollected(e.target.value)}
                    placeholder={`Montant encaissé (${order.totalAmount.toLocaleString("fr-FR")} FCFA)`}
                    className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
                  />
                  <Button size="sm" className="w-full" onClick={confirmDelivery} loading={busy}>
                    Confirmer la livraison
                  </Button>
                  <Button size="sm" variant="danger" className="w-full" onClick={refuseDelivery} loading={busy}>
                    Refuser la livraison
                  </Button>
                </div>
              )}
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-heading font-bold text-ink">Historique</h2>
            {order.statusHistory.length === 0 ? (
              <p className="text-sm text-muted">Aucun événement enregistré.</p>
            ) : (
              <div className="space-y-3">
                {order.statusHistory.map((h) => (
                  <div key={h.id} className="border-l-2 border-brand-200 pl-3 text-sm">
                    <p className="font-semibold text-ink">{getOrderStatusLabel(h.status, order.receptionMode).label}</p>
                    <p className="text-xs text-muted">{new Date(h.changedAt).toLocaleString("fr-FR")}</p>
                    {h.note && <p className="text-xs text-muted">{h.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}
