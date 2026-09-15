"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Home, Search, CirclePlus, ShoppingBag, LogIn } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { MessagesBell } from "@/components/messages-bell";
import { ProfileAvatar } from "@/components/profile-avatar";
import { BrandWordmark } from "@/components/brand-wordmark";
import { useCartCount } from "@/hooks/use-cart-count";
import { AUTH_PREFIXES, BACK_OFFICE_PREFIXES } from "@/lib/route-groups";
import { cn } from "@/lib/utils";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/vendeur/publier", label: "Vendre", icon: CirclePlus },
  { href: "/panier", label: "Panier", icon: ShoppingBag },
];

function Logo({ className }: { className?: string }) {
  return (
    <motion.span
      whileHover={{ scale: 1.03 }}
      transition={{ duration: 0.2 }}
      className={`inline-flex items-center gap-2 ${className ?? ""}`}
    >
      {/* Le fichier d'icône a un fond blanc opaque (pas de transparence) : on
          l'assume en tuile blanche arrondie, comme la déclinaison "app icon"
          de la planche de logo. Invisible sur l'en-tête clair, lisible en
          mode sombre au lieu d'un rectangle blanc brut. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-katikati-icon.png"
        alt=""
        className="h-7 w-7 flex-shrink-0 rounded-md bg-white object-contain"
      />
      <BrandWordmark className="font-extrabold" />
    </motion.span>
  );
}

export function Header({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();
  const cartCount = useCartCount();
  const isAuth = AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isBackOffice = BACK_OFFICE_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Les pages d'authentification sont un flux autonome (maquette Stitch) —
  // pas de header ni de barre de navigation du site.
  if (isAuth) return null;

  // Le back-office admin a sa propre coquille avec en-tête dédié
  // (voir app/(admin)/layout.tsx) — pas de double en-tête ici.
  if (isBackOffice) return null;

  return (
    <header className="sticky top-0 z-30 bg-surface/95 shadow-[0_2px_4px_rgba(0,0,0,0.05)] backdrop-blur">
      {/* Barre mobile (< lg) — le menu principal est dans la barre du bas */}
      <nav className="flex items-center justify-between px-5 py-4 lg:hidden">
        <Link href="/">
          <Logo className="text-xl font-bold" />
        </Link>
        {/* Chat et Profil ne sont PAS repris ici : ils occupent déjà deux des
            cinq entrées de la barre du bas, à portée de pouce. Les dupliquer en
            haut de l'écran encombrait la seule barre où la place manque
            vraiment. Restent ce que la barre du bas ne porte pas : le thème,
            les notifications et le panier. */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {isAuthenticated && <NotificationBell />}
          <Link
            href="/panier"
            aria-label="Panier"
            data-cart-target
            className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink"
          >
            <ShoppingBag size={20} strokeWidth={2} />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 20 }}
                  className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-notify px-1 text-[10px] font-bold text-white"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
          {!isAuthenticated && (
            <Link
              href="/connexion"
              aria-label="Se connecter"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-accent-500 text-brand-900"
            >
              <LogIn size={18} strokeWidth={2.25} />
            </Link>
          )}
        </div>
      </nav>

      {/* Barre desktop (>= lg) — menu complet en haut, pas de barre du bas */}
      {/* Largeurs intrinsèques et non plus des fractions fixes (1/4 - 2/4 -
          1/4) : la colonne de droite porte trois entrées de menu plus quatre
          boutons ronds, bien plus que le quart qu'on lui allouait. Elle
          débordait donc sur la barre de recherche, « Accueil » venant se
          superposer à celle-ci. Ici, seule la recherche est élastique
          (`min-w-0 flex-1`) ; logo et actions gardent leur taille réelle. */}
      <nav className="mx-auto hidden h-20 max-w-7xl items-center gap-6 px-8 lg:flex">
        <Link href="/" className="flex-shrink-0">
          <Logo className="text-2xl font-bold" />
        </Link>

        <div className="flex min-w-0 flex-1 justify-center">
          <Link
            href="/"
            className="flex h-11 w-full max-w-md items-center gap-2 truncate rounded-full border border-border bg-surface-soft px-4 text-sm text-muted transition-colors hover:text-ink"
          >
            <Search size={18} strokeWidth={2} className="flex-shrink-0" />
            <span className="truncate">Rechercher des articles, des marques...</span>
          </Link>
        </div>

        <div className="flex flex-shrink-0 items-center justify-end gap-4">
          {DESKTOP_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={label}
                href={href}
                {...(label === "Panier" ? { "data-cart-target": true } : {})}
                className={cn(
                  "group relative flex flex-col items-center gap-1 text-xs font-bold transition-colors",
                  active ? "text-brand-600" : "text-muted hover:text-brand-600",
                )}
              >
                <span className="relative">
                  <Icon size={20} strokeWidth={2} className="transition-transform group-hover:scale-110" />
                  <AnimatePresence>
                    {label === "Panier" && cartCount > 0 && (
                      <motion.span
                        key={cartCount}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-notify px-1 text-[10px] font-bold text-white"
                      >
                        {cartCount}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                {label}
                {active && (
                  <motion.span
                    layoutId="desktop-nav-underline"
                    className="absolute -bottom-2 h-0.5 w-full rounded-full bg-brand-600"
                  />
                )}
              </Link>
            );
          })}
          {isAuthenticated && <MessagesBell />}
          {isAuthenticated && <NotificationBell />}
          <ThemeToggle />
          {isAuthenticated ? (
            <ProfileAvatar size={36} />
          ) : (
            <Link
              href="/connexion"
              className="flex h-10 flex-shrink-0 items-center gap-2 rounded-full bg-accent-500 px-4 text-sm font-bold text-brand-900 transition-colors hover:bg-accent-400"
            >
              <LogIn size={16} strokeWidth={2.25} />
              Se connecter
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
