"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { ReportDownload } from "@/components/report-download";
import { apiProxy, ApiError } from "@/lib/api";

interface Article {
  id: string;
  title: string;
  price: number;
  viewCount: number;
  status: string;
}

interface PromoStats {
  totalRedemptions: number;
  totalDiscountGiven: number;
  topCodes: { code: string; uses: number; totalDiscount: number }[];
}

export default function VendorAnalyticsPage() {
  const [articles, setArticles] = useState<Article[] | null>(null);
  const [promoStats, setPromoStats] = useState<PromoStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/articles/mine")
      .then((data: Article[]) => setArticles([...data].sort((a, b) => b.viewCount - a.viewCount)))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
    apiProxy("/promo-codes/mine/stats").then(setPromoStats).catch(() => undefined);
  }, []);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes statistiques" backHref="/vendeur" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <Card className="mb-6">
        <h2 className="mb-2 font-heading font-bold text-ink">Rapport exportable</h2>
        <p className="mb-3 text-sm text-muted">Ventes, gains nets, remises et avis reçus sur la période choisie.</p>
        <ReportDownload scope="vendor" />
      </Card>

      <div className="lg:grid lg:grid-cols-2 lg:gap-5">
        <Card className="mb-6 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Articles les plus vus</h2>
          {!articles || articles.length === 0 ? (
            <p className="text-sm text-muted">Pas encore d&apos;article publié.</p>
          ) : (
            <div className="space-y-2">
              {articles.slice(0, 10).map((a) => (
                <div key={a.id} className="flex items-center justify-between text-sm">
                  <div className="min-w-0">
                    <p className="truncate text-ink">{a.title}</p>
                    <p className="text-xs text-muted">{a.price.toLocaleString("fr-FR")} FCFA</p>
                  </div>
                  <span className="flex flex-shrink-0 items-center gap-1 font-semibold text-brand-600">
                    <Eye size={14} strokeWidth={2} />
                    {a.viewCount}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading font-bold text-ink">Mes codes promo</h2>
            <Link href="/vendeur/promo-codes" className="text-xs font-semibold text-brand-600">
              Gérer →
            </Link>
          </div>
          {!promoStats ? (
            <p className="text-sm text-muted">Chargement...</p>
          ) : promoStats.totalRedemptions === 0 ? (
            <p className="text-sm text-muted">Aucun code promo utilisé pour le moment.</p>
          ) : (
            <>
              <p className="mb-3 text-sm text-ink">
                <strong>{promoStats.totalRedemptions}</strong> utilisation(s) ·{" "}
                <strong>{promoStats.totalDiscountGiven.toLocaleString("fr-FR")} FCFA</strong> remisés au total
              </p>
              <div className="space-y-2">
                {promoStats.topCodes.map((c) => (
                  <div key={c.code} className="flex items-center justify-between text-sm">
                    <span className="font-mono text-ink">{c.code}</span>
                    <span className="text-muted">
                      {c.uses} fois · {c.totalDiscount.toLocaleString("fr-FR")} FCFA
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}
