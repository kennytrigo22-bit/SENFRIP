"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Check } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { apiProxy, ApiError } from "@/lib/api";
import { addGuestItem, notifyCartChanged } from "@/lib/guest-cart";
import { flyToCart } from "@/lib/fly-to-cart";
import { trackEvent } from "@/lib/analytics";

// Bouton « + » posé sur chaque carte produit : ajouter au panier sans quitter
// la grille.
//
// La carte entière est un lien vers la fiche — d'où le preventDefault et le
// stopPropagation, sans quoi le clic ajouterait l'article ET naviguerait.
export function AddToCartIconButton({
  articleId,
  imageSelector,
}: {
  articleId: string;
  // Sélecteur de l'image à faire voler, relatif à la carte. L'animation part
  // de la photo et non du bouton : c'est l'article qu'on envoie au panier.
  imageSelector?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "added">("idle");

  async function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (state !== "idle") return;

    const card = event.currentTarget.closest("[data-product-card]");
    const image = imageSelector
      ? card?.querySelector<HTMLElement>(imageSelector)
      : card?.querySelector<HTMLElement>("img");

    setState("loading");
    try {
      await apiProxy("/cart/items", { method: "POST", body: JSON.stringify({ articleId }) });
    } catch (err) {
      // 401 = visiteur non connecté : l'article rejoint le panier local au
      // lieu de le renvoyer vers la connexion. Se connecter n'est exigé qu'au
      // moment de valider la commande.
      if (err instanceof ApiError && err.status === 401) {
        addGuestItem(articleId);
      } else {
        setState("idle");
        return;
      }
    }

    trackEvent("add_to_cart", window.location.pathname);
    notifyCartChanged();
    void flyToCart(image ?? null);
    setState("added");
    // Le panier serveur est relu au changement de page ; on rafraîchit pour que
    // le badge de l'en-tête suive un ajout fait par un compte connecté.
    router.refresh();
    window.setTimeout(() => setState("idle"), 1600);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={state === "added" ? "Ajouté au panier" : "Ajouter au panier"}
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent-500 text-brand-900 shadow-soft transition-transform active:scale-90"
    >
      {state === "loading" ? (
        <Spinner size={16} />
      ) : state === "added" ? (
        <Check size={18} strokeWidth={2.75} />
      ) : (
        <Plus size={18} strokeWidth={2.75} />
      )}
    </button>
  );
}
