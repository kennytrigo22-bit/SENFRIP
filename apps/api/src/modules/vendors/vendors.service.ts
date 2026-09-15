import { Injectable, NotFoundException } from "@nestjs/common";
import { ArticleStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { ArticlesService } from "../articles/articles.service";
import { FollowsService } from "../follows/follows.service";
import { BlocksService } from "../blocks/blocks.service";
import { QueryArticlesDto } from "../articles/dto/query-articles.dto";

@Injectable()
export class VendorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly articlesService: ArticlesService,
    private readonly followsService: FollowsService,
    private readonly blocksService: BlocksService,
  ) {}

  async getProfile(sellerId: string, viewerId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: sellerId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        city: true,
        avatarUrl: true,
        createdAt: true,
        vendorProfile: { select: { ratingAverage: true, ratingCount: true } },
      },
    });
    if (!user || !user.vendorProfile) {
      throw new NotFoundException("Boutique introuvable.");
    }

    const profile = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      city: user.city,
      avatarUrl: user.avatarUrl,
      memberSince: user.createdAt,
      ratingAverage: user.vendorProfile.ratingAverage,
      ratingCount: user.vendorProfile.ratingCount,
      isFollowing: false,
      blockedByMe: false,
      blockedByThem: false,
    };

    // Un visiteur non connecté, ou le vendeur consultant sa propre boutique,
    // n'a pas besoin de ces indicateurs relationnels (§ Phase 8).
    if (viewerId && viewerId !== sellerId) {
      const [{ following }, blockStatus] = await Promise.all([
        this.followsService.isFollowing(viewerId, sellerId),
        this.blocksService.status(viewerId, sellerId),
      ]);
      profile.isFollowing = following;
      profile.blockedByMe = blockStatus.blockedByMe;
      profile.blockedByThem = blockStatus.blockedByThem;
    }

    return profile;
  }

  getArticles(sellerId: string, query: QueryArticlesDto, viewerId?: string) {
    return this.articlesService.findCatalog({ ...query, sellerId }, viewerId);
  }

  // Annuaire public des boutiques, pour la page « Catalogue ».
  //
  // Seuls les vendeurs ayant au moins un article EN_LIGNE y figurent : une
  // boutique vide n'est qu'une impasse pour l'acheteur. Le décompte sert aussi
  // au tri (les boutiques les plus fournies d'abord), et il est obtenu par un
  // groupBy plutôt qu'un count par vendeur — sinon la page ferait une requête
  // par boutique.
  //
  // Le masquage mutuel des blocages s'applique ici comme au catalogue : un
  // vendeur bloqué ne doit pas réapparaître par la porte de l'annuaire.
  async list(viewerId?: string) {
    const hiddenIds = viewerId ? await this.blocksService.listMutuallyBlockedUserIds(viewerId) : [];

    const grouped = await this.prisma.article.groupBy({
      by: ["sellerId"],
      where: {
        status: ArticleStatus.EN_LIGNE,
        ...(hiddenIds.length > 0 ? { sellerId: { notIn: hiddenIds } } : {}),
      },
      _count: { _all: true },
    });
    if (grouped.length === 0) return [];

    const countBySeller = new Map(grouped.map((g) => [g.sellerId, g._count._all]));
    const sellers = await this.prisma.user.findMany({
      where: { id: { in: [...countBySeller.keys()] }, vendorProfile: { isNot: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        city: true,
        avatarUrl: true,
        vendorProfile: { select: { ratingAverage: true, ratingCount: true } },
      },
    });

    return sellers
      .map((seller) => ({
        id: seller.id,
        firstName: seller.firstName,
        lastName: seller.lastName,
        city: seller.city,
        avatarUrl: seller.avatarUrl,
        ratingAverage: seller.vendorProfile?.ratingAverage ?? null,
        ratingCount: seller.vendorProfile?.ratingCount ?? 0,
        articlesCount: countBySeller.get(seller.id) ?? 0,
      }))
      .sort((a, b) => b.articlesCount - a.articlesCount);
  }
}
