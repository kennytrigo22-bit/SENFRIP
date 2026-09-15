import Link from "next/link";
import { cookies } from "next/headers";
import {
  SearchX,
  Shirt,
  Footprints,
  Sofa,
  Baby,
  Smartphone,
  Laptop,
  Guitar,
  Dumbbell,
  BookOpen,
  Car,
  Bike,
  Gamepad2,
  Wrench,
  Gem,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { type ProductCardArticle } from "@/components/product-card";
import { ProductGrid } from "@/components/product-grid";
import { CatalogFilters } from "@/components/catalog-filters";
import { EmptyState } from "@/components/empty-state";
import { HeroCarousel } from "@/components/hero-carousel";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";

// Fraicheur acceptee sur le catalogue, arretee avec le proprietaire du
// produit : 1 min. Doit rester alignee avec CATALOG_TTL_SECONDS cote API.
const CATALOG_REVALIDATE_SECONDS = 60;

interface CatalogResponse {
  items: ProductCardArticle[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface Category {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
}

// L'icône se déduit du contenu de la catégorie, jamais de sa position dans la
// liste. L'ancienne version piochait dans un tableau d'icônes de vêtements par
// index : "Meubles" héritait d'un t-shirt, et toute catégorie créée ensuite par
// un admin recevait une icône au hasard.
//
// Les mots-clés sont cherchés dans le slug (donc sans accent ni casse) : une
// catégorie "Électronique" ou "Instruments de musique" créée demain depuis le
// back-office tombe sur la bonne icône sans toucher au code, et `Tag` reste le
// repli neutre pour tout ce qui n'est pas prévu — bien plus honnête qu'un
// vêtement arbitraire.
const CATEGORY_ICON_RULES: Array<[readonly string[], LucideIcon]> = [
  [["meuble", "maison", "deco", "jardin"], Sofa],
  [["bebe", "enfant", "puericulture"], Baby],
  [["chaussure", "basket", "sandale", "botte"], Footprints],
  [["telephone", "smartphone", "mobile"], Smartphone],
  [["informatique", "ordinateur", "electromenager", "electronique", "high-tech"], Laptop],
  [["musique", "instrument"], Guitar],
  [["sport", "fitness", "musculation"], Dumbbell],
  [["livre", "bd", "manga", "papeterie"], BookOpen],
  [["velo", "trottinette"], Bike],
  [["auto", "moto", "voiture", "piece"], Car],
  [["jeu", "jouet", "console"], Gamepad2],
  [["bricolage", "outil", "outillage"], Wrench],
  [["bijou", "montre", "accessoire"], Gem],
  [["vetement", "mode", "homme", "femme"], Shirt],
];

function categoryIcon(category: Category): LucideIcon {
  const haystack = `${category.slug} ${category.name}`.toLowerCase();
  for (const [keywords, Icon] of CATEGORY_ICON_RULES) {
    if (keywords.some((keyword) => haystack.includes(keyword))) return Icon;
  }
  return Tag;
}

// Les catégories racine viennent de la base avec des noms complets
// ("Vêtements Homme") ; la rangée d'icônes affiche une version courte
// ("Hommes") pour rester lisible en pastille compacte.
const SHORT_CATEGORY_LABELS: Record<string, string> = {
  "Vêtements Homme": "Hommes",
  "Vêtements Femme": "Femmes",
  "Vêtements Enfant": "Enfants",
};

function shortCategoryLabel(name: string) {
  return SHORT_CATEGORY_LABELS[name] ?? name;
}

// Le jeton est transmis a l'API quand le visiteur est connecte : sans lui,
// findCatalog ne recoit aucun viewerId et les annonces des vendeurs bloques
// (dans un sens comme dans l'autre) resteraient visibles dans le catalogue.
//
// C'est aussi ce qui dicte la strategie de cache : une reponse anonyme est la
// meme pour tout le monde et se mutualise sur 1 min ; une reponse connectee
// est filtree pour ce visiteur-la et ne doit jamais etre mise en cache
// partage, sinon le blocage fuiterait d'un compte a l'autre.
async function getCatalog(
  searchParams: Record<string, string | undefined>,
  accessToken?: string,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value) params.set(key, value);
  }
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/articles?${params.toString()}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    ...(accessToken
      ? { cache: "no-store" as const }
      : { next: { revalidate: CATALOG_REVALIDATE_SECONDS } }),
  });
  if (!res.ok) return null;
  return (await res.json()) as CatalogResponse;
}

// Donnees de reference administrees : identiques pour tous les visiteurs,
// connectes ou non, donc mutualisables sans reserve.
async function getRootCategories() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/categories`, {
    next: { revalidate: CATALOG_REVALIDATE_SECONDS },
  });
  if (!res.ok) return [];
  const all = (await res.json()) as Category[];
  return all.filter((c) => !c.parentId);
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  const [catalog, rootCategories] = await Promise.all([
    getCatalog(params, accessToken),
    getRootCategories(),
  ]);
  const page = catalog?.page ?? 1;
  const totalPages = catalog?.totalPages ?? 1;
  const hasActiveQuery = Object.keys(params).length > 0;

  function pageHref(targetPage: number) {
    const next = new URLSearchParams(params as Record<string, string>);
    next.set("page", String(targetPage));
    return `/?${next.toString()}`;
  }

  return (
    <main className="relative mx-auto w-full max-w-[1280px] px-5 pb-6 pt-2 lg:px-8">
      {!hasActiveQuery && (
        <>
          <HeroCarousel />

          <div className="scrollbar-none mb-6 flex gap-4 overflow-x-auto lg:justify-center lg:gap-10 lg:overflow-visible">
            {rootCategories.map((category) => {
              const Icon = categoryIcon(category);
              return (
                <Link
                  key={category.id}
                  href={`/?categoryId=${category.id}`}
                  className="flex flex-shrink-0 flex-col items-center gap-1.5"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 shadow-soft transition-transform hover:scale-105 dark:bg-brand-900/30 dark:text-brand-300 lg:h-16 lg:w-16">
                    <Icon size={22} strokeWidth={1.75} />
                  </span>
                  <span className="max-w-[64px] truncate text-xs font-semibold text-muted">
                    {shortCategoryLabel(category.name)}
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <CatalogFilters resultsCount={catalog?.total} />

      {!catalog || catalog.items.length === 0 ? (
        <div className="py-6">
          <EmptyState
            icon={SearchX}
            title="Aucun résultat"
            description="Aucun article ne correspond à votre recherche pour le moment."
          />
        </div>
      ) : (
        <>
          {!hasActiveQuery && (
            <h2 className="mb-3 font-heading text-lg font-bold text-ink">Nouveautés</h2>
          )}
          <ProductGrid articles={catalog.items} />

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3 text-sm">
              {page > 1 && (
                <Link
                  href={pageHref(page - 1)}
                  className="flex h-10 items-center rounded-full bg-surface-soft px-4 font-semibold text-ink"
                >
                  ← Précédent
                </Link>
              )}
              <span className="font-semibold text-muted">
                {page} / {totalPages}
              </span>
              {page < totalPages && (
                <Link
                  href={pageHref(page + 1)}
                  className="flex h-10 items-center rounded-full bg-surface-soft px-4 font-semibold text-ink"
                >
                  Suivant →
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
