"use client";

import Link, { type LinkProps } from "next/link";
import { useLinkStatus } from "next/link";
import { type AnchorHTMLAttributes, type ReactNode } from "react";
import { Spinner } from "./spinner";
import { cn } from "@/lib/utils";

// Affiche un spinner à la place du contenu pendant la transition — doit être
// un enfant direct de <Link> pour lire son état via useLinkStatus() (API
// Next.js dédiée à ce cas : indiquer le chargement d'UN lien précis pendant
// que la page suivante se prépare, sans bloquer l'UI globale).
function LinkContent({ children, spinnerClassName }: { children: ReactNode; spinnerClassName?: string }) {
  const { pending } = useLinkStatus();
  if (!pending) return <>{children}</>;
  return (
    <span className="inline-flex items-center gap-2">
      <Spinner className={spinnerClassName} />
      <span className="opacity-60">{children}</span>
    </span>
  );
}

interface NavLinkProps extends LinkProps, Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> {
  children: ReactNode;
  spinnerClassName?: string;
}

// Wrapper autour de next/link qui affiche automatiquement un spinner AU
// NIVEAU DU LIEN cliqué pendant la navigation, pour éviter les clics
// répétés le temps que la page suivante s'affiche.
export function NavLink({ children, className, spinnerClassName, ...props }: NavLinkProps) {
  return (
    <Link {...props} className={cn(className)}>
      <LinkContent spinnerClassName={spinnerClassName}>{children}</LinkContent>
    </Link>
  );
}
