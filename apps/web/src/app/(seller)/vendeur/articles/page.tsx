import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { VendorArticleActions } from "@/components/vendor-article-actions";
import { BoostArticleButton } from "@/components/boost-article-button";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface Article {
  id: string;
  title: string;
  price: number;
  status: string;
  photos: { url: string }[];
  lastBumpedAt: string | null;
}

const STATUS_LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  BROUILLON: { label: "Brouillon", variant: "neutral" },
  EN_ATTENTE_MODERATION: { label: "En attente de modération", variant: "warning" },
  EN_LIGNE: { label: "En ligne", variant: "success" },
  RESERVE: { label: "Réservé", variant: "warning" },
  VENDU: { label: "Vendu", variant: "brand" },
  RETIRE: { label: "Retiré", variant: "neutral" },
  REFUSE: { label: "Refusé", variant: "danger" },
};

function daysAgoLabel(dateString: string | null) {
  if (!dateString) return null;
  const days = Math.floor((Date.now() - new Date(dateString).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "aujourd'hui";
  return `il y a ${days} jour${days > 1 ? "s" : ""}`;
}

async function getMyArticles() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/articles/mine`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as Article[];
}

export default async function MyArticlesPage() {
  const articles = await getMyArticles();
  if (articles === null) redirect("/connexion");

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader
        title="Mes articles"
        backHref="/vendeur"
        action={
          <Link href="/vendeur/publier">
            <Button size="sm">+ Publier</Button>
          </Link>
        }
      />

      {articles.length === 0 ? (
        <EmptyState
          icon={PackagePlus}
          title="Aucun article publié"
          description="Publiez votre première pièce, ça prend moins de 2 minutes."
        />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {articles.map((article) => {
            const status = STATUS_LABELS[article.status] ?? { label: article.status, variant: "neutral" as const };
            return (
              <Card key={article.id}>
                <div className="flex items-center gap-3">
                  <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-neutral-100">
                    {article.photos[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={article.photos[0].url} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading font-bold text-neutral-900">{article.title}</p>
                    <p className="text-sm font-semibold text-brand-600">
                      {article.price.toLocaleString("fr-FR")} FCFA
                    </p>
                    <Badge variant={status.variant} className="mt-1">
                      {status.label}
                    </Badge>
                    {article.status === "EN_LIGNE" && daysAgoLabel(article.lastBumpedAt) && (
                      <p className="mt-0.5 text-xs text-muted">
                        Dernière remontée : {daysAgoLabel(article.lastBumpedAt)}
                      </p>
                    )}
                  </div>
                </div>
                <VendorArticleActions articleId={article.id} status={article.status} />
                {article.status === "EN_LIGNE" && <BoostArticleButton articleId={article.id} />}
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
