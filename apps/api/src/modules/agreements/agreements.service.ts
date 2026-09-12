import { Injectable, NotFoundException } from "@nestjs/common";
import { CguCgvType } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateAgreementVersionDto } from "./dto/create-agreement-version.dto";

@Injectable()
export class AgreementsService {
  constructor(private readonly prisma: PrismaService) {}

  async listActive() {
    return this.prisma.cguCgvVersion.findMany({
      where: { isActive: true },
      select: { id: true, type: true, version: true, content: true, publishedAt: true },
    });
  }

  async getActive(type: CguCgvType) {
    const version = await this.prisma.cguCgvVersion.findFirst({
      where: { type, isActive: true },
      orderBy: { publishedAt: "desc" },
    });
    if (!version) {
      throw new NotFoundException(
        `Aucune version active des conditions (${type}) n'est configurée.`,
      );
    }
    return version;
  }

  async accept(userId: string, type: CguCgvType, ipAddress?: string) {
    const version = await this.getActive(type);
    return this.prisma.userAgreementAcceptance.create({
      data: {
        userId,
        cguCgvVersionId: version.id,
        ipAddress,
      },
      include: { cguCgvVersion: true },
    });
  }

  async hasAccepted(userId: string, type: CguCgvType): Promise<boolean> {
    const active = await this.prisma.cguCgvVersion.findFirst({
      where: { type, isActive: true },
      orderBy: { publishedAt: "desc" },
    });
    if (!active) return false;
    const acceptance = await this.prisma.userAgreementAcceptance.findFirst({
      where: { userId, cguCgvVersionId: active.id },
    });
    return !!acceptance;
  }

  // Back-office (§7.8) : gestion versionnée des CGU/CGV sans jamais écraser
  // une version déjà acceptée par des utilisateurs.
  listAllVersions() {
    return this.prisma.cguCgvVersion.findMany({
      orderBy: [{ type: "asc" }, { createdAt: "desc" }],
    });
  }

  createVersion(dto: CreateAgreementVersionDto) {
    return this.prisma.cguCgvVersion.create({
      data: { type: dto.type, version: dto.version, content: dto.content, isActive: false },
    });
  }

  async publishVersion(id: string) {
    const version = await this.prisma.cguCgvVersion.findUnique({ where: { id } });
    if (!version) {
      throw new NotFoundException("Version introuvable.");
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.cguCgvVersion.updateMany({
        where: { type: version.type, isActive: true },
        data: { isActive: false },
      });
      return tx.cguCgvVersion.update({
        where: { id },
        data: { isActive: true, publishedAt: new Date() },
      });
    });
  }
}
