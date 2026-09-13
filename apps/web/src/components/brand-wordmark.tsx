import { cn } from "@/lib/utils";

// Mot-logo KatiKati : premier « Kati » en vert forêt, second en orange, comme
// sur le logo. Centralisé ici pour que l'en-tête, le pied de page, les écrans
// d'authentification et l'écran de chargement restent rigoureusement
// identiques. Sur fond sombre ou coloré, `onDark` passe le premier « Kati »
// en blanc pour rester lisible.
export function BrandWordmark({
  className,
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <span className={cn("font-heading tracking-tight", className)}>
      <span className={onDark ? "text-white" : "text-brand-600 dark:text-white"}>Kati</span>
      {/* Sur fond clair l'orange vif tombe à 2,8:1, sous le seuil WCAG des
          grands textes (3:1) — d'où la nuance 600 ici, et la 500 plus
          lumineuse sur fond sombre où elle atteint 6:1. */}
      <span className={onDark ? "text-accent-500" : "text-accent-600 dark:text-accent-500"}>Kati</span>
    </span>
  );
}

export const BRAND_NAME = "KatiKati";
export const BRAND_TAGLINE = "Le carrefour de la seconde main";
