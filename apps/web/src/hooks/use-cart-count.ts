"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { apiProxy, ApiError } from "@/lib/api";
import { GUEST_CART_EVENT, guestCartCount } from "@/lib/guest-cart";

// Nombre d'articles au panier, pour le badge de l'en-tête et de la barre du
// bas. Il couvre les deux cas sans que l'appelant ait à savoir lequel
// s'applique : le panier serveur pour un compte connecté, le panier local
// sinon.
export function useCartCount() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    apiProxy("/cart")
      .then((cart: { items: unknown[] }) => setCount(cart.items?.length ?? 0))
      .catch((err) => {
        // 401 = visiteur non connecté : on bascule sur le panier local plutôt
        // que d'afficher un panier vide alors qu'il vient d'y mettre quelque
        // chose.
        if (err instanceof ApiError && err.status === 401) setCount(guestCartCount());
        else setCount(0);
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  // Un ajout depuis une carte ne provoque aucune navigation : sans ces deux
  // écoutes, le badge ne bougerait qu'au changement de page. `storage` couvre
  // en prime le cas de deux onglets ouverts.
  useEffect(() => {
    const onGuestChange = () => setCount(guestCartCount());
    window.addEventListener(GUEST_CART_EVENT, onGuestChange);
    window.addEventListener("storage", onGuestChange);
    return () => {
      window.removeEventListener(GUEST_CART_EVENT, onGuestChange);
      window.removeEventListener("storage", onGuestChange);
    };
  }, []);

  return count;
}
