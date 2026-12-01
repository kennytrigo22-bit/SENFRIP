import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { fetchSiteContent } from "@/lib/site-content";
import {
  ChevronRight,
  Package,
  Heart,
  AlertTriangle,
  MapPin,
  UserPen,
  ShieldCheck,
  LifeBuoy,
  Bell,
  Wallet,
  Star,
  ShieldOff,
  Search,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { LogoutButton } from "@/components/logout-button";

async function getMe() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}

export default async function BuyerDashboardPage() {
  const [user, { features }] = await Promise.all([getMe(), fetchSiteContent()]);
  if (!user) redirect("/connexion");

  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase();

  const MENU_GROUPS = [
    {
      title: "Mon compte",
      items: [
        { href: "/profil", label: "Informations personnelles", icon: UserPen },
        { href: "/adresses", label: "Adresses enregistrées", icon: MapPin },
        ...(user.isAdmin ? [{ href: "/admin", label: "Back-office admin", icon: ShieldCheck }] : []),
      ],
    },
    {
      title: "Mes achats",
      items: [
        { href: "/commandes", label: "Historique des commandes", icon: Package },
        { href: "/favoris", label: "Articles favoris", icon: Heart },
        { href: "/recherches-sauvegardees", label: "Recherches enregistrées", icon: Search },
        { href: "/litiges", label: "Mes litiges", icon: AlertTriangle },
      ],
    },
    {
      title: "Paramètres",
      items: [
        { href: "/notifications", label: "Notifications", icon: Bell },
        { href: "/blocages", label: "Utilisateurs bloqués", icon: ShieldOff },
        { href: "/support", label: "Aide & support", icon: LifeBuoy },
      ],
    },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-6 lg:px-8 lg:py-10">
      <div className="lg:grid lg:grid-cols-[320px_1fr] lg:items-start lg:gap-8">
        <div className="lg:sticky lg:top-24 lg:space-y-5">
          <Card className="flex flex-col items-center text-center lg:p-8">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-heading text-xl font-extrabold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 lg:h-24 lg:w-24 lg:text-2xl">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initials || "?"
              )}
            </div>
            <h1 className="mt-3 font-heading text-lg font-extrabold text-ink lg:text-xl">
              {user.firstName} {user.lastName}
            </h1>
            <p className="text-sm text-muted">
              {user.username ? `@${user.username}` : features.phoneAuth ? (user.phone ?? user.email) : user.email}
            </p>
            {user.vendorProfile && (
              <span className="mt-2 flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                <Star size={12} className="fill-brand-700 text-brand-700 dark:fill-brand-300 dark:text-brand-300" />
                {user.vendorProfile.ratingAverage.toFixed(1)} ({user.vendorProfile.ratingCount} avis)
              </span>
            )}
            <div className="mt-4 w-full border-t border-border pt-4 text-left text-sm">
              {features.phoneAuth && (
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-muted">Téléphone</span>
                  <span className="flex items-center gap-2 font-semibold text-ink">
                    {user.phone ?? "—"}
                    {user.phone && (
                      <Badge variant={user.phoneVerifiedAt ? "success" : "warning"}>
                        {user.phoneVerifiedAt ? "vérifié" : "non vérifié"}
                      </Badge>
                    )}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted">Email</span>
                <span className="flex items-center gap-2 font-semibold text-ink">
                  {user.email ?? "—"}
                  {user.email && (
                    <Badge variant={user.emailVerifiedAt ? "success" : "warning"}>
                      {user.emailVerifiedAt ? "vérifié" : "non vérifié"}
                    </Badge>
                  )}
                </span>
              </div>
            </div>
            <div className="mt-4 w-full">
              <LogoutButton />
            </div>
          </Card>
        </div>

        <div className="mt-6 lg:mt-0">
          {user.vendorProfile && (
            <Link href="/vendeur" className="mb-6 block">
              <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-brand-700 to-brand-500 p-5 text-white lg:p-7">
                <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
                <div className="relative flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 lg:h-12 lg:w-12">
                      <Wallet size={18} strokeWidth={2} />
                    </span>
                    <span className="text-sm font-bold lg:text-base">Tableau de bord vendeur</span>
                  </div>
                  <ChevronRight size={18} />
                </div>
              </div>
            </Link>
          )}

          <div className="space-y-8">
            {MENU_GROUPS.map((group) => (
              <div key={group.title}>
                <h2 className="mb-3 px-1 text-xs font-bold uppercase tracking-wide text-muted">{group.title}</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map(({ href, label, icon: Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className="group flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-pop"
                    >
                      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink transition-colors group-hover:bg-brand-100 group-hover:text-brand-700 dark:group-hover:bg-brand-900/40 dark:group-hover:text-brand-300">
                        <Icon size={18} strokeWidth={2} />
                      </span>
                      <span className="flex-1 text-sm font-semibold text-ink">{label}</span>
                      <ChevronRight
                        size={18}
                        className="flex-shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                      />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
