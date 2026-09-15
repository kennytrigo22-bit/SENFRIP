"use client";

// Panier d'un visiteur non connecté, gardé dans le navigateur.
//
// On ne crée PAS de panier anonyme côté serveur : il faudrait un identifiant
// de session, sa table, son expiration et son ménage, pour une donnée qui ne
// vaut que le temps d'une visite. Le stockage local suffit, et le panier est
// fusionné dans le panier serveur à la connexion — c'est seulement là que la
// commande engage quelqu'un.
//
// La contrepartie est assumée : ce panier ne suit pas d'un appareil à l'autre
// tant que la personne ne s'est pas connectée.
const STORAGE_KEY = "katikati_guest_cart";

// Le badge du panier vit dans l'en-tête, l'ajout se fait depuis une carte ou
// une fiche produit : aucun lien de parenté React entre les deux. Un événement
// de fenêtre est le canal le plus simple, et il couvre aussi la synchronisation
// entre onglets via l'événement `storage`.
export const GUEST_CART_EVENT = "katikati:guest-cart";

// À émettre après TOUT ajout au panier, local ou serveur. Sans elle, un ajout
// depuis une carte ne provoquant aucune navigation, le compteur de l'en-tête
// restait figé jusqu'au changement de page — on venait d'ajouter un article et
// le panier affichait encore l'ancien total.
export function notifyCartChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(GUEST_CART_EVENT));
}

export interface GuestCartItem {
  articleId: string;
  quantity: number;
}

// Tout accès au stockage est protégé : navigation privée, cookies bloqués ou
// quota plein lèvent une exception, et un panier indisponible ne doit jamais
// empêcher de naviguer.
function read(): GuestCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((i): i is GuestCartItem => typeof i?.articleId === "string" && Number.isFinite(i?.quantity))
      .map((i) => ({ articleId: i.articleId, quantity: Math.max(1, Math.floor(i.quantity)) }));
  } catch {
    return [];
  }
}

function write(items: GuestCartItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Stockage indisponible : l'ajout est perdu, l'application continue.
  }
  window.dispatchEvent(new CustomEvent(GUEST_CART_EVENT));
}

export function readGuestCart(): GuestCartItem[] {
  return read();
}

export function guestCartCount(): number {
  return read().length;
}

export function addGuestItem(articleId: string, quantity = 1) {
  const items = read();
  const existing = items.find((i) => i.articleId === articleId);
  if (existing) existing.quantity += quantity;
  else items.push({ articleId, quantity });
  write(items);
}

export function setGuestQuantity(articleId: string, quantity: number) {
  if (quantity <= 0) return removeGuestItem(articleId);
  const items = read().map((i) => (i.articleId === articleId ? { ...i, quantity } : i));
  write(items);
}

export function removeGuestItem(articleId: string) {
  write(read().filter((i) => i.articleId !== articleId));
}

export function clearGuestCart() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // idem
  }
  window.dispatchEvent(new CustomEvent(GUEST_CART_EVENT));
}

// Fusionne le panier local dans le panier serveur juste après une connexion.
//
// Les échecs sont ignorés article par article : un article devenu indisponible
// entre la visite et la connexion ne doit pas faire échouer les autres, ni
// bloquer l'arrivée sur le site. Le panier local n'est vidé qu'ensuite.
export async function mergeGuestCartIntoAccount(): Promise<number> {
  const items = read();
  if (items.length === 0) return 0;

  let merged = 0;
  for (const item of items) {
    try {
      const res = await fetch("/api/proxy/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: item.articleId, quantity: item.quantity }),
      });
      if (res.ok) merged += 1;
    } catch {
      // article ignoré
    }
  }
  clearGuestCart();
  return merged;
}
