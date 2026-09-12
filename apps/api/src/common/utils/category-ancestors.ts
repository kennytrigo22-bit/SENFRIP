import { PrismaService } from "../../prisma/prisma.service";

// Remonte l'arbre des catégories depuis `categoryId` jusqu'à la racine et
// retourne tous les id rencontrés (categoryId inclus) — utilisé pour
// déterminer si un Grade/SizeOption scopé sur un ancêtre s'applique à une
// sous-catégorie (ex. un grade sur "Vêtements" reste valable pour
// "Vêtements > Chemises").
export async function collectCategoryAncestorIds(
  prisma: PrismaService,
  categoryId: string,
): Promise<string[]> {
  const ids: string[] = [categoryId];
  let currentId: string | null = categoryId;
  while (currentId) {
    const category: { parentId: string | null } | null = await prisma.category.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });
    currentId = category?.parentId ?? null;
    if (currentId) ids.push(currentId);
  }
  return ids;
}
