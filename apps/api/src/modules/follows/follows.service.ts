import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class FollowsService {
  constructor(private readonly prisma: PrismaService) {}

  listMine(buyerId: string) {
    return this.prisma.vendorFollow.findMany({
      where: { buyerId },
      orderBy: { createdAt: "desc" },
      include: { seller: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
    });
  }

  async isFollowing(buyerId: string, sellerId: string) {
    const follow = await this.prisma.vendorFollow.findUnique({
      where: { buyerId_sellerId: { buyerId, sellerId } },
    });
    return { following: !!follow };
  }

  async follow(buyerId: string, sellerId: string) {
    if (buyerId === sellerId) {
      throw new BadRequestException("Vous ne pouvez pas vous suivre vous-même.");
    }
    const seller = await this.prisma.user.findUnique({ where: { id: sellerId } });
    if (!seller) throw new NotFoundException("Vendeur introuvable.");

    await this.prisma.vendorFollow.upsert({
      where: { buyerId_sellerId: { buyerId, sellerId } },
      update: {},
      create: { buyerId, sellerId },
    });
    return { success: true };
  }

  async unfollow(buyerId: string, sellerId: string) {
    await this.prisma.vendorFollow.deleteMany({ where: { buyerId, sellerId } });
    return { success: true };
  }
}
