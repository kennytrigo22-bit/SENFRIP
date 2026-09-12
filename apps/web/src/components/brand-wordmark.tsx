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
      <span className="text-accent-500">Kati</span>
    </span>
  );
}

export const BRAND_NAME = "KatiKati";
export const BRAND_TAGLINE = "Le carrefour de la seconde main";
