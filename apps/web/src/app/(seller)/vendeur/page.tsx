import { cookies } from "next/headers";
import Link from "next/link";
import {
  ChevronRight,
  Plus,
  Package,
  Truck,
  AlertTriangle,
  Wallet,
  User,
  Tag,
  BarChart3,
  WalletMinimal,
  Layers,
  Rocket,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface SellerDashboardStats {
  articlesEnLigne: number;
  articlesVendus: number;
  subOrdersEnAttenteDepot: number;
  revenusCumules: number;
  montantEnAttente: number;
  pendingSettlementsCount: number;
  openDisputesCount: number;
  ratingAverage: number;
  ratingCount: number;
  suspendedUntil: string | null;
  bannedAt: string | null;
}

async function getStats() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/me/seller-dashboard`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as SellerDashboardStats;
}

function buildMenuGroups(stats: SellerDashboardStats | null) {
  return [
    {
      title: "Mes ventes",
      items: [
        { href: "/vendeur/articles", label: "Mes articles", icon: Package, badge: 0 },
        {
          href: "/vendeur/ventes",
          label: "Mes ventes",
          icon: Truck,
          badge: stats?.subOrdersEnAttenteDepot ?? 0,
        },
        { href: "/vendeur/promo-codes", label: "Codes promo", icon: Tag, badge: 0 },
        { href: "/vendeur/remise-lot", label: "Remise multi-articles", icon: Layers, badge: 0 },
        { href: "/vendeur/boosts", label: "Mes mises en avant", icon: Rocket, badge: 0 },
        { href: "/vendeur/analytics", label: "Statistiques", icon: BarChart3, badge: 0 },
      ],
    },
    {
      title: "Paiements & litiges",
      items: [
        {
          href: "/vendeur/reglements",
          label: "Mes règlements",
          icon: Wallet,
          badge: stats?.pendingSettlementsCount ?? 0,
        },
        { href: "/vendeur/litiges", label: "Litiges", icon: AlertTriangle, badge: stats?.openDisputesCount ?? 0 },
      ],
    },
    {
      title: "Compte",
      items: [{ href: "/vendeur/profil", label: "Profil vendeur", icon: User, badge: 0 }],
    },
  ];
}

export default async function SellerDashboardPage() {
  const stats = await getStats();

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader
        title="Tableau de bord vendeur"
        backHref="/dashboard"
        action={
          <Link href="/vendeur/publier">
            <Button size="sm" className="flex items-center gap-1.5">
              <Plus size={16} strokeWidth={2.5} />
              Publier
            </Button>
          </Link>
        }
      />

      {stats?.bannedAt && (
        <Card className="mb-4 bg-red-50">
          <p className="text-sm font-semibold text-danger">Votre compte vendeur a été banni.</p>
        </Card>
      )}
      {!stats?.bannedAt && stats?.suspendedUntil && new Date(stats.suspendedUntil) > new Date() && (
        <Card className="mb-4 bg-warning-50">
          <p className="text-sm font-semibold text-warning-700">
            Compte suspendu jusqu&apos;au {new Date(stats.suspendedUntil).toLocaleString("fr-FR")}.
          </p>
        </Card>
      )}

      {stats && (
        <div className="lg:grid lg:grid-cols-[1.4fr_1fr] lg:gap-4">
          <div className="relative mb-4 overflow-hidden rounded-card bg-gradient-to-br from-brand-700 to-brand-500 p-5 text-white lg:mb-0 lg:p-7">
            <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-white/70">Solde en attente de règlement</p>
                <p className="mt-1 font-heading text-3xl font-extrabold lg:text-4xl">
                  {stats.montantEnAttente.toLocaleString("fr-FR")} FCFA
                </p>
                <p className="mt-1 text-xs text-white/70">
                  {stats.revenusCumules.toLocaleString("fr-FR")} FCFA déjà versés
                </p>
              </div>
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/15">
                <WalletMinimal size={20} strokeWidth={2} />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-2 lg:grid-rows-2">
            <Card>
              <p className="font-heading text-2xl font-extrabold text-ink">{stats.articlesEnLigne}</p>
              <p className="text-xs font-semibold text-muted">Articles en vente</p>
            </Card>
            <Card>
              <p className="font-heading text-2xl font-extrabold text-ink">{stats.articlesVendus}</p>
              <p className="text-xs font-semibold text-muted">Articles vendus</p>
            </Card>
            <Card>
              <p className="font-heading text-lg font-extrabold text-ink">
                ⭐ {stats.ratingAverage.toFixed(1)}
              </p>
              <p className="text-xs font-semibold text-muted">{stats.ratingCount} avis</p>
            </Card>
            <Card>
              <p className="font-heading text-lg font-extrabold text-ink">{stats.subOrdersEnAttenteDepot}</p>
              <p className="text-xs font-semibold text-muted">Dépôts en attente</p>
            </Card>
          </div>
        </div>
      )}

      <div className="mt-6 space-y-5 lg:mt-8 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:space-y-0">
        {buildMenuGroups(stats).map((group) => (
          <div key={group.title}>
            <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-muted">{group.title}</h2>
            <div className="overflow-hidden rounded-card bg-surface shadow-soft">
              {group.items.map(({ href, label, icon: Icon, badge }, index) => (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-soft ${index > 0 ? "border-t border-border" : ""}`}
                >
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink">
                    <Icon size={16} strokeWidth={2} />
                  </span>
                  <span className="flex-1 text-sm font-semibold text-ink">{label}</span>
                  {badge > 0 && (
                    <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-danger px-1.5 text-xs font-bold text-white">
                      {badge}
                    </span>
                  )}
                  <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
