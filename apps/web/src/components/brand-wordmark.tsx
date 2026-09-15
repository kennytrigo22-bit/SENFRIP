import { cn } from "@/lib/utils";

// Mot-logo KatiKati : premier « Kati » en orange, second en vert forêt. La
// bichromie du logo est conservée, mais l'orange passe devant — c'est la
// couleur dominante de l'application, et le vert n'apparaît plus qu'ici et
// sur les états de succès. Centralisé ici pour que l'en-tête, le pied de page, les écrans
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
      {/* Sur fond clair l'orange vif tombe à 2,8:1, sous le seuil WCAG des
          grands textes (3:1) — d'où la nuance 600 ici, et la 400 plus
          lumineuse sur fond sombre. */}
      <span className={onDark ? "text-white" : "text-brand-600 dark:text-brand-300"}>Kati</span>
      <span className={onDark ? "text-leaf-300" : "text-leaf-600 dark:text-leaf-300"}>Kati</span>
    </span>
  );
}

export const BRAND_NAME = "KatiKati";
export const BRAND_TAGLINE = "Le carrefour de la seconde main";
