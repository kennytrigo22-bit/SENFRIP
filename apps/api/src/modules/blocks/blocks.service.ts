import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class BlocksService {
  constructor(private readonly prisma: PrismaService) {}

  listMine(userId: string) {
    return this.prisma.userBlock.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: "desc" },
      include: { blocked: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
    });
  }

  async status(userId: string, otherUserId: string) {
    const [blockedByMe, blockedByThem] = await Promise.all([
      this.prisma.userBlock.findUnique({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: otherUserId } },
      }),
      this.prisma.userBlock.findUnique({
        where: { blockerId_blockedId: { blockerId: otherUserId, blockedId: userId } },
      }),
    ]);
    return { blockedByMe: !!blockedByMe, blockedByThem: !!blockedByThem };
  }

  // Primitive réutilisée par le catalogue (masquage mutuel des annonces) et
  // le gateway de chat (Phase 3) — vérifie les deux sens en une requête.
  async isBlockedEitherWay(userIdA: string, userIdB: string): Promise<boolean> {
    if (userIdA === userIdB) return false;
    const block = await this.prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userIdA, blockedId: userIdB },
          { blockerId: userIdB, blockedId: userIdA },
        ],
      },
    });
    return !!block;
  }

  // Liste des id utilisateur impliqués dans un blocage avec `userId`, dans
  // les deux sens — utilisée par ArticlesService.findCatalog pour exclure
  // les annonces des vendeurs bloqués/bloquants d'un visiteur donné.
  async listMutuallyBlockedUserIds(userId: string): Promise<string[]> {
    const blocks = await this.prisma.userBlock.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    const ids = new Set<string>();
    for (const b of blocks) {
      ids.add(b.blockerId === userId ? b.blockedId : b.blockerId);
    }
    return Array.from(ids);
  }

  async block(userId: string, targetUserId: string) {
    if (userId === targetUserId) {
      throw new BadRequestException("Vous ne pouvez pas vous bloquer vous-même.");
    }
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target) throw new NotFoundException("Utilisateur introuvable.");

    await this.prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: targetUserId } },
      update: {},
      create: { blockerId: userId, blockedId: targetUserId },
    });
    return { success: true };
  }

  async unblock(userId: string, targetUserId: string) {
    await this.prisma.userBlock.deleteMany({ where: { blockerId: userId, blockedId: targetUserId } });
    return { success: true };
  }
}
