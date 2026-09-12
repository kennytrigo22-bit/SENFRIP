import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateBrandDto } from "./dto/create-brand.dto";
import { UpdateBrandDto } from "./dto/update-brand.dto";
import { slugify } from "../../common/utils/slugify";

@Injectable()
export class BrandsService {
  constructor(private readonly prisma: PrismaService) {}

  listActive() {
    return this.prisma.brand.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  }

  listAll() {
    return this.prisma.brand.findMany({ orderBy: { sortOrder: "asc" } });
  }

  async findOne(id: string) {
    const brand = await this.prisma.brand.findUnique({ where: { id } });
    if (!brand) throw new NotFoundException("Marque introuvable.");
    return brand;
  }

  async create(dto: CreateBrandDto) {
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    await this.assertSlugAvailable(slug);
    return this.prisma.brand.create({ data: { ...dto, slug } });
  }

  async update(id: string, dto: UpdateBrandDto) {
    await this.findOne(id);
    let slug: string | undefined;
    if (dto.slug || dto.name) {
      slug = slugify(dto.slug ?? dto.name!);
      await this.assertSlugAvailable(slug, id);
    }
    return this.prisma.brand.update({ where: { id }, data: { ...dto, ...(slug ? { slug } : {}) } });
  }

  async remove(id: string) {
    await this.findOne(id);
    const articleCount = await this.prisma.article.count({ where: { brandId: id } });
    if (articleCount > 0) {
      throw new ConflictException(
        "Impossible de supprimer une marque utilisée par des articles. Désactivez-la plutôt.",
      );
    }
    await this.prisma.brand.delete({ where: { id } });
    return { success: true };
  }

  private async assertSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.brand.findUnique({ where: { slug } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`Le slug "${slug}" est déjà utilisé.`);
    }
  }
}
