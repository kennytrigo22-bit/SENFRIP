import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { type ProductCardArticle } from "@/components/product-card";
import { ProductGrid } from "@/components/product-grid";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

interface FavoriteEntry {
  id: string;
  article: ProductCardArticle;
}

async function getFavorites() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (!accessToken) return null;

  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/favorites/mine`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as FavoriteEntry[];
}

export default async function FavoritesPage() {
  const favorites = await getFavorites();
  if (favorites === null) redirect("/connexion");

  return (
    <main className="mx-auto max-w-md px-5 py-6 sm:max-w-2xl lg:max-w-6xl lg:px-8">
      <PageHeader title="Mes favoris" backHref="/dashboard" />

      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Aucun favori pour l'instant"
          description="Appuyez sur le cœur d'un article pour le retrouver ici plus tard."
        />
      ) : (
        <ProductGrid articles={favorites.map((f) => f.article)} />
      )}
    </main>
  );
}
