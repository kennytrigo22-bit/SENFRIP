import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { UpsertSavedSearchDto } from "./dto/upsert-saved-search.dto";

const MAX_SAVED_SEARCHES_PER_USER = 30;

interface MatchableArticle {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  size: string | null;
  brand: string | null;
  gradeId: string;
  price: number;
}

@Injectable()
export class SavedSearchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  listMine(buyerId: string) {
    return this.prisma.savedSearch.findMany({
      where: { buyerId },
      orderBy: { createdAt: "desc" },
    });
  }

  async create(buyerId: string, dto: UpsertSavedSearchDto) {
    // Plafond par compte : `notifyMatchingSavedSearches` évalue toutes les
    // recherches actives à chaque mise en ligne d'article, de façon bloquante
    // pour le vendeur qui publie — sans limite, un seul compte pourrait
    // ralentir la publication pour tout le monde.
    const existing = await this.prisma.savedSearch.count({ where: { buyerId } });
    if (existing >= MAX_SAVED_SEARCHES_PER_USER) {
      throw new BadRequestException(
        `Vous avez atteint la limite de ${MAX_SAVED_SEARCHES_PER_USER} recherches enregistrées. Supprimez-en une pour en ajouter une nouvelle.`,
      );
    }
    return this.prisma.savedSearch.create({ data: { buyerId, ...dto } });
  }

  async update(id: string, buyerId: string, dto: UpsertSavedSearchDto) {
    const search = await this.getOwned(id, buyerId);
    return this.prisma.savedSearch.update({ where: { id: search.id }, data: dto });
  }

  async remove(id: string, buyerId: string) {
    const search = await this.getOwned(id, buyerId);
    await this.prisma.savedSearch.delete({ where: { id: search.id } });
    return { deleted: true };
  }

  private async getOwned(id: string, buyerId: string) {
    const search = await this.prisma.savedSearch.findUnique({ where: { id } });
    if (!search) throw new NotFoundException("Recherche enregistrée introuvable.");
    if (search.buyerId !== buyerId) throw new ForbiddenException("Cette recherche ne vous appartient pas.");
    return search;
  }

  // Accroché aux deux points où un article devient EN_LIGNE
  // (ArticlesService.create / .approve).
  //
  // La question est posée à l'envers de l'intuition : plutôt que « pour
  // chaque recherche enregistrée, cet article correspond-il ? » (2 requêtes
  // par recherche, soit une charge proportionnelle au nombre total de
  // recherches de la plateforme), on demande « quelles recherches
  // correspondent à cet article ? » — une seule requête, quel que soit le
  // volume.
  //
  // Seul le filtre plein texte `q` reste évalué en mémoire : il compare le
  // texte de l'article à un motif stocké EN COLONNE, ce que l'API Prisma ne
  // sait pas exprimer. Il s'applique après coup, sur l'ensemble déjà réduit
  // par les filtres structurés.
  async notifyMatchingSavedSearches(article: MatchableArticle) {
    // Une recherche sur une catégorie parente couvre aussi ses enfants
    // directs — même règle que le catalogue (buildArticleWhereClause).
    const category = await this.prisma.category.findUnique({
      where: { id: article.categoryId },
      select: { parentId: true },
    });
    const categoryIds = [article.categoryId, ...(category?.parentId ? [category.parentId] : [])];

    // `null` sur un critère = « non filtré », donc toujours compatible.
    // Attention : un article sans taille ne doit PAS satisfaire une
    // recherche qui exige une taille — d'où la comparaison stricte plutôt
    // qu'un `undefined` que Prisma ignorerait silencieusement.
    const searches = await this.prisma.savedSearch.findMany({
      where: {
        isActive: true,
        AND: [
          { OR: [{ categoryId: null }, { categoryId: { in: categoryIds } }] },
          { OR: [{ gradeId: null }, { gradeId: article.gradeId }] },
          { OR: [{ size: null }, { size: article.size }] },
          article.brand
            ? { OR: [{ brand: null }, { brand: { equals: article.brand, mode: "insensitive" } }] }
            : { brand: null },
          { OR: [{ minPrice: null }, { minPrice: { lte: article.price } }] },
          { OR: [{ maxPrice: null }, { maxPrice: { gte: article.price } }] },
        ],
      },
      select: { buyerId: true, label: true, q: true },
    });
    if (searches.length === 0) return;

    const haystack = `${article.title} ${article.description} ${article.brand ?? ""}`.toLowerCase();
    const matching = searches.filter((s) => !s.q || haystack.includes(s.q.toLowerCase()));

    // Voie durable : c'est le fan-out au plus fort volume potentiel, celui
    // qui a le plus à gagner d'une reprise sur incident par destinataire.
    await this.notifications.enqueueMany(
      matching.map((search) => ({
        userId: search.buyerId,
        payload: {
          template: "saved_search_match",
          subject: "Nouvelle annonce correspondant à votre recherche — KatiKati",
          text: `Un nouvel article correspond à votre recherche${search.label ? ` "${search.label}"` : ""} : "${article.title}".`,
        },
      })),
    );
  }
}
