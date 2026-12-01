import { SITE_IMAGES, SITE_IMAGE_KEYS, type SiteImageKey } from "@katikati/shared";

export interface HeroSlide {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface SiteContent {
  images: Record<SiteImageKey, string>;
  // phoneAuth : inscription/connexion par téléphone activée dans l'admin.
  // googleSignup : nouveaux comptes Google encore acceptés (seuil admin).
  features: { phoneAuth: boolean; googleSignup: boolean };
  slides: HeroSlide[];
}

// Contenu d'origine, embarqué dans le site : utilisé si l'API ne répond pas
// (au build Docker, l'API n'est pas joignable) pour que le site s'affiche
// toujours avec ses images et son carrousel.
export const DEFAULT_SITE_CONTENT: SiteContent = {
  images: Object.fromEntries(SITE_IMAGE_KEYS.map((key) => [key, SITE_IMAGES[key].defaultUrl])) as Record<
    SiteImageKey,
    string
  >,
  features: { phoneAuth: false, googleSignup: true },
  slides: [
    {
      id: "default-1",
      imageUrl: "/marketing/hero-3.jpg",
      title: "Donnez une seconde vie à vos affaires",
      subtitle: "Vêtements, meubles, électronique... faites de la place et gagnez de l'argent.",
      ctaLabel: "Vendre maintenant",
      ctaHref: "/vendeur/publier",
    },
    {
      id: "default-2",
      imageUrl: "/marketing/hero-1.jpg",
      title: "La seconde main qui vous ressemble",
      subtitle: "Des pièces uniques choisies par notre communauté, chaque semaine.",
      ctaLabel: "Découvrir",
      ctaHref: "/",
    },
    {
      id: "default-3",
      imageUrl: "/marketing/hero-4.jpg",
      title: "L'occasion, tout simplement",
      subtitle: "Rejoignez des milliers d'acheteurs et de vendeurs au Sénégal.",
      ctaLabel: "Rejoindre la communauté",
      ctaHref: "/inscription",
    },
    {
      id: "default-4",
      imageUrl: "/marketing/hero-2.jpg",
      title: "De bonnes affaires à petit prix",
      subtitle: "Achetez des objets de qualité, sélectionnés avec soin.",
      ctaLabel: "Explorer le catalogue",
      ctaHref: "/",
    },
  ],
};

// Lu côté serveur à chaque rendu, avec un cache de 30 s : un changement fait
// dans l'admin apparaît sur le site en moins d'une minute.
export async function fetchSiteContent(): Promise<SiteContent> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/site-content`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return DEFAULT_SITE_CONTENT;
    const data = (await res.json()) as SiteContent;
    return {
      images: { ...DEFAULT_SITE_CONTENT.images, ...data.images },
      features: { ...DEFAULT_SITE_CONTENT.features, ...data.features },
      // Carrousel vidé par l'admin : on n'affiche pas de bandeau vide.
      slides: data.slides,
    };
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}
