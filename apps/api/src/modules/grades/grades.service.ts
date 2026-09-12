import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateGradeDto } from "./dto/create-grade.dto";
import { UpdateGradeDto } from "./dto/update-grade.dto";
import { collectCategoryAncestorIds } from "../../common/utils/category-ancestors";

@Injectable()
export class GradesService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.grade.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  }

  listAll() {
    return this.prisma.grade.findMany({ orderBy: { sortOrder: "asc" } });
  }

  // Grades applicables à une catégorie : les grades universels (categoryId
  // null) + les grades scopés à cette catégorie ou à l'un de ses ancêtres
  // (un grade sur "Vêtements" reste valable pour "Vêtements > Chemises").
  async findApplicable(categoryId: string) {
    const ancestorIds = await collectCategoryAncestorIds(this.prisma, categoryId);
    return this.prisma.grade.findMany({
      where: { isActive: true, OR: [{ categoryId: null }, { categoryId: { in: ancestorIds } }] },
      orderBy: { sortOrder: "asc" },
    });
  }

  async findOne(id: string) {
    const grade = await this.prisma.grade.findUnique({ where: { id } });
    if (!grade) throw new NotFoundException("Grade introuvable.");
    return grade;
  }

  async create(dto: CreateGradeDto) {
    const existing = await this.prisma.grade.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException(`Le code "${dto.code}" est déjà utilisé.`);
    const categoryId = await this.resolveCategoryId(dto.categoryId);
    return this.prisma.grade.create({ data: { ...dto, categoryId } });
  }

  async update(id: string, dto: UpdateGradeDto) {
    await this.findOne(id);
    if (dto.code) {
      const existing = await this.prisma.grade.findUnique({ where: { code: dto.code } });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Le code "${dto.code}" est déjà utilisé.`);
      }
    }
    const data: Omit<UpdateGradeDto, "categoryId"> & { categoryId?: string | null } = { ...dto };
    if (dto.categoryId !== undefined) {
      data.categoryId = await this.resolveCategoryId(dto.categoryId);
    }
    return this.prisma.grade.update({ where: { id }, data });
  }

  // Chaîne vide côté formulaire = "toutes catégories" = null en base.
  private async resolveCategoryId(categoryId: string | undefined): Promise<string | null> {
    if (!categoryId) return null;
    const exists = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!exists) throw new NotFoundException("Catégorie introuvable.");
    return categoryId;
  }

  async remove(id: string) {
    await this.findOne(id);
    const articleCount = await this.prisma.article.count({ where: { gradeId: id } });
    if (articleCount > 0) {
      throw new ConflictException(
        "Impossible de supprimer un grade utilisé par des articles. Désactivez-le plutôt.",
      );
    }
    await this.prisma.grade.delete({ where: { id } });
    return { success: true };
  }
}
