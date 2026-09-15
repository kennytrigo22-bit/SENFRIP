"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { apiProxy, ApiError } from "@/lib/api";
import { addGuestItem, notifyCartChanged } from "@/lib/guest-cart";
import { trackEvent } from "@/lib/analytics";

// Trois temps, joués DANS le bouton parce qu'il est assez large pour les
// contenir : le chariot entre par la gauche, le colis tombe dedans, le chariot
// repart vers la droite — c'est-à-dire vers le panier.
//
// Sur une carte de la grille, le bouton n'est qu'une pastille de 36 px : il n'y
// a pas la place d'y raconter ça, d'où l'autre animation (la photo qui vole
// jusqu'à l'icône du panier).
const CART_TRAVEL_MS = 1500;

function CartLoadingAnimation() {
  return (
    <span aria-hidden className="relative flex h-6 w-32 items-center justify-center overflow-hidden">
      {/* Le colis : tombe d'en haut, puis disparaît une fois « chargé ». */}
      <motion.span
        className="absolute text-brand-900"
        initial={{ y: -22, x: 2, opacity: 0, scale: 0.8 }}
        animate={{
          y: [-22, -4, -4, -4],
          opacity: [0, 1, 1, 0],
          scale: [0.8, 1, 1, 0.9],
        }}
        transition={{ duration: CART_TRAVEL_MS / 1000, times: [0, 0.35, 0.5, 0.62], ease: "easeOut" }}
      >
        <Package size={14} strokeWidth={2.5} />
      </motion.span>
      {/* Le chariot : entre, marque un temps d'arrêt pendant le chargement,
          repart. Le temps d'arrêt est ce qui rend le chargement lisible — sans
          lui, on voit un chariot traverser l'écran, pas un colis qu'on dépose. */}
      <motion.span
        className="absolute text-brand-900"
        initial={{ x: -70 }}
        animate={{ x: [-70, 0, 0, 80] }}
        transition={{ duration: CART_TRAVEL_MS / 1000, times: [0, 0.35, 0.6, 1], ease: "easeInOut" }}
      >
        <ShoppingCart size={20} strokeWidth={2.5} />
      </motion.span>
    </span>
  );
}

export function AddToCartButton({ articleId }: { articleId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  async function handleClick() {
    setError(null);
    setLoading(true);
    try {
      await apiProxy("/cart/items", { method: "POST", body: JSON.stringify({ articleId }) });
    } catch (err) {
      // Visiteur non connecté : l'article rejoint le panier local. La connexion
      // n'est exigée qu'à la validation de la commande — pas pour remplir un
      // panier.
      if (err instanceof ApiError && err.status === 401) {
        addGuestItem(articleId);
      } else {
        setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
        setLoading(false);
        return;
      }
    }

    trackEvent("add_to_cart", window.location.pathname);
    notifyCartChanged();
    setLoading(false);
    setAnimating(true);
    router.refresh();
    window.setTimeout(() => {
      setAnimating(false);
      setAdded(true);
    }, CART_TRAVEL_MS);
  }

  if (added) {
    return (
      <div className="space-y-2">
        <Alert variant="success">Article ajouté au panier.</Alert>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => router.push("/")}>
            Continuer mes achats
          </Button>
          <Button className="flex-1" onClick={() => router.push("/panier")}>
            Voir le panier
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Button
        size="lg"
        className="w-full gap-2"
        onClick={handleClick}
        loading={loading}
        // Pendant l'animation le bouton reste inerte : un second clic
        // ajouterait un deuxième exemplaire sans que rien ne le signale.
        disabled={animating}
      >
        <AnimatePresence mode="wait" initial={false}>
          {animating ? (
            <motion.span key="cart" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <CartLoadingAnimation />
            </motion.span>
          ) : (
            <motion.span
              key="label"
              className="flex items-center gap-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {!loading && <ShoppingCart size={18} strokeWidth={2} />}
              Ajouter au panier
            </motion.span>
          )}
        </AnimatePresence>
      </Button>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
