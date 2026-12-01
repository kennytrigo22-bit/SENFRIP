"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteImageKey } from "@katikati/shared";
import { DEFAULT_SITE_CONTENT, type SiteContent } from "@/lib/site-content";

const SiteContentContext = createContext<SiteContent>(DEFAULT_SITE_CONTENT);

// Fournit à tout le site les images et le carrousel définis dans l'admin
// (chargés une fois par le layout racine, côté serveur).
export function SiteContentProvider({ value, children }: { value: SiteContent; children: ReactNode }) {
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}

// true si l'inscription/connexion par téléphone est activée dans l'admin.
export function usePhoneAuthEnabled() {
  return useSiteContent().features.phoneAuth;
}

// false quand le nombre maximal de comptes Google est atteint.
export function useGoogleSignupOpen() {
  return useSiteContent().features.googleSignup;
}

export function useSiteImage(key: SiteImageKey) {
  return useSiteContent().images[key];
}

// <img> dont la source est l'image du site choisie dans l'admin. Utilisable
// depuis un composant serveur (le choix de l'image se fait côté client).
export function SiteImg({
  imageKey,
  ...props
}: { imageKey: SiteImageKey } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const src = useSiteImage(imageKey);
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={src} {...props} />;
}
