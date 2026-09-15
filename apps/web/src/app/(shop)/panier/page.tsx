"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Minus, Plus, X, Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";
import {
  readGuestCart,
  removeGuestItem,
  setGuestQuantity,
} from "@/lib/guest-cart";

interface CartItem {
  id: string;
  articleId: string;
  quantity: number;
  article: {
    id: string;
    title: string;
    price: number;
    size: string | null;
    quantityAvailable: number;
    photos: { url: string }[];
    grade: { label: string };
    seller: { id: string; firstName: string | null; lastName: string | null };
  };
}

interface Cart {
  items: CartItem[];
}

export default function CartPage() {
  const router = useRouter();
  const [navigatingToCheckout, startCheckoutTransition] = useTransition();
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [negotiatedPrices, setNegotiatedPrices] = useState<Record<string, number>>({});
  const [isGuest, setIsGuest] = useState(false);

  // Reconstitue la forme `Cart` à partir du panier local, en allant chercher
  // chaque article sur l'API publique. Le panier local ne garde que des
  // identifiants : titre, prix et stock doivent venir du serveur, sinon un prix
  // modifié depuis la visite resterait affiché à l'ancienne valeur.
  const loadGuestCart = useCallback(async () => {
    const stored = readGuestCart();
    if (stored.length === 0) {
      setCart({ items: [] });
      return;
    }
    const articles = await Promise.all(
      stored.map((entry) =>
        apiPublic(`/articles/${entry.articleId}`)
          .then((article) => ({ entry, article }))
          // Article retiré ou vendu entre-temps : on l'ignore plutôt que de
          // faire échouer tout le panier.
          .catch(() => null),
      ),
    );
    setCart({
      items: articles
        .filter((r): r is NonNullable<typeof r> => r !== null)
        .map(({ entry, article }) => ({
          id: `guest-${entry.articleId}`,
          articleId: entry.articleId,
          quantity: entry.quantity,
          article: article as CartItem["article"],
        })),
    });
  }, []);

  useEffect(() => {
    apiProxy("/cart")
      .then((c: Cart) => {
        setCart(c);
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
        // Visiteur non connecté : on affiche son panier local au lieu de le
        // renvoyer vers la connexion. Se connecter n'est exigé qu'au moment de
        // valider la commande.
        if (err instanceof ApiError && err.status === 401) {
          setIsGuest(true);
          void loadGuestCart();
          return;
        }
        setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groups = useMemo(() => {
    if (!cart) return [];
    const map = new Map<string, { seller: CartItem["article"]["seller"]; items: CartItem[] }>();
    for (const item of cart.items) {
      const sellerId = item.article.seller.id;
      if (!map.has(sellerId)) map.set(sellerId, { seller: item.article.seller, items: [] });
      map.get(sellerId)!.items.push(item);
    }
    return Array.from(map.values());
  }, [cart]);

  const total =
    cart?.items.reduce(
      (sum, item) => sum + (negotiatedPrices[item.article.id] ?? item.article.price) * item.quantity,
      0,
    ) ?? 0;

  async function removeItem(articleId: string) {
    setRemovingId(articleId);
    if (isGuest) {
      removeGuestItem(articleId);
      await loadGuestCart();
      setRemovingId(null);
      return;
    }
    try {
      const updated = await apiProxy(`/cart/items/${articleId}`, { method: "DELETE" });
      setCart(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setRemovingId(null);
    }
  }

  async function changeQuantity(item: CartItem, delta: number) {
    const nextQuantity = item.quantity + delta;
    setRemovingId(item.articleId);
    setError(null);
    if (isGuest) {
      setGuestQuantity(item.articleId, nextQuantity);
      await loadGuestCart();
      setRemovingId(null);
      return;
    }
    try {
      const updated =
        nextQuantity <= 0
          ? await apiProxy(`/cart/items/${item.articleId}`, { method: "DELETE" })
          : await apiProxy(`/cart/items/${item.articleId}`, {
              method: "PATCH",
              body: JSON.stringify({ quantity: nextQuantity }),
            });
      setCart(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setRemovingId(null);
    }
  }

  if (cart === null && !error) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-8 lg:max-w-6xl lg:px-8">
        <p className="text-sm text-muted">Chargement...</p>
      </main>
    );
  }

  const hasItems = cart && cart.items.length > 0;

  return (
    <main className={`mx-auto w-full max-w-md px-5 py-6 lg:max-w-6xl lg:px-8 lg:py-10 ${hasItems ? "pb-28 lg:pb-10" : ""}`}>
      <h1 className="mb-5 font-heading text-2xl font-extrabold text-ink lg:text-3xl">
        Panier{hasItems ? ` (${cart!.items.length})` : ""}
      </h1>

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {!hasItems ? (
        <Card className="text-center lg:max-w-md">
          <p className="text-sm text-muted">Votre panier est vide.</p>
          <Link href="/" className="mt-3 inline-block">
            <Button variant="outline">Découvrir le catalogue</Button>
          </Link>
        </Card>
      ) : (
        <div className="lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-8">
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.seller.id}>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Store size={13} strokeWidth={2} />
                  Vendu par {group.seller.firstName} {group.seller.lastName?.charAt(0)}.
                </div>
                <div className="space-y-3">
                  {group.items.map((item) => (
                    <Card key={item.id} className="flex gap-3">
                      <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-surface-soft">
                        {item.article.photos[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.article.photos[0].url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-ink">{item.article.title}</p>
                          <button
                            onClick={() => removeItem(item.articleId)}
                            disabled={removingId === item.articleId}
                            aria-label="Retirer du panier"
                            className="flex h-6 w-6 flex-shrink-0 items-center justify-center text-muted disabled:opacity-40"
                          >
                            <X size={16} strokeWidth={2} />
                          </button>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {item.article.size ? `Taille : ${item.article.size} · ` : ""}
                          {item.article.grade.label}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <p className="flex items-baseline gap-1.5 font-heading font-bold text-accent-700 dark:text-accent-400">
                            {((negotiatedPrices[item.article.id] ?? item.article.price) * item.quantity).toLocaleString(
                              "fr-FR",
                            )}{" "}
                            FCFA
                            {negotiatedPrices[item.article.id] != null && (
                              <span className="text-xs font-normal text-muted line-through">
                                {(item.article.price * item.quantity).toLocaleString("fr-FR")} FCFA
                              </span>
                            )}
                          </p>
                          {item.article.quantityAvailable > 1 && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => changeQuantity(item, -1)}
                                disabled={removingId === item.articleId}
                                aria-label="Diminuer la quantité"
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-soft text-ink disabled:opacity-40"
                              >
                                <Minus size={12} strokeWidth={2.5} />
                              </button>
                              <span className="w-5 text-center text-sm font-semibold text-ink">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => changeQuantity(item, 1)}
                                disabled={
                                  removingId === item.articleId ||
                                  item.quantity >= item.article.quantityAvailable
                                }
                                aria-label="Augmenter la quantité"
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-soft text-ink disabled:opacity-40"
                              >
                                <Plus size={12} strokeWidth={2.5} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}

            <p className="text-xs text-muted lg:hidden">
              Les frais de livraison éventuels sont calculés à l&apos;étape suivante.
            </p>
          </div>

          {/* Résumé — barre flottante sur mobile, carte fixée en flux normal
              (pas "fixed") sur desktop pour ne jamais recouvrir le pied de page. */}
          <div className="fixed inset-x-0 bottom-20 z-10 mx-auto max-w-md border-t border-border bg-surface/95 px-5 py-4 backdrop-blur lg:static lg:mx-0 lg:max-w-none lg:border lg:border-border lg:bg-surface lg:p-5 lg:shadow-soft lg:backdrop-blur-0 lg:rounded-card lg:sticky lg:top-24">
            <div className="flex items-center justify-between lg:flex-col lg:items-stretch lg:gap-4">
              <div>
                <p className="text-xs font-semibold text-muted">Sous-total</p>
                <p className="font-heading text-lg font-extrabold text-ink lg:text-2xl">
                  {total.toLocaleString("fr-FR")} FCFA
                </p>
                <p className="mt-1 hidden text-xs text-muted lg:block">
                  Les frais de livraison éventuels sont calculés à l&apos;étape suivante.
                </p>
              </div>
              <Button
                size="lg"
                className="lg:w-full"
                loading={navigatingToCheckout}
                onClick={() =>
                  startCheckoutTransition(() =>
                    // Seul point du parcours où la connexion est exigée.
                    // `next` ramène la personne au panier une fois
                    // connectée, son panier local ayant été fusionné.
                    router.push(isGuest ? "/connexion?next=/panier" : "/checkout"),
                  )
                }
              >
                {isGuest ? "Se connecter pour commander" : "Commander"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
