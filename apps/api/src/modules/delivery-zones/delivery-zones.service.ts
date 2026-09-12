import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { CreateDeliveryZoneDto } from "./dto/create-delivery-zone.dto";
import { UpdateDeliveryZoneDto } from "./dto/update-delivery-zone.dto";

@Injectable()
export class DeliveryZonesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
  ) {}

  listActive() {
    return this.prisma.deliveryZone.findMany({ where: { isActive: true }, orderBy: { price: "asc" } });
  }

  listAll() {
    return this.prisma.deliveryZone.findMany({ orderBy: { name: "asc" } });
  }

  async findOne(id: string) {
    const zone = await this.prisma.deliveryZone.findUnique({ where: { id } });
    if (!zone) throw new NotFoundException("Zone de livraison introuvable.");
    return zone;
  }

  async create(dto: CreateDeliveryZoneDto) {
    this.assertPriceAboveFloor(dto.price);
    const existing = await this.prisma.deliveryZone.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException(`La zone "${dto.name}" existe déjà.`);
    return this.prisma.deliveryZone.create({ data: dto });
  }

  async update(id: string, dto: UpdateDeliveryZoneDto) {
    await this.findOne(id);
    if (dto.price !== undefined) this.assertPriceAboveFloor(dto.price);
    if (dto.name) {
      const existing = await this.prisma.deliveryZone.findUnique({ where: { name: dto.name } });
      if (existing && existing.id !== id) throw new ConflictException(`La zone "${dto.name}" existe déjà.`);
    }
    return this.prisma.deliveryZone.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    const ordersUsingZone = await this.prisma.order.count({ where: { deliveryZoneId: id } });
    if (ordersUsingZone > 0) {
      throw new ConflictException(
        "Impossible de supprimer une zone déjà utilisée par des commandes. Désactivez-la plutôt.",
      );
    }
    await this.prisma.deliveryZone.delete({ where: { id } });
    return { success: true };
  }

  private assertPriceAboveFloor(price: number) {
    const floor = this.systemParameters.getInt(SystemParameterKey.LIVRAISON_PRIX_PLANCHER_FCFA);
    if (price < floor) {
      throw new BadRequestException(
        `Le prix d'une zone ne peut pas être inférieur au plancher système (${floor} FCFA).`,
      );
    }
  }
}
