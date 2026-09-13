"use client";

import { useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Home, CirclePlus, ShoppingBag, Settings, type LucideIcon } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { apiProxy } from "@/lib/api";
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

// Favoris et Commandes ont rejoint le menu Profil — la barre du bas se
// concentre sur les 4 actions principales. "Vendre" est mis en avant en
// orange : c'est l'action génératrice de valeur, et l'orange de la marque
// sert précisément à ça (le vert restant la couleur de structure/navigation).
const ITEMS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/vendeur/publier", label: "Vendre", icon: CirclePlus, emphasized: true },
  { href: "/panier", label: "Panier", icon: ShoppingBag },
  { href: "/dashboard", label: "Paramètres", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    apiProxy("/cart")
      .then((cart: { items: unknown[] }) => setCartCount(cart.items?.length ?? 0))
      .catch(() => setCartCount(0));
  }, [pathname]);

  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 bg-surface shadow-[0_-2px_4px_rgba(0,0,0,0.05)] lg:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {ITEMS.map(({ href, label, icon: Icon, emphasized }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="relative flex flex-col items-center gap-0.5 px-1 py-1"
              aria-label={label}
              aria-current={active ? "page" : undefined}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  className="absolute inset-0 rounded-full bg-brand-600"
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                />
              )}
              <motion.span
                whileTap={{ scale: 0.85 }}
                className="relative flex flex-col items-center gap-0.5 px-3 py-1"
              >
                <span className="relative">
                  <ItemIcon
                    Icon={Icon}
                    size={emphasized ? 24 : 20}
                    className={cn(
                      "transition-colors",
                      active ? "text-white" : emphasized ? "text-accent-500" : "text-muted",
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
                    active ? "text-white" : "text-muted",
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
