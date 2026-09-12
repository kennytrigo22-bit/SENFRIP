"use client";

import { useLinkStatus } from "next/link";
import { Spinner } from "./spinner";

// À placer comme enfant direct de <Link className="relative ..."> (n'importe
// quel contenu — carte, ligne de liste, bouton) : superpose un voile + un
// spinner pendant que la page suivante se prépare, sans avoir à restructurer
// le contenu existant du lien.
export function LinkPendingOverlay() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-surface/70 backdrop-blur-[1px]">
      <Spinner size={20} className="text-brand-600" />
    </div>
  );
}
