"use client";

import { useEffect, useState } from "react";
import { Users, Store, UserCheck, Package, PackageCheck, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface Dashboard {
  totalUsers: number;
  totalVendors: number;
  totalClients: number;
  availableArticles: number;
  soldArticles: number;
  totalCommission: number;
  salesOverTime: { date: string; count: number; revenue: number }[];
}

interface Overview {
  topCategories: { category: { name: string } | null; articlesVendus: number }[];
}

// Orange de la marque. Recharts attend une couleur littérale, pas une
// classe Tailwind — d'où la constante, qui doit rester alignée sur
// `accent.500` de tailwind.config.ts. Les barres sont de la donnée, pas
// de la structure : elles prennent donc la couleur d'accent et non le vert.
const BRAND = "#fe9f02";

function ChartTooltip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-soft">
      <p className="font-semibold text-ink">{label}</p>
      <p className="text-muted">
        {payload[0].value.toLocaleString("fr-FR")} {unit}
      </p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/admin/stats/dashboard")
      .then(setDashboard)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
    apiProxy("/admin/stats").then(setOverview).catch(() => undefined);
  }, []);

  const kpis = dashboard
    ? [
        { label: "Utilisateurs", value: dashboard.totalUsers, icon: Users },
        { label: "Vendeurs", value: dashboard.totalVendors, icon: Store },
        { label: "Clients (jamais vendu)", value: dashboard.totalClients, icon: UserCheck },
        { label: "Articles disponibles", value: dashboard.availableArticles, icon: Package },
        { label: "Articles vendus", value: dashboard.soldArticles, icon: PackageCheck },
        {
          label: "Commission gagnée",
          value: `${dashboard.totalCommission.toLocaleString("fr-FR")} FCFA`,
          icon: Wallet,
        },
      ]
    : [];

  const salesChartData = dashboard?.salesOverTime.map((d) => ({
    day: new Date(d.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    revenue: d.revenue,
  }));

  const categoryChartData = overview?.topCategories
    .filter((c) => c.category)
    .map((c) => ({ name: c.category!.name, vendus: c.articlesVendus }));

  return (
    <main className="mx-auto w-full max-w-7xl">
      <PageHeader title="Tableau de bord" backHref="/dashboard" />
      <p className="mb-6 text-sm text-muted">Vue d&apos;ensemble de la marketplace KatiKati.</p>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {!dashboard ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {kpis.map(({ label, value, icon: Icon }) => (
              <Card key={label} className="flex flex-col gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/30">
                  <Icon size={16} strokeWidth={2} />
                </span>
                <p className="font-heading text-xl font-extrabold text-ink">{value}</p>
                <p className="text-xs font-semibold text-muted">{label}</p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 font-heading font-bold text-ink">
                Chiffre d&apos;affaires — 14 derniers jours
              </h2>
              {salesChartData && salesChartData.some((d) => d.revenue > 0) ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={salesChartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#9ca3af" opacity={0.25} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip content={<ChartTooltip unit="FCFA" />} cursor={{ fill: "#9ca3af", opacity: 0.1 }} />
                    <Bar dataKey="revenue" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-sm text-muted">Aucune vente sur cette période.</p>
              )}
            </Card>

            <Card>
              <h2 className="mb-4 font-heading font-bold text-ink">Top catégories (articles vendus)</h2>
              {categoryChartData && categoryChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={categoryChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid horizontal={false} stroke="#9ca3af" opacity={0.25} />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={100}
                      tick={{ fontSize: 11, fill: "#9ca3af" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ChartTooltip unit="vendus" />} cursor={{ fill: "#9ca3af", opacity: 0.1 }} />
                    <Bar dataKey="vendus" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-10 text-center text-sm text-muted">Aucune vente pour le moment.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </main>
  );
}
