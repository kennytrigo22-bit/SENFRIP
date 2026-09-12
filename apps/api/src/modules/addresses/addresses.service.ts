import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateAddressDto } from "./dto/create-address.dto";
import { UpdateAddressDto } from "./dto/update-address.dto";

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  listMine(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      include: { deliveryZone: true },
    });
  }

  async create(userId: string, dto: CreateAddressDto) {
    if (dto.deliveryZoneId) await this.assertZoneActive(dto.deliveryZoneId);
    if (dto.isDefault) await this.prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return this.prisma.address.create({ data: { ...dto, userId } });
  }

  async update(userId: string, id: string, dto: UpdateAddressDto) {
    await this.getOwned(userId, id);
    if (dto.deliveryZoneId) await this.assertZoneActive(dto.deliveryZoneId);
    if (dto.isDefault) await this.prisma.address.updateMany({ where: { userId }, data: { isDefault: false } });
    return this.prisma.address.update({ where: { id }, data: dto });
  }

  async remove(userId: string, id: string) {
    await this.getOwned(userId, id);
    await this.prisma.address.delete({ where: { id } });
    return { success: true };
  }

  private async getOwned(userId: string, id: string) {
    const address = await this.prisma.address.findUnique({ where: { id } });
    if (!address) throw new NotFoundException("Adresse introuvable.");
    if (address.userId !== userId) throw new ForbiddenException("Cette adresse ne vous appartient pas.");
    return address;
  }

  private async assertZoneActive(deliveryZoneId: string) {
    const zone = await this.prisma.deliveryZone.findUnique({ where: { id: deliveryZoneId } });
    if (!zone || !zone.isActive) throw new BadRequestException("Zone de livraison invalide.");
  }
}
