import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  listMine(userId: string) {
    return this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        article: {
          include: {
            photos: { take: 1, orderBy: { sortOrder: "asc" } },
            grade: true,
          },
        },
      },
    });
  }

  async add(userId: string, articleId: string) {
    const article = await this.prisma.article.findUnique({ where: { id: articleId } });
    if (!article) throw new NotFoundException("Article introuvable.");

    await this.prisma.favorite.upsert({
      where: { userId_articleId: { userId, articleId } },
      update: {},
      create: { userId, articleId },
    });
    return { success: true };
  }

  async remove(userId: string, articleId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId, articleId } });
    return { success: true };
  }
}
