"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PageTransition } from "@/components/page-transition";
import { SiteFooter } from "@/components/site-footer";
import { AUTH_PREFIXES, BACK_OFFICE_PREFIXES } from "@/lib/route-groups";

export function PageShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuth = AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isBackOffice = BACK_OFFICE_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Les pages d'authentification gèrent leur propre mise en page plein écran
  // (AuthShell) — pas de padding pour la barre du bas ni de footer boutique.
  if (isAuth) return <PageTransition>{children}</PageTransition>;

  return (
    <div className={isBackOffice ? "flex min-h-screen flex-col" : "flex min-h-screen flex-col pb-20 lg:pb-0"}>
      <div className="flex-1">
        <PageTransition>{children}</PageTransition>
      </div>
      {!isBackOffice && <SiteFooter />}
    </div>
  );
}
