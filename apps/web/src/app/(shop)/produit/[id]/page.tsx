import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Truck, Store as StoreIcon, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ProductGallery } from "@/components/product-gallery";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { FavoriteButton } from "@/components/favorite-button";
import { ShareButton } from "@/components/share-button";
import { FollowVendorButton } from "@/components/follow-vendor-button";
import { ContactSellerButton } from "@/components/contact-seller-button";
import { ArticlePrice } from "@/components/article-price";
import { ReportButton } from "@/components/report-button";

// Les avis n'ont pas cette contrainte : ils changent rarement et ne
// conditionnent aucune decision d'achat immediate.
const REVIEWS_REVALIDATE_SECONDS = 300;

interface ArticleDetail {
  id: string;
  title: string;
  description: string;
  price: number;
  brand: string | null;
  size: string | null;
  status: string;
  quantityAvailable: number;
  photos: { url: string }[];
  category: { id: string; name: string };
  grade: { label: string; description: string };
  seller: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    city: string | null;
    avatarUrl?: string | null;
    vendorProfile: { ratingAverage: number; ratingCount: number } | null;
  };
}

interface SellerReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  buyer: { firstName: string | null; lastName: string | null };
}

// La disponibilite affichee ici doit suivre la realite a la seconde, donc
// aucun cache de donnees cote Next : chaque rendu interroge l'API.
//
// `revalidate: 1` a ete essaye et rejete : le cache de donnees de Next est
// un stale-while-revalidate, il ressert la version perimee au premier
// visiteur qui arrive apres l'expiration et ne se rafraichit qu'en
// arriere-plan (mesure : il faut deux requetes pour voir un changement).
// Ce visiteur-la est precisement celui qu'on ne veut pas tromper sur la
// disponibilite d'un article. La mutualisation se fait a la place cote
// API, ou l'en-tete `max-age=1` absorbe les rafales sans jamais servir de
// perime.
async function getArticle(id: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/articles/${id}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Erreur lors du chargement de l'article.");
  return (await res.json()) as ArticleDetail;
}

async function getSellerReviews(sellerId: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/reviews/seller/${sellerId}`, {
    next: { revalidate: REVIEWS_REVALIDATE_SECONDS },
  });
  if (!res.ok) return [];
  return (await res.json()) as SellerReview[];
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) notFound();
  const reviews = await getSellerReviews(article.seller.id);
  const sellerInitials = `${article.seller.firstName?.[0] ?? ""}${article.seller.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <main className="mx-auto w-full max-w-[1280px] pb-28 lg:px-8 lg:py-8 lg:pb-8">
      <div className="lg:flex lg:gap-10 lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-8 lg:shadow-soft">
        {/* Colonne image — reste visible au scroll sur desktop */}
        <div className="relative lg:w-1/2 lg:flex-shrink-0">
          <div className="lg:sticky lg:top-28">
            <ProductGallery photos={article.photos} alt={article.title} />
          </div>
          <Link
            href="/"
            aria-label="Retour au catalogue"
            className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-surface/90 shadow-soft backdrop-blur lg:hidden"
          >
            <ArrowLeft size={20} strokeWidth={2.25} />
          </Link>
          <div className="absolute right-4 top-4 flex items-center gap-2 lg:hidden">
            <ShareButton title={article.title} variant="floating" />
            <FavoriteButton articleId={article.id} variant="floating" />
          </div>
        </div>

        {/* Colonne informations */}
        <div className="px-5 pt-5 lg:w-1/2 lg:px-0 lg:pt-0">
          <div className="hidden items-center justify-between lg:flex">
            <Link href="/" className="flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
              <ArrowLeft size={16} strokeWidth={2.25} />
              Retour au catalogue
            </Link>
            <div className="flex items-center gap-2">
              <ShareButton title={article.title} />
              <FavoriteButton articleId={article.id} />
            </div>
          </div>

          <h1 className="mt-4 font-heading text-xl font-extrabold text-ink lg:mt-6 lg:text-3xl">
            {article.title}
          </h1>
          <ArticlePrice articleId={article.id} listedPrice={article.price} />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {article.size && <Badge variant="neutral">Taille : {article.size}</Badge>}
            <Badge variant="brand">{article.grade.label}</Badge>
            {article.seller.city && <Badge variant="neutral">{article.seller.city}</Badge>}
            {article.status === "VENDU" && <Badge variant="danger">Vendu</Badge>}
            {article.status === "RESERVE" && <Badge variant="warning">Réservé</Badge>}
            {article.status === "EN_LIGNE" && article.quantityAvailable > 1 && (
              <Badge variant="success">{article.quantityAvailable} en stock</Badge>
            )}
          </div>

          {article.status === "EN_LIGNE" && (
            <div className="fixed inset-x-0 bottom-20 z-10 mx-auto max-w-md border-t border-border bg-surface/95 px-5 py-3 backdrop-blur lg:static lg:inset-auto lg:mt-5 lg:max-w-none lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-0">
              <AddToCartButton articleId={article.id} />
            </div>
          )}

          <div className="mt-5 border-t border-border pt-5">
            <h2 className="mb-2 font-heading text-base font-bold text-ink">Description</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted">{article.description}</p>
          </div>

          <Card className="mt-5 flex items-center gap-3 bg-brand-50 dark:bg-brand-900/20">
            <Link href={`/vendeur/${article.seller.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-600 font-heading font-bold text-white">
                {article.seller.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.seller.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  sellerInitials || "?"
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading font-bold text-ink">
                  {article.seller.firstName} {article.seller.lastName?.charAt(0)}.
                </p>
                <p className="flex items-center gap-1 text-sm text-muted">
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  {article.seller.vendorProfile?.ratingAverage.toFixed(1) ?? "—"}
                  <span>({article.seller.vendorProfile?.ratingCount ?? 0} avis)</span>
                </p>
              </div>
            </Link>
            <div className="flex flex-shrink-0 flex-col items-end gap-1.5">
              <FollowVendorButton sellerId={article.seller.id} />
              <ContactSellerButton sellerId={article.seller.id} articleId={article.id} />
            </div>
          </Card>

          <div className="mt-5 border-t border-border pt-5">
            <h2 className="mb-2 font-heading text-base font-bold text-ink">Livraison</h2>
            <div className="space-y-2">
              <div className="flex items-center gap-3 rounded-2xl bg-surface-soft px-4 py-3">
                <Truck size={18} strokeWidth={2} className="flex-shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Livraison à domicile</p>
                  <p className="text-xs text-muted">Frais calculés selon votre zone au moment de la commande</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-surface-soft px-4 py-3">
                <StoreIcon size={18} strokeWidth={2} className="flex-shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Retrait en point relais</p>
                  <p className="text-xs text-muted">Gratuit — récupérez quand vous voulez</p>
                </div>
              </div>
            </div>
          </div>

          <ReportButton articleId={article.id} vendorId={article.seller.id} />

          {reviews.length > 0 && (
            <div className="mt-8 border-t border-border pt-5">
              <h2 className="mb-3 font-heading text-base font-bold text-ink">
                Avis sur ce vendeur ({reviews.length})
              </h2>
              <div className="space-y-3">
                {reviews.map((review) => (
                  <Card key={review.id}>
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: review.rating }).map((_, i) => (
                          <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                        ))}
                      </p>
                      <p className="text-xs text-muted">
                        {new Date(review.createdAt).toLocaleDateString("fr-FR")}
                      </p>
                    </div>
                    <p className="text-xs text-muted">
                      {review.buyer.firstName} {review.buyer.lastName?.charAt(0)}.
                    </p>
                    {review.comment && <p className="mt-1 text-sm text-ink">{review.comment}</p>}
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
