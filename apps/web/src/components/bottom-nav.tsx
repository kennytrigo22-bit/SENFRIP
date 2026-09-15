"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  CirclePlus,
  ShoppingBag,
  MessageCircle,
  LayoutGrid,
  User,
  type LucideIcon,
} from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { useCartCount } from "@/hooks/use-cart-count";
import { cn } from "@/lib/utils";
import { AUTH_PREFIXES, BACK_OFFICE_PREFIXES } from "@/lib/route-groups";

// Enfant direct de <Link> : lit son état de transition via useLinkStatus()
// pour remplacer juste l'icône par un spinner pendant le chargement de la
// page suivante, sans perturber la mise en page icône/libellé existante.
function ItemIcon({ Icon, size, className }: { Icon: LucideIcon; size: number; className: string }) {
  const { pending } = useLinkStatus();
  if (pending) return <Spinner size={size} className={className} />;
  return <Icon size={size} strokeWidth={2.25} className={className} />;
}

const HIDDEN_PREFIXES = [...BACK_OFFICE_PREFIXES, ...AUTH_PREFIXES];

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  emphasized?: boolean;
}

// Cinq entrées, dont la deuxième dépend de la session : le chat n'existe pas
// pour un visiteur anonyme, qui se voit proposer le catalogue à la place.
// « Profil » le renvoie à la connexion plutôt que vers un tableau de bord
// qu'il ne peut pas ouvrir.
//
// « Vendre » est mis en avant avec l'orange EXACT de la marque (500) et
// non sa nuance sombre : c'est la couleur du logo, elle doit être
// reconnaissable. Le seuil de 3:1 des éléments non textuels ne s'applique
// pas ici — l'icône est doublée de son libellé « Vendre » en texte
// contrasté juste en dessous, qui porte à lui seul l'information.
//
// « Catalogue » a sa propre page (/catalogue) : un aiguillage rayons +
// boutiques, sans aucun produit. Pointer vers `/` aurait donné deux entrées
// de menu vers la même vue — et la pastille d'onglet actif serait restée
// sur « Accueil », puisque c'est bien le chemin `/` qui aurait été affiché.
function items(isAuthenticated: boolean): NavItem[] {
  return [
    { href: "/", label: "Accueil", icon: Home },
    isAuthenticated
      ? { href: "/messages", label: "Chat", icon: MessageCircle }
      : { href: "/catalogue", label: "Catalogue", icon: LayoutGrid },
    { href: "/vendeur/publier", label: "Vendre", icon: CirclePlus, emphasized: true },
    { href: "/panier", label: "Panier", icon: ShoppingBag },
    isAuthenticated
      ? { href: "/dashboard", label: "Profil", icon: User }
      : { href: "/connexion", label: "Profil", icon: User },
  ];
}

export function BottomNav({ isAuthenticated }: { isAuthenticated: boolean }) {
  const pathname = usePathname();
  // Même source que l'en-tête : le hook gère seul le panier serveur et le
  // panier local, au lieu de dupliquer ici un appel qui ne connaîtrait que le
  // premier.
  const cartCount = useCartCount();

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 bg-surface shadow-[0_-2px_4px_rgba(0,0,0,0.05)] lg:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around px-1 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {items(isAuthenticated).map(({ href, label, icon: Icon, emphasized }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              {...(href === "/panier" ? { "data-cart-target": true } : {})}
              className="relative flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-1"
              aria-label={label}
              aria-current={active ? "page" : undefined}
            >
              {/* `layoutId` partagé : la pastille ne disparaît pas d'un onglet
                  pour réapparaître sur l'autre, elle GLISSE de l'un à l'autre.
                  `initial`/`animate` ajoutent une éclosion quand elle entre en
                  scène (premier rendu, ou retour depuis une page où aucun
                  onglet n'est actif). */}
              {active && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="absolute inset-0 rounded-full bg-accent-500"
                  transition={{ type: "spring", stiffness: 480, damping: 30 }}
                />
              )}
              <motion.span
                whileTap={{ scale: 0.85 }}
                className="relative flex flex-col items-center gap-0.5 px-2.5 py-1"
              >
                <span className="relative">
                  <ItemIcon
                    Icon={Icon}
                    size={emphasized ? 24 : 20}
                    className={cn(
                      "transition-colors",
                      active
                        ? "text-brand-900"
                        : emphasized
                          ? "text-accent-500"
                          : "text-muted",
                    )}
                  />
                  <AnimatePresence>
                    {href === "/panier" && cartCount > 0 && (
                      <motion.span
                        key={cartCount}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 20 }}
                        className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-brand-900"
                      >
                        {cartCount}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span
                  className={cn(
                    "text-[10px] font-bold tracking-wide transition-colors",
                    active ? "text-brand-900" : "text-muted",
                  )}
                >
                  {label}
                </span>
              </motion.span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
