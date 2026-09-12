import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { buildArticleWhereClause } from "../../common/utils/article-where";
import { UpsertSavedSearchDto } from "./dto/upsert-saved-search.dto";

const MAX_SAVED_SEARCHES_PER_USER = 30;

interface MatchableArticle {
  id: string;
  title: string;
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
  // (ArticlesService.create / .approve) — évalue toutes les recherches
  // actives en mémoire contre le nouvel article (V1, suffisant au volume
  // actuel — § Phase 9 "Vinted du Sénégal").
  async notifyMatchingSavedSearches(article: MatchableArticle) {
    const searches = await this.prisma.savedSearch.findMany({ where: { isActive: true } });
    if (searches.length === 0) return;

    await Promise.all(
      searches.map(async (search) => {
        const where = await buildArticleWhereClause(this.prisma, search);
        const match = await this.prisma.article.count({ where: { ...where, id: article.id } });
        if (match === 0) return;
        await this.notifications.notifyUser(search.buyerId, {
          template: "saved_search_match",
          subject: "Nouvelle annonce correspondant à votre recherche — KatiKati",
          text: `Un nouvel article correspond à votre recherche${search.label ? ` "${search.label}"` : ""} : "${article.title}".`,
        });
      }),
    );
  }
}
