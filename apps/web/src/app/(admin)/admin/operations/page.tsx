"use client";

import { FormEvent, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";

interface PendingDeposit {
  id: string;
  depositCode: string;
  depositDeadlineAt: string;
  depositPointRelais: { name: string };
  seller: { firstName: string | null; lastName: string | null; phone: string | null };
  items: { article: { title: string } }[];
}

interface OpsOrder {
  id: string;
  receptionMode: string;
  totalAmount: number;
  consolidationPointRelais: { id: string; name: string } | null;
  subOrders: { seller: { firstName: string | null; lastName: string | null }; items: { article: { title: string } }[] }[];
}

interface PointRelais {
  id: string;
  name: string;
}

interface AtPointRelaisItem {
  id: string;
  status: string;
  depositedAt: string | null;
  currentPointRelais: { id: string; name: string };
  order: { receptionMode: string };
  seller: { firstName: string | null; lastName: string | null; phone: string | null };
  items: { article: { title: string } }[];
}

const SUB_ORDER_STATUS_LABEL: Record<string, string> = {
  DEPOSE_AU_POINT_RELAIS: "Déposé, en attente de consolidation",
  EN_COURS_CONSOLIDATION: "Consolidation en cours",
  EN_COURS_LIVRAISON: "En cours de livraison / prêt pour retrait",
};

function useMessage() {
  const [message, setMessage] = useState<{ type: "success" | "danger"; text: string } | null>(null);
  function show(type: "success" | "danger", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  }
  return { message, show };
}

export default function AdminOperationsPage() {
  const [pendingDeposits, setPendingDeposits] = useState<PendingDeposit[]>([]);
  const [readyForConsolidation, setReadyForConsolidation] = useState<OpsOrder[]>([]);
  const [readyForDelivery, setReadyForDelivery] = useState<OpsOrder[]>([]);
  const [atPointRelais, setAtPointRelais] = useState<AtPointRelaisItem[]>([]);
  const [pointsRelais, setPointsRelais] = useState<PointRelais[]>([]);
  const [depositCode, setDepositCode] = useState("");
  const [consolidationChoice, setConsolidationChoice] = useState<Record<string, string>>({});
  const [cashInput, setCashInput] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const { message, show } = useMessage();

  function loadAll() {
    apiProxy("/ops/pending-deposits").then(setPendingDeposits).catch(() => setPendingDeposits([]));
    apiProxy("/ops/ready-for-consolidation").then(setReadyForConsolidation).catch(() => setReadyForConsolidation([]));
    apiProxy("/ops/ready-for-delivery").then(setReadyForDelivery).catch(() => setReadyForDelivery([]));
    apiProxy("/ops/at-point-relais").then(setAtPointRelais).catch(() => setAtPointRelais([]));
    apiPublic("/points-relais").then(setPointsRelais).catch(() => setPointsRelais([]));
  }

  useEffect(loadAll, []);

  async function handleConfirmDeposit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiProxy("/ops/confirm-deposit", { method: "POST", body: JSON.stringify({ code: depositCode }) });
      setDepositCode("");
      show("success", "Dépôt confirmé.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function handleConfirmConsolidation(orderId: string, needsPoint: boolean) {
    setError(null);
    try {
      await apiProxy(`/ops/orders/${orderId}/confirm-consolidation`, {
        method: "POST",
        body: JSON.stringify(
          needsPoint ? { consolidationPointRelaisId: consolidationChoice[orderId] } : {},
        ),
      });
      show("success", "Consolidation confirmée.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function handleConfirmDelivery(orderId: string, isPickup: boolean) {
    setError(null);
    const cashCollected = parseInt(cashInput[orderId] ?? "", 10);
    if (Number.isNaN(cashCollected)) {
      setError("Renseignez le montant encaissé.");
      return;
    }
    try {
      await apiProxy(`/ops/orders/${orderId}/confirm-delivery`, {
        method: "POST",
        body: JSON.stringify({ cashCollected }),
      });
      show("success", isPickup ? "Récupération confirmée." : "Livraison confirmée.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function handleRefuseDelivery(orderId: string, isPickup: boolean) {
    setError(null);
    try {
      await apiProxy(`/ops/orders/${orderId}/refuse-delivery`, { method: "POST" });
      show("success", isPickup ? "Non-récupération enregistrée." : "Refus enregistré.");
      loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl">
      <PageHeader title="Opérations point relais" backHref="/admin" />

      {message && <Alert variant={message.type} className="mb-4">{message.text}</Alert>}
      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Confirmer un dépôt</h2>
        <form onSubmit={handleConfirmDeposit} className="flex gap-2">
          <Input
            value={depositCode}
            onChange={(e) => setDepositCode(e.target.value.toUpperCase())}
            placeholder="Code de dépôt (ex. AB3D9F2K)"
            className="flex-1 font-mono uppercase tracking-widest"
          />
          <Button type="submit">Confirmer</Button>
        </form>

        {pendingDeposits.length > 0 && (
          <div className="mt-4 space-y-2">
            {pendingDeposits.map((d) => (
              <div key={d.id} className="rounded-lg border border-border p-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold">{d.depositCode}</span>
                  <Badge variant="warning">{d.depositPointRelais.name}</Badge>
                </div>
                <p className="text-muted">
                  {d.items.map((i) => i.article.title).join(", ")} — {d.seller.firstName} {d.seller.lastName}
                </p>
                <p className="text-xs text-muted">
                  Avant le {new Date(d.depositDeadlineAt).toLocaleString("fr-FR")}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Prêtes pour consolidation ({readyForConsolidation.length})</h2>
        {readyForConsolidation.length === 0 ? (
          <p className="text-sm text-muted">Aucune commande en attente.</p>
        ) : (
          <div className="space-y-3">
            {readyForConsolidation.map((order) => {
              const needsPoint = !order.consolidationPointRelais;
              return (
                <div key={order.id} className="rounded-lg border border-border p-3">
                  <p className="text-sm text-muted">
                    {order.subOrders.flatMap((so) => so.items.map((i) => i.article.title)).join(", ")}
                  </p>
                  {needsPoint ? (
                    <div className="mt-2 flex gap-2">
                      <select
                        value={consolidationChoice[order.id] ?? ""}
                        onChange={(e) =>
                          setConsolidationChoice((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="h-9 flex-1 rounded-lg border border-border px-2 text-sm"
                      >
                        <option value="">Point relais de consolidation —</option>
                        {pointsRelais.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name}
                          </option>
                        ))}
                      </select>
                      <Button size="sm" onClick={() => handleConfirmConsolidation(order.id, true)}>
                        Confirmer
                      </Button>
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-muted">
                        Point de consolidation : {order.consolidationPointRelais!.name}
                      </span>
                      <Button size="sm" onClick={() => handleConfirmConsolidation(order.id, false)}>
                        Confirmer
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="mb-6">
        <h2 className="mb-3 font-heading font-bold text-ink">Prêtes pour livraison / retrait ({readyForDelivery.length})</h2>
        {readyForDelivery.length === 0 ? (
          <p className="text-sm text-muted">Aucune commande en attente.</p>
        ) : (
          <div className="space-y-3">
            {readyForDelivery.map((order) => {
              const isPickup = order.receptionMode === "POINT_RELAIS";
              return (
                <div key={order.id} className="rounded-lg border border-border p-3">
                  <p className="text-sm text-muted">
                    {order.subOrders.flatMap((so) => so.items.map((i) => i.article.title)).join(", ")}
                  </p>
                  <p className="text-sm font-semibold">Total : {order.totalAmount.toLocaleString("fr-FR")} FCFA</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Input
                      type="number"
                      placeholder={isPickup ? "Montant encaissé au retrait" : "Montant encaissé"}
                      value={cashInput[order.id] ?? ""}
                      onChange={(e) => setCashInput((prev) => ({ ...prev, [order.id]: e.target.value }))}
                      className="h-9 w-40"
                    />
                    <Button size="sm" onClick={() => handleConfirmDelivery(order.id, isPickup)}>
                      {isPickup ? "Confirmer la récupération" : "Confirmer la livraison"}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleRefuseDelivery(order.id, isPickup)}>
                      {isPickup ? "Non-récupération" : "Refus acheteur"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-heading font-bold text-ink">Articles au point relais ({atPointRelais.length})</h2>
        {atPointRelais.length === 0 ? (
          <p className="text-sm text-muted">Aucun article actuellement au point relais.</p>
        ) : (
          <div className="space-y-3">
            {atPointRelais.map((so) => (
              <div key={so.id} className="rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="warning">{so.currentPointRelais.name}</Badge>
                  <Badge variant="neutral">
                    {so.order.receptionMode === "POINT_RELAIS" ? "Retrait client" : "Livraison à domicile"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted">
                  {so.items.map((i) => i.article.title).join(", ")} — {so.seller.firstName} {so.seller.lastName}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {SUB_ORDER_STATUS_LABEL[so.status] ?? so.status}
                  {so.depositedAt ? ` — déposé le ${new Date(so.depositedAt).toLocaleString("fr-FR")}` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </main>
  );
}
