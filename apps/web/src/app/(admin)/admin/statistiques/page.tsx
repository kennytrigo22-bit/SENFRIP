import { cookies } from "next/headers";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { ReportDownload } from "@/components/report-download";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface AdminStats {
  totalOrders: number;
  commissionCollectee: number;
  montantEnAttenteReglement: number;
  montantDejaRegle: number;
  totalRembourse: number;
  tauxRefusLivraison: number;
  topVendors: { seller: { firstName: string | null; lastName: string | null } | null; totalPaid: number }[];
  topCategories: { category: { name: string } | null; articlesVendus: number }[];
}

async function getStats() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/stats`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as AdminStats;
}

export default async function AdminStatsPage() {
  const stats = await getStats();

  if (!stats) {
    return (
      <main className="mx-auto w-full max-w-6xl">
        <p className="text-sm text-muted">Impossible de charger les statistiques.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Statistiques" backHref="/admin" />

      <Card className="mb-6">
        <h2 className="mb-2 font-heading font-bold text-ink">Rapport exportable</h2>
        <p className="mb-3 text-sm text-muted">
          Ventes, commissions, remises et avis sur la période choisie.
        </p>
        <ReportDownload scope="admin" />
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card>
          <p className="font-heading text-2xl font-extrabold text-brand-600">{stats.totalOrders}</p>
          <p className="text-xs font-semibold text-muted">Commandes totales</p>
        </Card>
        <Card>
          <p className="font-heading text-2xl font-extrabold text-brand-600">
            {stats.commissionCollectee.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="text-xs font-semibold text-muted">Commission KatiKati collectée</p>
        </Card>
        <Card>
          <p className="font-heading text-2xl font-extrabold text-brand-600">
            {(stats.tauxRefusLivraison * 100).toFixed(1)} %
          </p>
          <p className="text-xs font-semibold text-muted">Taux de refus à la livraison</p>
        </Card>
        <Card>
          <p className="font-heading text-lg font-extrabold text-ink">
            {stats.montantEnAttenteReglement.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="text-xs font-semibold text-muted">En attente de règlement vendeur</p>
        </Card>
        <Card>
          <p className="font-heading text-lg font-extrabold text-ink">
            {stats.montantDejaRegle.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="text-xs font-semibold text-muted">Déjà réglé aux vendeurs</p>
        </Card>
        <Card>
          <p className="font-heading text-lg font-extrabold text-ink">
            {stats.totalRembourse.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="text-xs font-semibold text-muted">Total remboursé aux acheteurs</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-heading font-bold text-ink">Top vendeurs (montant réglé)</h2>
          {stats.topVendors.length === 0 ? (
            <p className="text-sm text-muted">Aucune donnée.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {stats.topVendors.map((v, i) => (
                <li key={i} className="flex justify-between">
                  <span className="text-muted">
                    {v.seller ? `${v.seller.firstName ?? ""} ${v.seller.lastName ?? ""}`.trim() : "—"}
                  </span>
                  <span className="font-semibold text-ink">
                    {v.totalPaid.toLocaleString("fr-FR")} FCFA
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-heading font-bold text-ink">Top catégories (articles vendus)</h2>
          {stats.topCategories.length === 0 ? (
            <p className="text-sm text-muted">Aucune donnée.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {stats.topCategories.map((c, i) => (
                <li key={i} className="flex justify-between">
                  <span className="text-muted">{c.category?.name ?? "—"}</span>
                  <span className="font-semibold text-ink">{c.articlesVendus}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}
