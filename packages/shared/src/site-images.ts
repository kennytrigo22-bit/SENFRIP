// Images du site modifiables depuis l'admin (Apparence du site). Chaque clé a
// une image d'origine embarquée dans apps/web/public, utilisée tant que
// l'admin ne l'a pas remplacée (ou après « Rétablir l'image d'origine »).
// Le carrousel de la page d'accueil est géré à part (diapositives).
export const SITE_IMAGES = {
  logo: {
    label: "Logo (en-tête, connexion, administration)",
    defaultUrl: "/logo-katikati-icon.png",
  },
  "auth-connexion": {
    label: "Visuel de la page de connexion",
    defaultUrl: "/marketing/auth-connexion.jpg",
  },
  "auth-inscription": {
    label: "Visuel de la page d'inscription",
    defaultUrl: "/marketing/auth-inscription.jpg",
  },
} as const;

export type SiteImageKey = keyof typeof SITE_IMAGES;

export const SITE_IMAGE_KEYS = Object.keys(SITE_IMAGES) as SiteImageKey[];
