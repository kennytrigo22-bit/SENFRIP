"use client";

import Image from "next/image";
import type { SiteImageKey } from "@katikati/shared";
import { useSiteImage } from "@/components/site-content-provider";

// Image de fond plein cadre (parent en position relative) dont la source est
// l'image du site choisie dans l'admin.
export function SiteFillImage({ imageKey, sizes }: { imageKey: SiteImageKey; sizes: string }) {
  const src = useSiteImage(imageKey);
  return <Image src={src} alt="" fill priority sizes={sizes} className="object-cover" />;
}
