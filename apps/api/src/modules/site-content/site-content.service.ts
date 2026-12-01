import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SITE_IMAGES, SITE_IMAGE_KEYS, SiteImageKey, SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { CreateHeroSlideDto, UpdateHeroSlideDto } from "./dto/hero-slide.dto";

@Injectable()
export class SiteContentService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    config: ConfigService,
  ) {
    this.publicBaseUrl = config.get<string>("s3.publicBaseUrl")!;
  }

  // Tout ce dont le site a besoin pour s'afficher : chaque image (remplacée
  // ou d'origine) et les diapositives actives du carrousel, dans l'ordre.
  async getPublicContent() {
    const [overrides, slides, googleLinked] = await Promise.all([
      this.prisma.siteImage.findMany(),
      this.prisma.heroSlide.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.user.count({ where: { googleId: { not: null } } }),
    ]);
    // Même seuil que AuthService.isGoogleSignupOpen (refus côté serveur).
    const googleMax = this.systemParameters.getIntOr(SystemParameterKey.GOOGLE_SIGNUP_MAX_ACCOUNTS, 100);
    const overrideByKey = new Map(overrides.map((o) => [o.key, o.url]));
    const images = Object.fromEntries(
      SITE_IMAGE_KEYS.map((key) => [key, overrideByKey.get(key) ?? SITE_IMAGES[key].defaultUrl]),
    ) as Record<SiteImageKey, string>;
    return {
      images,
      // Options d'affichage pilotées depuis l'admin (Paramètres système).
      features: {
        phoneAuth: this.systemParameters.getBooleanOr(SystemParameterKey.PHONE_AUTH_ENABLED, false),
        googleSignup: googleLinked < googleMax,
      },
      slides: slides.map(({ id, imageUrl, title, subtitle, ctaLabel, ctaHref }) => ({
        id,
        imageUrl,
        title,
        subtitle,
        ctaLabel,
        ctaHref,
      })),
    };
  }

  async listImagesForAdmin() {
    const overrides = await this.prisma.siteImage.findMany();
    const overrideByKey = new Map(overrides.map((o) => [o.key, o.url]));
    return SITE_IMAGE_KEYS.map((key) => ({
      key,
      label: SITE_IMAGES[key].label,
      defaultUrl: SITE_IMAGES[key].defaultUrl,
      url: overrideByKey.get(key) ?? SITE_IMAGES[key].defaultUrl,
      isCustom: overrideByKey.has(key),
    }));
  }

  async setImage(key: string, url: string) {
    this.assertKnownKey(key);
    this.assertAllowedUrl(url);
    await this.prisma.siteImage.upsert({ where: { key }, create: { key, url }, update: { url } });
    return this.listImagesForAdmin();
  }

  async resetImage(key: string) {
    this.assertKnownKey(key);
    await this.prisma.siteImage.deleteMany({ where: { key } });
    return this.listImagesForAdmin();
  }

  listSlidesForAdmin() {
    return this.prisma.heroSlide.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  }

  async createSlide(dto: CreateHeroSlideDto) {
    this.assertAllowedUrl(dto.imageUrl);
    const sortOrder =
      dto.sortOrder ?? ((await this.prisma.heroSlide.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1;
    return this.prisma.heroSlide.create({ data: { ...dto, sortOrder } });
  }

  async updateSlide(id: string, dto: UpdateHeroSlideDto) {
    if (dto.imageUrl) this.assertAllowedUrl(dto.imageUrl);
    await this.getSlide(id);
    return this.prisma.heroSlide.update({ where: { id }, data: dto });
  }

  async removeSlide(id: string) {
    await this.getSlide(id);
    await this.prisma.heroSlide.delete({ where: { id } });
    return { deleted: true };
  }

  // Échange la position de deux diapositives voisines (flèches haut/bas).
  async moveSlide(id: string, direction: "up" | "down") {
    const slides = await this.listSlidesForAdmin();
    const index = slides.findIndex((s) => s.id === id);
    if (index === -1) throw new NotFoundException("Diapositive introuvable.");
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= slides.length) return slides;
    const reordered = [...slides];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    await this.prisma.$transaction(
      reordered.map((slide, i) => this.prisma.heroSlide.update({ where: { id: slide.id }, data: { sortOrder: i } })),
    );
    return this.listSlidesForAdmin();
  }

  private async getSlide(id: string) {
    const slide = await this.prisma.heroSlide.findUnique({ where: { id } });
    if (!slide) throw new NotFoundException("Diapositive introuvable.");
    return slide;
  }

  private assertKnownKey(key: string): asserts key is SiteImageKey {
    if (!(SITE_IMAGE_KEYS as string[]).includes(key)) {
      throw new NotFoundException("Image du site inconnue.");
    }
  }

  // Seules nos propres images sont acceptées : une image d'origine du site
  // (chemin /...) ou une image envoyée sur notre stockage. Empêche d'afficher
  // une image hébergée ailleurs (traçage des visiteurs, contenu remplacé).
  private assertAllowedUrl(url: string) {
    const isSitePath = /^\/(?!\/)[\w\-./]+$/.test(url);
    const isOwnStorage = url.startsWith(`${this.publicBaseUrl}/site/`);
    if (!isSitePath && !isOwnStorage) {
      throw new BadRequestException("Image invalide : utilisez le bouton d'envoi d'image.");
    }
  }
}
