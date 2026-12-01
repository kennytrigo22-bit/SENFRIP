"use client";

import { useEffect, useState } from "react";
import { SiteImg } from "@/components/site-content-provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, ShieldAlert } from "lucide-react";
import { ADMIN_NAV_GROUPS, type AdminNavItem } from "@/lib/admin-nav";
import { ProfileAvatar } from "@/components/profile-avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useCurrentUser } from "@/hooks/use-current-user";
import { isSuperAdmin } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { apiProxy } from "@/lib/api";

function usePendingCounts() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    apiProxy("/admin/stats/pending-counts")
      .then(setCounts)
      .catch(() => setCounts({}));
  }, []);
  return counts;
}

function NavList({
  pathname,
  superAdmin,
  counts,
  onNavigate,
}: {
  pathname: string;
  superAdmin: boolean;
  counts: Record<string, number>;
  onNavigate?: () => void;
}) {
  return (
    <nav className="space-y-5">
      {ADMIN_NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => superAdmin || !item.superAdminOnly);
        if (items.length === 0) return null;
        return (
          <div key={group.title}>
            <h3 className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wide text-muted">{group.title}</h3>
            <div className="space-y-0.5">
              {items.map(({ href, label, icon: Icon }) => {
                const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
                const badge = counts[href] ?? 0;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                      active
                        ? "bg-brand-600 text-white shadow-soft"
                        : "text-muted hover:bg-surface-soft hover:text-ink",
                    )}
                  >
                    <Icon size={18} strokeWidth={2} />
                    <span className="flex-1">{label}</span>
                    {badge > 0 && (
                      <span
                        className={cn(
                          "flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-xs font-bold",
                          active ? "bg-white/25 text-white" : "bg-danger text-white",
                        )}
                      >
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const user = useCurrentUser();
  const superAdmin = isSuperAdmin(user);
  const isGestionnaire = !!user?.isAdmin && !superAdmin;
  const counts = usePendingCounts();

  const restrictedItem: AdminNavItem | undefined =
    isGestionnaire
      ? ADMIN_NAV_GROUPS.flatMap((g) => g.items).find(
          (item) => item.superAdminOnly && pathname.startsWith(item.href),
        )
      : undefined;

  // user est null pendant le chargement ET si la requête échoue (non
  // authentifié) — on ne redirige donc qu'une fois la réponse reçue et
  // confirmée non-admin, jamais pendant le chargement initial.
  useEffect(() => {
    if (user && !user.isAdmin) {
      window.location.href = "/";
    }
  }, [user]);

  if (user && !user.isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-surface-soft/40">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:px-8">
        <Link href="/admin" className="flex items-center gap-2 font-heading text-lg font-extrabold text-ink">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <SiteImg imageKey="logo" alt="" className="h-7 w-7 rounded-md bg-white object-contain" />
          Back-office
          {isGestionnaire && (
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
              Gestionnaire
            </span>
          )}
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/" className="hidden text-sm font-semibold text-muted hover:text-brand-600 lg:block">
            Voir le site
          </Link>
          <ThemeToggle />
          <ProfileAvatar size={34} />
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px] items-start">
        <aside className="sticky top-[57px] hidden h-[calc(100vh-57px)] w-72 flex-shrink-0 overflow-y-auto border-r border-border px-4 py-6 lg:block">
          <NavList pathname={pathname} superAdmin={superAdmin || !user} counts={counts} />
        </aside>

        <button
          onClick={() => setDrawerOpen(true)}
          aria-label="Menu admin"
          className="fixed bottom-6 right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-bg shadow-pop lg:hidden"
        >
          <Menu size={20} strokeWidth={2} />
        </button>

        <AnimatePresence>
          {drawerOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                className="fixed inset-0 z-30 bg-black/40 lg:hidden"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 420, damping: 42 }}
                className="fixed inset-y-0 left-0 z-40 w-80 overflow-y-auto bg-surface px-4 py-6 shadow-pop lg:hidden"
              >
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-heading text-lg font-bold text-ink">Menu admin</span>
                  <button onClick={() => setDrawerOpen(false)} aria-label="Fermer le menu">
                    <X size={20} strokeWidth={2} />
                  </button>
                </div>
                <NavList
                  pathname={pathname}
                  superAdmin={superAdmin || !user}
                  counts={counts}
                  onNavigate={() => setDrawerOpen(false)}
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {restrictedItem ? (
            <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-danger dark:bg-red-900/20">
                <ShieldAlert size={26} strokeWidth={2} />
              </span>
              <h1 className="font-heading text-xl font-extrabold text-ink">Accès réservé</h1>
              <p className="text-sm text-muted">
                &quot;{restrictedItem.label}&quot; n&apos;est accessible qu&apos;au super administrateur.
              </p>
              <Link href="/admin" className="text-sm font-semibold text-brand-600">
                Retour au tableau de bord →
              </Link>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
