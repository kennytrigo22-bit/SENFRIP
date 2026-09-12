import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { AssignPointRelaisAgentDto } from "./dto/assign-point-relais-agent.dto";

@Injectable()
export class PointRelaisAgentsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.pointRelaisAgent.findMany({
      include: {
        user: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        pointRelais: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async assign(dto: AssignPointRelaisAgentDto) {
    const [user, pointRelais] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.userId } }),
      this.prisma.pointRelais.findUnique({ where: { id: dto.pointRelaisId } }),
    ]);
    if (!user) throw new BadRequestException("Utilisateur introuvable.");
    if (!pointRelais || !pointRelais.isActive) throw new BadRequestException("Point relais invalide.");

    return this.prisma.pointRelaisAgent.upsert({
      where: { userId: dto.userId },
      update: { pointRelaisId: dto.pointRelaisId, isActive: true },
      create: { userId: dto.userId, pointRelaisId: dto.pointRelaisId },
      include: { user: true, pointRelais: true },
    });
  }

  async remove(id: string) {
    const agent = await this.prisma.pointRelaisAgent.findUnique({ where: { id } });
    if (!agent) throw new NotFoundException("Assignation introuvable.");
    await this.prisma.pointRelaisAgent.delete({ where: { id } });
    return { success: true };
  }

  getMine(userId: string) {
    return this.prisma.pointRelaisAgent.findUnique({
      where: { userId },
      include: { pointRelais: true },
    });
  }
}
