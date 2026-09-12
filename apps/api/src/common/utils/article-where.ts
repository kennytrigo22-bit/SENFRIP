import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

// Filtres partagés entre le catalogue public (ArticlesService.findCatalog)
// et le comparateur de recherches enregistrées (SavedSearchesService) — les
// deux doivent matcher exactement les mêmes annonces pour un même jeu de
// filtres (§ Phase 9 "Vinted du Sénégal").
export interface ArticleFilters {
  categoryId?: string | null;
  size?: string | null;
  brand?: string | null;
  gradeId?: string | null;
  q?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
}

export async function buildArticleWhereClause(
  prisma: PrismaService,
  filters: ArticleFilters,
): Promise<Prisma.ArticleWhereInput> {
  const where: Prisma.ArticleWhereInput = {};

  if (filters.categoryId) {
    // Une catégorie parente couvre aussi ses enfants directs (un seul
    // niveau, pas d'arbre récursif — même limite que le catalogue).
    const children = await prisma.category.findMany({
      where: { parentId: filters.categoryId },
      select: { id: true },
    });
    const ids = children.length > 0 ? [filters.categoryId, ...children.map((c) => c.id)] : [filters.categoryId];
    where.categoryId = { in: ids };
  }
  if (filters.size) where.size = filters.size;
  if (filters.brand) where.brand = { equals: filters.brand, mode: "insensitive" };
  if (filters.gradeId) where.gradeId = filters.gradeId;
  if (filters.minPrice != null || filters.maxPrice != null) {
    where.price = {
      ...(filters.minPrice != null ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice != null ? { lte: filters.maxPrice } : {}),
    };
  }
  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
      { brand: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  return where;
}
