"use client";

import { useEffect, useState } from "react";
import { apiProxy } from "@/lib/api";

// Affiche le prix négocié de l'acheteur courant pour cet article, s'il en
// existe un (voir ChatService.getNegotiatedPrice) — sinon le prix catalogue
// normal. Silencieux pour les visiteurs non connectés (401 attendu).
export function ArticlePrice({ articleId, listedPrice }: { articleId: string; listedPrice: number }) {
  const [negotiatedPrice, setNegotiatedPrice] = useState<number | null>(null);

  useEffect(() => {
    apiProxy(`/chat/negotiated-price/${articleId}`)
      .then((r: { negotiatedPrice: number | null }) => setNegotiatedPrice(r.negotiatedPrice))
      .catch(() => setNegotiatedPrice(null));
  }, [articleId]);

  if (negotiatedPrice == null) {
    return (
      <p className="mt-1 font-heading text-2xl font-extrabold text-accent-600 dark:text-accent-400 lg:text-3xl">
        {listedPrice.toLocaleString("fr-FR")} FCFA
      </p>
    );
  }

  return (
    <div className="mt-1 flex items-baseline gap-2">
      <p className="font-heading text-2xl font-extrabold text-accent-600 dark:text-accent-400 lg:text-3xl">
        {negotiatedPrice.toLocaleString("fr-FR")} FCFA
      </p>
      <p className="text-sm text-muted line-through">{listedPrice.toLocaleString("fr-FR")} FCFA</p>
      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        Prix négocié
      </span>
    </div>
  );
}
