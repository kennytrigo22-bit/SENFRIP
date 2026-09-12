import { Injectable, NotFoundException } from "@nestjs/common";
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
}
