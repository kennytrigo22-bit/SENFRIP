import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Star, Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ProductGrid } from "@/components/product-grid";
import { type ProductCardArticle } from "@/components/product-card";
import { FollowVendorButton } from "@/components/follow-vendor-button";
import { ContactSellerButton } from "@/components/contact-seller-button";
import { BlockVendorButton } from "@/components/block-vendor-button";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

interface VendorProfile {
  id: string;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  avatarUrl: string | null;
  memberSince: string;
  ratingAverage: number;
  ratingCount: number;
  isFollowing: boolean;
  blockedByMe: boolean;
  blockedByThem: boolean;
}

interface SellerReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  buyer: { firstName: string | null; lastName: string | null };
}

async function getVendorProfile(sellerId: string, accessToken?: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/vendors/${sellerId}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Erreur lors du chargement de la boutique.");
  return (await res.json()) as VendorProfile;
}

async function getVendorArticles(sellerId: string, accessToken?: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/vendors/${sellerId}/articles?pageSize=24`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    cache: "no-store",
  });
  if (!res.ok) return { items: [] as ProductCardArticle[], total: 0 };
  return (await res.json()) as { items: ProductCardArticle[]; total: number };
}

async function getSellerReviews(sellerId: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/reviews/seller/${sellerId}`, { cache: "no-store" });
  if (!res.ok) return [];
  return (await res.json()) as SellerReview[];
}

async function getMe(accessToken?: string) {
  if (!accessToken) return null;
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as { id: string };
}

export default async function VendorShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;

  const [profile, articlesResult, reviews, me] = await Promise.all([
    getVendorProfile(id, accessToken),
    getVendorArticles(id, accessToken),
    getSellerReviews(id),
    getMe(accessToken),
  ]);
  if (!profile) notFound();

  const isOwnShop = me?.id === profile.id;
  const isBlocked = profile.blockedByMe || profile.blockedByThem;
  const sellerInitials = `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase();
  const memberSince = new Date(profile.memberSince).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Boutique" backHref="/" />

      <Card className="mb-6 flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-600 font-heading text-2xl font-bold text-white">
          {profile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            sellerInitials || "?"
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-xl font-extrabold text-ink">
            {profile.firstName} {profile.lastName?.charAt(0)}.
          </h1>
          <p className="flex items-center justify-center gap-1 text-sm text-muted sm:justify-start">
            <Star size={14} className="fill-amber-400 text-amber-400" />
            {profile.ratingAverage.toFixed(1)}
            <span>({profile.ratingCount} avis)</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            {profile.city && <Badge variant="neutral">{profile.city}</Badge>}
            <Badge variant="neutral">Membre depuis {memberSince}</Badge>
          </div>
        </div>
        {!isOwnShop && (
          <div className="flex flex-shrink-0 flex-col items-center gap-1.5 sm:items-end">
            {!isBlocked && (
              <>
                <FollowVendorButton sellerId={profile.id} />
                <ContactSellerButton sellerId={profile.id} />
              </>
            )}
            <BlockVendorButton sellerId={profile.id} />
          </div>
        )}
      </Card>

      {profile.blockedByMe && (
        <Alert variant="neutral" className="mb-6">
          Vous avez bloqué ce vendeur — ses annonces sont masquées et la messagerie est désactivée.
        </Alert>
      )}
      {profile.blockedByThem && !profile.blockedByMe && (
        <Alert variant="neutral" className="mb-6">
          Ce vendeur vous a bloqué.
        </Alert>
      )}

      <h2 className="mb-3 font-heading text-lg font-bold text-ink">Annonces ({articlesResult.total})</h2>
      {articlesResult.items.length === 0 ? (
        <EmptyState
          icon={Store}
          title="Aucune annonce"
          description="Ce vendeur n'a pas d'article en ligne pour le moment."
        />
      ) : (
        <ProductGrid articles={articlesResult.items} />
      )}

      {reviews.length > 0 && (
        <div className="mt-8 border-t border-border pt-5">
          <h2 className="mb-3 font-heading text-base font-bold text-ink">Avis ({reviews.length})</h2>
          <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
            {reviews.map((review) => (
              <Card key={review.id}>
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: review.rating }).map((_, i) => (
                      <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
                    ))}
                  </p>
                  <p className="text-xs text-muted">{new Date(review.createdAt).toLocaleDateString("fr-FR")}</p>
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
    </main>
  );
}
