import { cn } from "@/lib/utils";

// Mot-logo KatiKati : premier « Kati » en VERT, second en ORANGE — c'est
// l'ordre du logo (apps/web/public/logo-katikati.png), et il ne change nulle
// part. Centralisé ici pour que l'en-tête, le pied de page, les écrans
// d'authentification et l'écran de chargement soient rigoureusement
// identiques.
//
// Sur fond sombre, seule la NUANCE du vert s'éclaircit (le vert de marque y
// serait illisible) : la bichromie est conservée. La version précédente
// basculait ce premier « Kati » en blanc, ce qui donnait un mot-logo
// différent selon l'écran.
//
// L'orange de marque n'atteint que 2,06:1 sur blanc, mais le nom de marque
// relève de l'exception « logotype » des WCAG — il doit rester la couleur du
// logo. Cette dispense ne vaut que pour le mot-logo, jamais pour du texte
// d'interface.
export function BrandWordmark({
  className,
  onDark = false,
}: {
  className?: string;
  onDark?: boolean;
}) {
  return (
    <span className={cn("font-heading tracking-tight", className)}>
      <span className={onDark ? "text-brand-200" : "text-brand-600 dark:text-brand-200"}>Kati</span>
      <span className="text-accent-500">Kati</span>
    </span>
  );
}

export const BRAND_NAME = "KatiKati";
export const BRAND_TAGLINE = "Le carrefour de la seconde main";
