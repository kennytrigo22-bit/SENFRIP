import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ArticleStatus, CguCgvType, Prisma } from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { AgreementsService } from "../agreements/agreements.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { GradesService } from "../grades/grades.service";
import { BrandsService } from "../brands/brands.service";
import { SizeOptionsService } from "../size-options/size-options.service";
import { BlocksService } from "../blocks/blocks.service";
import { SavedSearchesService } from "../saved-searches/saved-searches.service";
import { StorageService } from "../../storage/storage.service";
import { buildArticleWhereClause } from "../../common/utils/article-where";
import { CreateArticleDto } from "./dto/create-article.dto";
import { UpdateArticleDto } from "./dto/update-article.dto";
import { ArticleSort, QueryArticlesDto } from "./dto/query-articles.dto";
import { AdminQueryArticlesDto } from "./dto/admin-query-articles.dto";

const PUBLICLY_VIEWABLE_STATUSES: ArticleStatus[] = [
  ArticleStatus.EN_LIGNE,
  ArticleStatus.RESERVE,
  ArticleStatus.VENDU,
];

const SELLER_CARD = {
  select: {
    id: true,
    firstName: true,
    lastName: true,
    city: true,
    vendorProfile: { select: { ratingAverage: true, ratingCount: true } },
  },
};

@Injectable()
export class ArticlesService {
  private readonly logger = new Logger(ArticlesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly agreementsService: AgreementsService,
    private readonly notifications: NotificationsService,
    private readonly gradesService: GradesService,
    private readonly brandsService: BrandsService,
    private readonly sizeOptionsService: SizeOptionsService,
    private readonly blocksService: BlocksService,
    private readonly savedSearchesService: SavedSearchesService,
    private readonly storage: StorageService,
  ) {}

  private rewritePhotoUrls<T extends { photos: { url: string }[] }>(item: T): T {
    item.photos.forEach((p) => { p.url = this.storage.rewriteUrl(p.url); });
    return item;
  }

  private rewritePhotoUrlsMany<T extends { photos: { url: string }[] }>(items: T[]): T[] {
    items.forEach((item) => this.rewritePhotoUrls(item));
    return items;
  }

  // Le grade doit être universel (categoryId null) ou scopé à cette
  // catégorie / l'un de ses ancêtres — sinon un vêtement pourrait se voir
  // attribuer un état pensé pour du mobilier (ou l'inverse).
  private async assertGradeApplicable(gradeId: string, categoryId: string) {
    const applicable = await this.gradesService.findApplicable(categoryId);
    if (!applicable.some((g) => g.id === gradeId)) {
      throw new BadRequestException("Ce grade d'état ne s'applique pas à cette catégorie.");
    }
  }

  // Catalogue structuré (marque/taille) — approche additive : quand un
  // brandId/sizeOptionId est fourni, on valide sa disponibilité puis on
  // dénormalise son libellé dans les champs texte brand/size existants
  // (recherche/filtrage/affichage restent inchangés). Sans sélection
  // structurée, le texte libre transmis directement est conservé tel quel.
  private async resolveBrandAndSize(
    categoryId: string,
    brandId: string | undefined,
    sizeOptionId: string | undefined,
    fallbackBrand: string | undefined,
    fallbackSize: string | undefined,
  ) {
    let brand = fallbackBrand;
    let size = fallbackSize;
    if (brandId) {
      const found = await this.prisma.brand.findUnique({ where: { id: brandId } });
      if (!found || !found.isActive) throw new BadRequestException("Marque invalide.");
      brand = found.name;
    }
    if (sizeOptionId) {
      const applicable = await this.sizeOptionsService.findApplicable(categoryId);
      const found = applicable.find((s) => s.id === sizeOptionId);
      if (!found) throw new BadRequestException("Cette taille ne s'applique pas à cette catégorie.");
      size = found.value;
    }
    return { brand, size };
  }

  getPricing(price: number) {
    const commissionRatePercent = this.systemParameters.getDecimal(
      SystemParameterKey.COMMISSION_RATE_PERCENT,
    );
    const vendorSharePercent = this.systemParameters.getDecimal(
      SystemParameterKey.VENDOR_SHARE_PERCENT,
    );
    const commissionAmount = Math.round((price * commissionRatePercent) / 100);
    const sellerNetAmount = price - commissionAmount;
    return { price, commissionRatePercent, vendorSharePercent, commissionAmount, sellerNetAmount };
  }

  async create(sellerId: string, dto: CreateArticleDto, ipAddress?: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId: sellerId },
    });
    if (!vendorProfile) {
      throw new BadRequestException(
        "Complétez votre profil vendeur (point relais, moyen de reversement) avant de publier un article.",
      );
    }
    if (vendorProfile.bannedAt) {
      throw new ForbiddenException("Votre compte vendeur a été banni définitivement.");
    }
    if (vendorProfile.suspendedUntil && vendorProfile.suspendedUntil > new Date()) {
      throw new ForbiddenException(
        `Votre compte vendeur est suspendu jusqu'au ${vendorProfile.suspendedUntil.toLocaleDateString("fr-FR")} (§7.7 — sanction suite à un incident). Vous ne pouvez pas publier pendant cette période.`,
      );
    }

    const hasAcceptedCgv = await this.agreementsService.hasAccepted(
      sellerId,
      CguCgvType.CGV_VENDEUR,
    );
    if (!hasAcceptedCgv) {
      if (!dto.acceptCgv) {
        throw new ForbiddenException(
          "Vous devez accepter les Conditions Générales de Vente vendeur avant de publier votre premier article.",
        );
      }
      await this.agreementsService.accept(sellerId, CguCgvType.CGV_VENDEUR, ipAddress);
    }

    const category = await this.prisma.category.findUnique({ where: { id: dto.categoryId } });
    if (!category || !category.isActive) throw new BadRequestException("Catégorie invalide.");

    const { brand, size } = await this.resolveBrandAndSize(
      dto.categoryId,
      dto.brandId,
      dto.sizeOptionId,
      dto.brand,
      dto.size,
    );
    if (category.requiresSize && !size) {
      throw new BadRequestException("La taille est obligatoire pour cette catégorie.");
    }
    if (category.requiresBrand && !brand) {
      throw new BadRequestException("La marque est obligatoire pour cette catégorie.");
    }

    const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
    if (!grade || !grade.isActive) throw new BadRequestException("Grade d'état invalide.");
    await this.assertGradeApplicable(dto.gradeId, dto.categoryId);

    const status = this.initialStatus();

    const article = await this.prisma.article.create({
      data: {
        sellerId,
        categoryId: dto.categoryId,
        gradeId: dto.gradeId,
        brandId: dto.brandId,
        sizeOptionId: dto.sizeOptionId,
        title: dto.title,
        description: dto.description,
        brand,
        size,
        price: dto.price,
        status,
        quantityAvailable: dto.quantity ?? 1,
        // Initialisé dès la création (jamais null pour un article déjà
        // publié) — le cron de relance gratuite (Phase 11) compare cette
        // date à l'intervalle configuré pour décider qui remonter.
        lastBumpedAt: new Date(),
        photos: { create: dto.photoUrls.map((url, index) => ({ url, sortOrder: index })) },
      },
      include: { photos: true, category: true, grade: true },
    });

    this.dispatchListingNotifications(article, sellerId, status);

    return { ...article, pricing: this.getPricing(article.price) };
  }

  async findCatalog(query: QueryArticlesDto, viewerId?: string) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    // Boutique d'un vendeur précis (page publique, Phase 8) : si le
    // visiteur et ce vendeur se sont mutuellement bloqués, la boutique est
    // vide pour lui quel que soit le filtre — pas la peine d'exécuter la
    // requête catalogue.
    if (viewerId && query.sellerId) {
      const blocked = await this.blocksService.isBlockedEitherWay(viewerId, query.sellerId);
      if (blocked) return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }

    const where: Prisma.ArticleWhereInput = {
      status: ArticleStatus.EN_LIGNE,
      ...(await buildArticleWhereClause(this.prisma, query)),
    };
    if (query.sellerId) {
      where.sellerId = query.sellerId;
    } else if (viewerId) {
      // Masquage mutuel dans le catalogue général : un visiteur connecté ne
      // voit ni les annonces des vendeurs qu'il a bloqués, ni celles des
      // vendeurs qui l'ont bloqué.
      const blockedUserIds = await this.blocksService.listMutuallyBlockedUserIds(viewerId);
      if (blockedUserIds.length > 0) {
        where.sellerId = { notIn: blockedUserIds };
      }
    }

    // Un article boosté (Phase 10) passe en premier uniquement sur le tri
    // par défaut — un tri explicite prix croissant/décroissant l'ignore
    // totalement (§ décision déjà validée).
    const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
      query.sort === ArticleSort.PRICE_ASC
        ? [{ price: "asc" }]
        : query.sort === ArticleSort.PRICE_DESC
          ? [{ price: "desc" }]
          : [
              { boostedUntil: { sort: "desc", nulls: "last" } },
              { lastBumpedAt: { sort: "desc", nulls: "last" } },
              { createdAt: "desc" },
            ];

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          grade: true,
          category: true,
          seller: SELLER_CARD,
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    this.rewritePhotoUrlsMany(items);
    return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findOne(id: string) {
    const article = await this.prisma.article.findUnique({
      where: { id },
      include: {
        photos: { orderBy: { sortOrder: "asc" } },
        category: true,
        grade: true,
        seller: SELLER_CARD,
      },
    });
    if (!article || !PUBLICLY_VIEWABLE_STATUSES.includes(article.status)) {
      throw new NotFoundException("Article introuvable.");
    }
    this.prisma.article
      .update({ where: { id }, data: { viewCount: { increment: 1 } } })
      .catch(() => undefined);
    return this.rewritePhotoUrls(article);
  }

  async findMine(sellerId: string) {
    const items = await this.prisma.article.findMany({
      where: { sellerId },
      orderBy: { createdAt: "desc" },
      include: { photos: { orderBy: { sortOrder: "asc" }, take: 1 }, category: true, grade: true },
    });
    return this.rewritePhotoUrlsMany(items);
  }

  async update(sellerId: string, id: string, dto: UpdateArticleDto) {
    const article = await this.getOwned(sellerId, id);
    this.assertEditable(article);

    let resolvedBrand: string | null | undefined;
    let resolvedSize: string | null | undefined;
    if (dto.categoryId || dto.size !== undefined || dto.brand !== undefined || dto.brandId || dto.sizeOptionId) {
      const categoryId = dto.categoryId ?? article.categoryId;
      const category = await this.prisma.category.findUnique({ where: { id: categoryId } });
      if (!category || !category.isActive) throw new BadRequestException("Catégorie invalide.");
      const { brand, size } = await this.resolveBrandAndSize(
        categoryId,
        dto.brandId,
        dto.sizeOptionId,
        dto.brand !== undefined ? dto.brand : (article.brand ?? undefined),
        dto.size !== undefined ? dto.size : (article.size ?? undefined),
      );
      resolvedBrand = brand;
      resolvedSize = size;
      if (category.requiresSize && !size) {
        throw new BadRequestException("La taille est obligatoire pour cette catégorie.");
      }
      if (category.requiresBrand && !brand) {
        throw new BadRequestException("La marque est obligatoire pour cette catégorie.");
      }
    }
    if (dto.gradeId) {
      const grade = await this.prisma.grade.findUnique({ where: { id: dto.gradeId } });
      if (!grade || !grade.isActive) throw new BadRequestException("Grade d'état invalide.");
    }
    if (dto.gradeId || dto.categoryId) {
      await this.assertGradeApplicable(dto.gradeId ?? article.gradeId, dto.categoryId ?? article.categoryId);
    }

    const { photoUrls, quantity, ...rest } = dto;
    const nextStatus = this.initialStatus();

    return this.prisma.article.update({
      where: { id },
      data: {
        ...rest,
        ...(resolvedBrand !== undefined ? { brand: resolvedBrand } : {}),
        ...(resolvedSize !== undefined ? { size: resolvedSize } : {}),
        status: nextStatus,
        moderatedAt: null,
        moderatedById: null,
        moderationReason: null,
        ...(quantity !== undefined ? { quantityAvailable: quantity } : {}),
        ...(photoUrls
          ? { photos: { deleteMany: {}, create: photoUrls.map((url, index) => ({ url, sortOrder: index })) } }
          : {}),
      },
      include: { photos: true, category: true, grade: true },
    });
  }

  async withdraw(sellerId: string, id: string) {
    const article = await this.getOwned(sellerId, id);
    this.assertEditable(article);
    return this.prisma.article.update({ where: { id }, data: { status: ArticleStatus.RETIRE } });
  }

  listModerationQueue() {
    return this.prisma.article.findMany({
      where: { status: ArticleStatus.EN_ATTENTE_MODERATION },
      orderBy: { createdAt: "asc" },
      include: {
        photos: { orderBy: { sortOrder: "asc" } },
        category: true,
        grade: true,
        seller: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
      },
    });
  }

  async approve(adminId: string, id: string) {
    const article = await this.assertPendingModeration(id);
    const updated = await this.prisma.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.EN_LIGNE,
        moderatedById: adminId,
        moderatedAt: new Date(),
        moderationReason: null,
      },
    });
    this.dispatchListingNotifications(updated, updated.sellerId, ArticleStatus.EN_LIGNE);
    return updated;
  }

  async reject(adminId: string, id: string, reason: string) {
    const article = await this.assertPendingModeration(id);
    return this.prisma.article.update({
      where: { id: article.id },
      data: {
        status: ArticleStatus.REFUSE,
        moderatedById: adminId,
        moderatedAt: new Date(),
        moderationReason: reason,
      },
    });
  }

  // Vue de gestion complète pour l'admin : tous les articles (tous statuts),
  // filtrables par statut/vendeur/recherche, avec le(s) nom(s) d'acheteur si
  // déjà vendu (§ demande client : "le nom de l'acheteur si déjà vendu").
  async adminList(query: AdminQueryArticlesDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 30;
    const where: Prisma.ArticleWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.sellerId) where.sellerId = query.sellerId;
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: "insensitive" } },
        { seller: { firstName: { contains: query.q, mode: "insensitive" } } },
        { seller: { lastName: { contains: query.q, mode: "insensitive" } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          photos: { orderBy: { sortOrder: "asc" }, take: 1 },
          seller: { select: { id: true, firstName: true, lastName: true, phone: true } },
          subOrderItems: {
            include: {
              subOrder: {
                include: { order: { include: { buyer: { select: { firstName: true, lastName: true } } } } },
              },
            },
          },
        },
      }),
      this.prisma.article.count({ where }),
    ]);

    const mapped = items.map((article) => {
      const { subOrderItems, ...rest } = article;
      const buyers = [
        ...new Set(
          subOrderItems.map((item) => {
            const buyer = item.subOrder.order.buyer;
            return `${buyer.firstName ?? ""} ${buyer.lastName ?? ""}`.trim() || "—";
          }),
        ),
      ];
      return { ...rest, soldUnits: subOrderItems.length, buyers };
    });

    return { items: mapped, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  // Suppression admin : suppression définitive si l'article n'a jamais fait
  // partie d'une commande, sinon retrait du catalogue (RETIRE) pour préserver
  // l'historique comptable/litiges déjà liés à ses SubOrderItem.
  async adminRemove(id: string) {
    const article = await this.prisma.article.findUnique({ where: { id } });
    if (!article) throw new NotFoundException("Article introuvable.");

    const historyCount = await this.prisma.subOrderItem.count({ where: { articleId: id } });
    if (historyCount > 0) {
      await this.prisma.article.update({ where: { id }, data: { status: ArticleStatus.RETIRE } });
      return {
        deleted: false,
        retired: true,
        message: "Cet article a un historique de vente — il a été retiré du catalogue plutôt que supprimé définitivement.",
      };
    }

    await this.prisma.article.delete({ where: { id } });
    return { deleted: true, retired: false };
  }

  // Les notifications de mise en ligne (admins, abonnés du vendeur, alertes
  // de recherche enregistrée) sont volontairement détachées de la requête
  // HTTP : elles peuvent toucher beaucoup de destinataires, et le vendeur
  // n'a aucune raison d'attendre leur envoi pour voir son article publié.
  // Les erreurs sont journalisées, jamais propagées — un SMS qui échoue ne
  // doit pas faire échouer une publication déjà enregistrée en base.
  //
  // Limite assumée en V1 : si le process meurt pendant l'envoi, les
  // notifications restantes sont perdues (elles le sont déjà aujourd'hui,
  // NotificationsService étant best-effort). Une file BullMQ — Redis est
  // déjà là — apporterait la reprise sur incident.
  private dispatchListingNotifications(
    article: { id: string; title: string; description: string; categoryId: string; gradeId: string; brand: string | null; size: string | null; price: number },
    sellerId: string,
    status: ArticleStatus,
  ) {
    void (async () => {
      await this.notifyAdminsOfSubmission(article.title, status);
      if (status === ArticleStatus.EN_LIGNE) {
        await this.notifyFollowersOfNewListing(sellerId, article.title);
        await this.savedSearchesService.notifyMatchingSavedSearches(article);
      }
    })().catch((err) =>
      this.logger.error(`Notifications de mise en ligne échouées pour ${article.id}: ${(err as Error).message}`),
    );
  }

  // Notifie tous les comptes admin qu'un vendeur vient de publier un article —
  // que la modération a priori soit activée ou non (§ demande client : l'admin
  // doit toujours être informé d'une nouvelle publication).
  private async notifyAdminsOfSubmission(title: string, status: ArticleStatus) {
    const admins = await this.prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } });
    const text =
      status === ArticleStatus.EN_ATTENTE_MODERATION
        ? `Nouvel article en attente de modération : "${title}".`
        : `Nouvel article publié (modération désactivée) : "${title}".`;
    await this.notifications.enqueueMany(
      admins.map((admin) => ({
        userId: admin.id,
        payload: {
          template: "article_submitted",
          subject: "Nouvel article publié — KatiKati",
          text,
        },
      })),
    );
  }

  // Notifie les acheteurs qui suivent ce vendeur qu'un nouvel article vient
  // d'être mis en ligne (visible/achetable).
  private async notifyFollowersOfNewListing(sellerId: string, title: string) {
    const followers = await this.prisma.vendorFollow.findMany({
      where: { sellerId },
      select: { buyerId: true },
    });
    if (followers.length === 0) return;
    const seller = await this.prisma.user.findUnique({
      where: { id: sellerId },
      select: { firstName: true, lastName: true },
    });
    const sellerName = `${seller?.firstName ?? ""} ${seller?.lastName ?? ""}`.trim() || "Un vendeur que vous suivez";
    // Envoi groupé sur la file : un seul aller-retour Redis, et chaque
    // destinataire est rejoué indépendamment si son envoi échoue.
    await this.notifications.enqueueMany(
      followers.map((f) => ({
        userId: f.buyerId,
        payload: {
          template: "vendor_new_listing",
          subject: "Nouvel article d'un vendeur suivi — KatiKati",
          text: `${sellerName} vient de publier un nouvel article : "${title}".`,
        },
      })),
    );
  }

  private initialStatus(): ArticleStatus {
    const moderationActive = this.systemParameters.getBoolean(
      SystemParameterKey.MODERATION_A_PRIORI_ACTIVE,
    );
    return moderationActive ? ArticleStatus.EN_ATTENTE_MODERATION : ArticleStatus.EN_LIGNE;
  }

  private async getOwned(sellerId: string, id: string) {
    const article = await this.prisma.article.findUnique({ where: { id } });
    if (!article) throw new NotFoundException("Article introuvable.");
    if (article.sellerId !== sellerId) {
      throw new ForbiddenException("Cet article ne vous appartient pas.");
    }
    return article;
  }

  private assertEditable(article: { status: ArticleStatus }) {
    if (article.status === ArticleStatus.VENDU || article.status === ArticleStatus.RESERVE) {
      throw new ConflictException("Un article vendu ou réservé ne peut plus être modifié.");
    }
  }

  private async assertPendingModeration(id: string) {
    const article = await this.prisma.article.findUnique({ where: { id } });
    if (!article) throw new NotFoundException("Article introuvable.");
    if (article.status !== ArticleStatus.EN_ATTENTE_MODERATION) {
      throw new ConflictException("Cet article n'est pas en attente de modération.");
    }
    return article;
  }

  // Relance gratuite des annonces anciennes (Phase 11) : remonte par lots
  // (les plus anciennes d'abord) les articles en ligne dont la dernière
  // remontée dépasse l'intervalle configuré — mécanisme volontairement
  // invisible côté acheteur, juste un `lastBumpedAt` plus récent qui
  // améliore leur position dans le tri par défaut du catalogue.
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async bumpStaleListings() {
    const intervalDays = this.systemParameters.getInt(SystemParameterKey.BUMP_INTERVAL_DAYS);
    const threshold = new Date(Date.now() - intervalDays * 24 * 60 * 60 * 1000);

    const stale = await this.prisma.article.findMany({
      where: {
        status: ArticleStatus.EN_LIGNE,
        OR: [{ lastBumpedAt: { lt: threshold } }, { lastBumpedAt: null }],
      },
      orderBy: { lastBumpedAt: { sort: "asc", nulls: "first" } },
      take: 200,
      select: { id: true },
    });
    if (stale.length === 0) return;

    await this.prisma.article.updateMany({
      where: { id: { in: stale.map((a) => a.id) } },
      data: { lastBumpedAt: new Date() },
    });
  }
}
