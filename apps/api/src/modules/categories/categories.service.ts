import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";
import { slugify } from "../../common/utils/slugify";

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    });
  }

  listAll() {
    return this.prisma.category.findMany({
      orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({ where: { id } });
    if (!category) throw new NotFoundException("Catégorie introuvable.");
    return category;
  }

  async create(dto: CreateCategoryDto) {
    if (dto.parentId) await this.assertExists(dto.parentId);
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    await this.assertSlugAvailable(slug);

    return this.prisma.category.create({
      data: { ...dto, slug },
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOne(id);
    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new BadRequestException("Une catégorie ne peut pas être son propre parent.");
      }
      await this.assertExists(dto.parentId);
    }
    let slug: string | undefined;
    if (dto.slug || dto.name) {
      slug = slugify(dto.slug ?? dto.name!);
      await this.assertSlugAvailable(slug, id);
    }

    return this.prisma.category.update({
      where: { id },
      data: { ...dto, ...(slug ? { slug } : {}) },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    const [articleCount, childrenCount] = await Promise.all([
      this.prisma.article.count({ where: { categoryId: id } }),
      this.prisma.category.count({ where: { parentId: id } }),
    ]);
    if (articleCount > 0 || childrenCount > 0) {
      throw new ConflictException(
        "Impossible de supprimer une catégorie utilisée par des articles ou ayant des sous-catégories. Désactivez-la plutôt.",
      );
    }
    await this.prisma.category.delete({ where: { id } });
    return { success: true };
  }

  private async assertExists(id: string) {
    const exists = await this.prisma.category.findUnique({ where: { id } });
    if (!exists) throw new BadRequestException("Catégorie parente invalide.");
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`Le slug "${slug}" est déjà utilisé.`);
    }
  }
}
