"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";

interface CartItem {
  quantity: number;
  article: { id: string; title: string; price: number };
}
interface Cart {
  items: CartItem[];
}
interface DeliveryZone {
  id: string;
  name: string;
  price: number;
}
interface PointRelais {
  id: string;
  name: string;
  city: string;
}
interface Address {
  id: string;
  label: string | null;
  city: string;
  quartier: string;
  repere: string | null;
}
interface DiscountPreview {
  promoValid: boolean | null;
  promoMessage?: string;
  perSeller: { sellerId: string; source: "promo" | "bundle" | null; totalDiscount: number }[];
  totalDiscount: number;
}

type ReceptionMode = "DOMICILE" | "POINT_RELAIS";

const selectClass =
  "h-12 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [pointsRelais, setPointsRelais] = useState<PointRelais[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [needsCgvAcceptance, setNeedsCgvAcceptance] = useState(false);

  const [receptionMode, setReceptionMode] = useState<ReceptionMode>("POINT_RELAIS");
  const [deliveryZoneId, setDeliveryZoneId] = useState("");
  const [pickupPointRelaisId, setPickupPointRelaisId] = useState("");
  const [addressId, setAddressId] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newQuartier, setNewQuartier] = useState("");
  const [newRepere, setNewRepere] = useState("");
  const [acceptCgv, setAcceptCgv] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [negotiatedPrices, setNegotiatedPrices] = useState<Record<string, number>>({});

  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [discountPreview, setDiscountPreview] = useState<DiscountPreview | null>(null);

  useEffect(() => {
    apiProxy("/cart")
      .then((c: Cart) => {
        setCart(c);
        // Un prix négocié prime sur le prix catalogue à l'affichage comme au
        // checkout réel (OrdersService.checkout ne fait jamais confiance à
        // ce calcul client, mais l'acheteur doit voir le bon total avant de
        // confirmer).
        Promise.all(
          c.items.map((item) =>
            apiProxy(`/chat/negotiated-price/${item.article.id}`)
              .then((r: { negotiatedPrice: number | null }) => [item.article.id, r.negotiatedPrice] as const)
              .catch(() => [item.article.id, null] as const),
          ),
        ).then((results) => {
          const map: Record<string, number> = {};
          for (const [articleId, price] of results) if (price != null) map[articleId] = price;
          setNegotiatedPrices(map);
        });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      });
    // Sans code promo, la remise multi-articles (Phase 7) peut déjà
    // s'appliquer automatiquement — on l'affiche dès le chargement plutôt
    // que d'attendre que l'acheteur tente un code.
    fetchDiscountPreview();
    apiPublic("/delivery-zones").then(setZones).catch(() => setZones([]));
    apiPublic("/points-relais").then(setPointsRelais).catch(() => setPointsRelais([]));
    apiProxy("/addresses/mine").then(setAddresses).catch(() => setAddresses([]));
    apiProxy("/agreements/accepted/CGV_ACHETEUR")
      .then((r) => setNeedsCgvAcceptance(!r.accepted))
      .catch(() => setNeedsCgvAcceptance(true));
    trackEvent("checkout_start", "/checkout");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Articles" affiche le total au prix catalogue, comme la remise promo —
  // les prix négociés se soustraient ensuite sur leur propre ligne, pour un
  // récapitulatif lisible en cascade (catalogue → remises → total), plutôt
  // que de mélanger un total déjà net avec une ligne de remise séparée.
  const listedItemsTotal = cart?.items.reduce((sum, item) => sum + item.article.price * item.quantity, 0) ?? 0;
  const negotiatedSavings =
    cart?.items.reduce((sum, item) => {
      const negotiated = negotiatedPrices[item.article.id];
      return negotiated != null ? sum + (item.article.price - negotiated) * item.quantity : sum;
    }, 0) ?? 0;
  const itemsTotal = listedItemsTotal - negotiatedSavings;
  const itemsCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const selectedZone = zones.find((z) => z.id === deliveryZoneId);
  const deliveryFee = receptionMode === "DOMICILE" ? (selectedZone?.price ?? 0) : 0;
  const otherDiscount = discountPreview?.totalDiscount ?? 0;
  const grandTotal = itemsTotal + deliveryFee - otherDiscount;
  const usesPromo = discountPreview?.perSeller.some((s) => s.source === "promo") ?? false;
  const usesBundle = discountPreview?.perSeller.some((s) => s.source === "bundle") ?? false;
  const discountLabel =
    usesPromo && usesBundle
      ? `Remise (${promoCode} + multi-articles)`
      : usesPromo
        ? `Remise (${promoCode})`
        : "Remise multi-articles";

  const usingNewAddress = useMemo(() => addressId === "", [addressId]);

  async function fetchDiscountPreview(code?: string) {
    try {
      const result: DiscountPreview = await apiProxy("/orders/preview-discounts", {
        method: "POST",
        body: JSON.stringify(code ? { code } : {}),
      });
      setDiscountPreview(result);
      return result;
    } catch {
      setDiscountPreview(null);
      return null;
    }
  }

  async function applyPromoCode() {
    setPromoError(null);
    if (!promoCode.trim()) return;
    setApplyingPromo(true);
    try {
      const result = await fetchDiscountPreview(promoCode.trim());
      if (result?.promoValid === false) {
        setPromoError(result.promoMessage ?? "Code promo invalide.");
      }
    } catch (err) {
      setPromoError(err instanceof ApiError ? err.message : "Erreur lors de la vérification du code.");
    } finally {
      setApplyingPromo(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!cart || cart.items.length === 0) {
      setError("Votre panier est vide.");
      return;
    }

    const body: Record<string, unknown> = {
      receptionMode,
      acceptCgv: needsCgvAcceptance ? acceptCgv : undefined,
      promoCode: discountPreview?.promoValid === true ? promoCode.trim() : undefined,
    };
    if (receptionMode === "DOMICILE") {
      if (!deliveryZoneId) {
        setError("Choisissez une zone de livraison.");
        return;
      }
      body.deliveryZoneId = deliveryZoneId;
      if (addressId) {
        body.addressId = addressId;
      } else {
        if (!newCity || !newQuartier) {
          setError("Renseignez votre ville et votre quartier.");
          return;
        }
        body.newAddress = { city: newCity, quartier: newQuartier, repere: newRepere || undefined };
      }
    } else {
      if (!pickupPointRelaisId) {
        setError("Choisissez un point relais de retrait.");
        return;
      }
      body.pickupPointRelaisId = pickupPointRelaisId;
    }

    setSubmitting(true);
    try {
      const order = await apiProxy("/orders/checkout", { method: "POST", body: JSON.stringify(body) });
      trackEvent("order_placed", "/checkout");
      router.push(`/commande/${order.id}/confirmation`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!cart) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-8 lg:max-w-6xl lg:px-8">
        <p className="text-sm text-muted">Chargement...</p>
      </main>
    );
  }

  const summary = (
    <div className="space-y-1.5 text-sm">
      <div className="flex justify-between">
        <span className="text-muted">Articles ({itemsCount})</span>
        <span className="font-semibold text-ink">{listedItemsTotal.toLocaleString("fr-FR")} FCFA</span>
      </div>
      {negotiatedSavings > 0 && (
        <div className="flex justify-between">
          <span className="text-success">Prix négociés</span>
          <span className="font-semibold text-success">-{negotiatedSavings.toLocaleString("fr-FR")} FCFA</span>
        </div>
      )}
      {otherDiscount > 0 && (
        <div className="flex justify-between">
          <span className="text-success">{discountLabel}</span>
          <span className="font-semibold text-success">-{otherDiscount.toLocaleString("fr-FR")} FCFA</span>
        </div>
      )}
      <div className="flex justify-between">
        <span className="text-muted">Livraison</span>
        <span className="font-semibold text-ink">
          {deliveryFee === 0 ? "Gratuit" : `${deliveryFee.toLocaleString("fr-FR")} FCFA`}
        </span>
      </div>
      <div className="mt-2 flex justify-between border-t border-border pt-2">
        <span className="font-semibold text-ink">
          {receptionMode === "POINT_RELAIS" ? "Total (paiement au retrait)" : "Total (paiement à la livraison)"}
        </span>
        <span className="font-heading font-extrabold text-accent-600 dark:text-accent-400">{grandTotal.toLocaleString("fr-FR")} FCFA</span>
      </div>
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6 pb-28 lg:max-w-6xl lg:px-8 lg:py-10 lg:pb-10">
      <PageHeader title="Livraison" backHref="/panier" />

      <form onSubmit={handleSubmit} className="lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-8">
        <div className="space-y-4">
          <Card>
            <div className="mb-4 flex gap-1 rounded-full bg-surface-soft p-1">
              <button
                type="button"
                onClick={() => setReceptionMode("POINT_RELAIS")}
                className={cn(
                  "flex-1 rounded-full py-2.5 text-xs font-bold transition-colors",
                  receptionMode === "POINT_RELAIS" ? "bg-brand-600 text-white" : "text-muted",
                )}
              >
                Point relais (gratuit)
              </button>
              <button
                type="button"
                onClick={() => setReceptionMode("DOMICILE")}
                className={cn(
                  "flex-1 rounded-full py-2.5 text-xs font-bold transition-colors",
                  receptionMode === "DOMICILE" ? "bg-brand-600 text-white" : "text-muted",
                )}
              >
                Livraison à domicile
              </button>
            </div>

            {receptionMode === "POINT_RELAIS" ? (
              <div>
                <Label htmlFor="pointRelais">Point relais de retrait</Label>
                <select
                  id="pointRelais"
                  value={pickupPointRelaisId}
                  onChange={(e) => setPickupPointRelaisId(e.target.value)}
                  className={selectClass}
                >
                  <option value="">—</option>
                  {pointsRelais.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name} ({pr.city})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="zone">Zone de livraison</Label>
                  <select
                    id="zone"
                    value={deliveryZoneId}
                    onChange={(e) => setDeliveryZoneId(e.target.value)}
                    className={selectClass}
                  >
                    <option value="">—</option>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} — {z.price.toLocaleString("fr-FR")} FCFA
                      </option>
                    ))}
                  </select>
                </div>

                {addresses.length > 0 && (
                  <div>
                    <Label htmlFor="address">Adresse</Label>
                    <select
                      id="address"
                      value={addressId}
                      onChange={(e) => setAddressId(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">+ Nouvelle adresse</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label ? `${a.label} — ` : ""}
                          {a.quartier}, {a.city}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {usingNewAddress && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="newCity">Ville</Label>
                      <Input id="newCity" value={newCity} onChange={(e) => setNewCity(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="newQuartier">Quartier</Label>
                      <Input id="newQuartier" value={newQuartier} onChange={(e) => setNewQuartier(e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label htmlFor="newRepere">Repère (optionnel)</Label>
                      <Input id="newRepere" value={newRepere} onChange={(e) => setNewRepere(e.target.value)} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-2 font-heading font-bold text-ink">Code promo</h2>
            <div className="flex gap-2">
              <Input
                value={promoCode}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase();
                  setPromoCode(next);
                  setPromoError(null);
                  // Effacer le champ doit revenir à la remise automatique
                  // (multi-articles seule) plutôt que de garder en mémoire
                  // le dernier code essayé — sinon un code vidé sans
                  // re-clic sur "Appliquer" resterait envoyé au checkout.
                  if (!next.trim()) fetchDiscountPreview();
                }}
                placeholder="CODE"
                className="flex-1"
              />
              <Button type="button" variant="outline" onClick={applyPromoCode} disabled={!promoCode.trim()} loading={applyingPromo}>
                Appliquer
              </Button>
            </div>
            {promoError && <p className="mt-2 text-sm text-danger">{promoError}</p>}
            {discountPreview?.promoValid === true && (
              <p className="mt-2 text-sm font-semibold text-success">
                Code appliqué : -
                {discountPreview.perSeller
                  .filter((s) => s.source === "promo")
                  .reduce((sum, s) => sum + s.totalDiscount, 0)
                  .toLocaleString("fr-FR")}{" "}
                FCFA
              </p>
            )}
          </Card>

          <Card className="lg:hidden">
            <h2 className="mb-2 font-heading font-bold text-ink">Récapitulatif</h2>
            {summary}
          </Card>

          {needsCgvAcceptance && (
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-brand-600"
                checked={acceptCgv}
                onChange={(e) => setAcceptCgv(e.target.checked)}
              />
              <span>J&apos;accepte les Conditions Générales de Vente acheteur</span>
            </label>
          )}

          <FieldError message={error ?? undefined} />
        </div>

        {/* Récapitulatif + bouton — barre flottante sur mobile, carte fixée
            en flux normal (pas "fixed") sur desktop pour ne jamais recouvrir
            le pied de page. */}
        <div className="fixed inset-x-0 bottom-20 z-10 mx-auto max-w-md border-t border-border bg-surface/95 px-5 py-3 backdrop-blur lg:static lg:mx-0 lg:max-w-none lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-5 lg:shadow-soft lg:backdrop-blur-0 lg:sticky lg:top-24">
          <div className="hidden lg:block lg:mb-4">
            <h2 className="mb-2 font-heading font-bold text-ink">Récapitulatif</h2>
            {summary}
          </div>
          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            Confirmer la commande
          </Button>
        </div>
      </form>
    </main>
  );
}
