import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreatePointRelaisDto } from "./dto/create-point-relais.dto";
import { UpdatePointRelaisDto } from "./dto/update-point-relais.dto";

@Injectable()
export class PointsRelaisService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.pointRelais.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    });
  }

  listAll() {
    return this.prisma.pointRelais.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const pointRelais = await this.prisma.pointRelais.findUnique({ where: { id } });
    if (!pointRelais) throw new NotFoundException("Point relais introuvable.");
    return pointRelais;
  }

  async create(dto: CreatePointRelaisDto) {
    const existing = await this.prisma.pointRelais.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException(`Le point relais "${dto.name}" existe déjà.`);
    return this.prisma.pointRelais.create({ data: dto });
  }

  async update(id: string, dto: UpdatePointRelaisDto) {
    await this.findOne(id);
    if (dto.name) {
      const existing = await this.prisma.pointRelais.findUnique({ where: { name: dto.name } });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Le point relais "${dto.name}" existe déjà.`);
      }
    }
    return this.prisma.pointRelais.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    const [subOrders, vendorPreferences] = await Promise.all([
      this.prisma.subOrder.count({ where: { depositPointRelaisId: id } }),
      this.prisma.vendorProfile.count({ where: { preferredPointRelaisId: id } }),
    ]);
    if (subOrders > 0 || vendorPreferences > 0) {
      throw new ConflictException(
        "Impossible de supprimer un point relais déjà référencé par des commandes ou des vendeurs. Désactivez-le plutôt.",
      );
    }
    await this.prisma.pointRelais.delete({ where: { id } });
    return { success: true };
  }
}
