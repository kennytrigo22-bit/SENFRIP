import Link from "next/link";
import { cookies } from "next/headers";
import { Star, Store, ChevronRight } from "lucide-react";
import { categoryIcon, type CatalogCategory } from "@/lib/category-icons";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

// Point d'entrée « parcourir » : les rayons d'un côté, les boutiques de
// l'autre. On n'y montre AUCUN produit — c'est un aiguillage. Choisir un rayon
// mène au catalogue filtré sur cette catégorie, choisir une boutique mène à
// celle du vendeur : dans les deux cas la page suivante n'affiche que les
// articles de la sélection.
//
// Fraîcheur : alignée sur le catalogue (1 min). L'annuaire des boutiques
// dépend en revanche du visiteur — un vendeur bloqué ne doit pas y
// réapparaître — donc il n'est mutualisé que pour les visiteurs anonymes.
const CATALOGUE_REVALIDATE_SECONDS = 60;

interface Vendor {
  id: string;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  avatarUrl: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  articlesCount: number;
}

async function getCategories(): Promise<CatalogCategory[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/categories`, {
    next: { revalidate: CATALOGUE_REVALIDATE_SECONDS },
  });
  if (!res.ok) return [];
  return (await res.json()) as CatalogCategory[];
}

async function getVendors(accessToken?: string): Promise<Vendor[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/vendors`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    ...(accessToken
      ? { cache: "no-store" as const }
      : { next: { revalidate: CATALOGUE_REVALIDATE_SECONDS } }),
  });
  if (!res.ok) return [];
  return (await res.json()) as Vendor[];
}

function vendorName(vendor: Vendor) {
  const name = `${vendor.firstName ?? ""} ${vendor.lastName ?? ""}`.trim();
  return name || "Boutique";
}

export const metadata = {
  title: "Catalogue — KatiKati",
  description: "Parcourez les rayons et les boutiques de KatiKati.",
};

export default async function CataloguePage() {
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  const [categories, vendors] = await Promise.all([getCategories(), getVendors(accessToken)]);
  const rootCategories = categories.filter((c) => !c.parentId);

  return (
    <main className="mx-auto w-full max-w-[1280px] px-5 pb-6 pt-4 lg:px-8">
      <h1 className="font-heading text-2xl font-extrabold text-ink">Catalogue</h1>
      <p className="mt-1 text-sm text-muted">
        Choisissez un rayon ou une boutique pour n&apos;en voir que les articles.
      </p>

      <h2 className="mb-3 mt-7 font-heading text-lg font-extrabold text-ink">Rayons</h2>
      {rootCategories.length === 0 ? (
        <p className="text-sm text-muted">Aucun rayon pour le moment.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {rootCategories.map((category) => {
            const Icon = categoryIcon(category);
            const childCount = categories.filter((c) => c.parentId === category.id).length;
            return (
              <Link
                key={category.id}
                href={`/?categoryId=${category.id}`}
                className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-soft transition-transform active:scale-[0.98]"
              >
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/30 dark:text-brand-300">
                  <Icon size={20} strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{category.name}</span>
                  <span className="block text-xs text-muted">
                    {childCount > 0 ? `${childCount} sous-rayons` : "Voir les articles"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <h2 className="mb-3 mt-8 font-heading text-lg font-extrabold text-ink">Boutiques</h2>
      {vendors.length === 0 ? (
        <p className="text-sm text-muted">Aucune boutique n&apos;a d&apos;article en ligne pour le moment.</p>
      ) : (
        <ul className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
          {vendors.map((vendor, index) => (
            <li key={vendor.id}>
              <Link
                href={`/vendeur/${vendor.id}`}
                className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-soft ${
                  index > 0 ? "border-t border-border" : ""
                }`}
              >
                {vendor.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={vendor.avatarUrl}
                    alt=""
                    className="h-11 w-11 flex-shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-900/30 dark:text-brand-300">
                    <Store size={18} strokeWidth={1.75} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-ink">{vendorName(vendor)}</span>
                  <span className="flex items-center gap-2 text-xs text-muted">
                    <span>
                      {vendor.articlesCount} article{vendor.articlesCount > 1 ? "s" : ""}
                    </span>
                    {vendor.ratingCount > 0 && (
                      <span className="flex items-center gap-0.5">
                        <Star size={12} className="fill-amber-400 text-amber-400" />
                        {vendor.ratingAverage?.toFixed(1)}
                      </span>
                    )}
                    {vendor.city && <span className="truncate">{vendor.city}</span>}
                  </span>
                </span>
                <ChevronRight size={18} strokeWidth={2} className="flex-shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
