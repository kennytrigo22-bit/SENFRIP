import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateSizeOptionDto } from "./dto/create-size-option.dto";
import { UpdateSizeOptionDto } from "./dto/update-size-option.dto";
import { collectCategoryAncestorIds } from "../../common/utils/category-ancestors";

@Injectable()
export class SizeOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  // Tailles applicables à une catégorie : celles scopées à cette catégorie
  // ou à l'un de ses ancêtres (contrairement à Grade, il n'existe pas de
  // taille "universelle" — les tailles vêtements/chaussures/dimensions
  // meuble ne se mélangent jamais).
  async findApplicable(categoryId: string) {
    const ancestorIds = await collectCategoryAncestorIds(this.prisma, categoryId);
    return this.prisma.sizeOption.findMany({
      where: { isActive: true, categoryId: { in: ancestorIds } },
      orderBy: { sortOrder: "asc" },
    });
  }

  listAll() {
    return this.prisma.sizeOption.findMany({ orderBy: { sortOrder: "asc" }, include: { category: true } });
  }

  async findOne(id: string) {
    const sizeOption = await this.prisma.sizeOption.findUnique({ where: { id } });
    if (!sizeOption) throw new NotFoundException("Taille introuvable.");
    return sizeOption;
  }

  async create(dto: CreateSizeOptionDto) {
    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
    if (!category) throw new NotFoundException("Catégorie introuvable.");
    return this.prisma.sizeOption.create({ data: dto });
  }

  async update(id: string, dto: UpdateSizeOptionDto) {
    await this.findOne(id);
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
      if (!category) throw new NotFoundException("Catégorie introuvable.");
    }
    return this.prisma.sizeOption.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    const articleCount = await this.prisma.article.count({ where: { sizeOptionId: id } });
    if (articleCount > 0) {
      throw new ConflictException(
        "Impossible de supprimer une taille utilisée par des articles. Désactivez-la plutôt.",
      );
    }
    await this.prisma.sizeOption.delete({ where: { id } });
    return { success: true };
  }
}
