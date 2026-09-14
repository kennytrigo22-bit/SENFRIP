import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import * as argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { ListUsersQueryDto, UserRoleFilter } from "./dto/list-users-query.dto";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto";
import { BroadcastNotificationDto, BroadcastTarget } from "./dto/broadcast-notification.dto";

const PAGE_SIZE = 20;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const where: Prisma.UserWhereInput = {};

    if (query.q) {
      where.OR = [
        { firstName: { contains: query.q, mode: "insensitive" } },
        { lastName: { contains: query.q, mode: "insensitive" } },
        { phone: { contains: query.q, mode: "insensitive" } },
        { email: { contains: query.q, mode: "insensitive" } },
      ];
    }
    if (query.status) where.accountStatus = query.status;
    if (query.role === UserRoleFilter.ADMIN) where.isAdmin = true;
    if (query.role === UserRoleFilter.VENDOR) where.vendorProfile = { isNot: null };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          isAdmin: true,
          accountStatus: true,
          avatarUrl: true,
          createdAt: true,
          vendorProfile: { select: { ratingAverage: true, ratingCount: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, pageSize: PAGE_SIZE, totalPages: Math.ceil(total / PAGE_SIZE) };
  }

  async getDetail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        vendorProfile: {
          include: {
            sanctions: { orderBy: { createdAt: "desc" } },
            incidents: { orderBy: { createdAt: "desc" } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException("Utilisateur introuvable.");
    const { passwordHash: _passwordHash, ...publicUser } = user;

    const [articlesCount, articlesSold, ordersAsBuyer, subOrdersAsSeller, reviewsReceived] = await Promise.all([
      this.prisma.article.count({ where: { sellerId: id } }),
      this.prisma.article.count({ where: { sellerId: id, status: "VENDU" } }),
      this.prisma.order.findMany({
        where: { buyerId: id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, status: true, receptionMode: true, totalAmount: true, createdAt: true },
      }),
      this.prisma.subOrder.findMany({
        where: { sellerId: id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          status: true,
          createdAt: true,
          order: { select: { receptionMode: true } },
          items: { select: { price: true, sellerNetAmount: true, article: { select: { title: true } } } },
        },
      }),
      this.prisma.review.findMany({
        where: { sellerId: id },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { buyer: { select: { firstName: true, lastName: true } } },
      }),
    ]);

    return {
      ...publicUser,
      articlesCount,
      articlesSold,
      ordersAsBuyer,
      subOrdersAsSeller,
      reviewsReceived,
    };
  }

  async create(dto: CreateUserDto) {
    if (!dto.phone && !dto.email) {
      throw new BadRequestException("Renseignez au moins un numéro de téléphone ou un email.");
    }
    if (dto.phone && (await this.prisma.user.findUnique({ where: { phone: dto.phone } }))) {
      throw new ConflictException("Ce numéro de téléphone est déjà utilisé.");
    }
    if (dto.email && (await this.prisma.user.findUnique({ where: { email: dto.email } }))) {
      throw new ConflictException("Cet email est déjà utilisé.");
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        isAdmin: dto.isAdmin ?? !!dto.adminRole,
        adminRole: dto.adminRole,
        phoneVerifiedAt: dto.phone ? new Date() : null,
        emailVerifiedAt: dto.email ? new Date() : null,
      },
    });
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async update(id: string, dto: UpdateUserDto) {
    await this.assertExists(id);
    const user = await this.prisma.user.update({ where: { id }, data: dto });
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async updateStatus(id: string, actorId: string, dto: UpdateUserStatusDto) {
    const user = await this.assertExists(id);
    const updated = await this.prisma.user.update({
      where: { id },
      data: { accountStatus: dto.status },
    });

    const statusLabel =
      dto.status === "BANNED" ? "banni" : dto.status === "SUSPENDED" ? "suspendu" : "réactivé";
    await this.notifications.enqueue(id, {
      template: "account_status_changed",
      subject: "Statut de votre compte KatiKati",
      text: dto.reason
        ? `Votre compte a été ${statusLabel}. Motif : ${dto.reason}`
        : `Votre compte a été ${statusLabel}.`,
    });

    const { passwordHash: _passwordHash, ...publicUser } = updated;
    return publicUser;
  }

  async remove(id: string) {
    await this.assertExists(id);
    const [orderCount, subOrderCount, transactionCount] = await Promise.all([
      this.prisma.order.count({ where: { buyerId: id } }),
      this.prisma.subOrder.count({ where: { sellerId: id } }),
      this.prisma.transaction.count({ where: { userId: id } }),
    ]);
    if (orderCount > 0 || subOrderCount > 0 || transactionCount > 0) {
      throw new BadRequestException(
        "Ce compte a un historique de commandes ou de transactions et ne peut pas être supprimé — bannissez-le plutôt.",
      );
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true };
  }

  async broadcastNotification(dto: BroadcastNotificationDto) {
    let userIds: string[];

    if (dto.target === BroadcastTarget.USER) {
      if (!dto.userId) throw new BadRequestException("userId requis pour une notification individuelle.");
      userIds = [dto.userId];
    } else {
      const where: Prisma.UserWhereInput =
        dto.target === BroadcastTarget.VENDORS
          ? { vendorProfile: { isNot: null } }
          : dto.target === BroadcastTarget.BUYERS
            ? { vendorProfile: null }
            : {};
      const users = await this.prisma.user.findMany({ where, select: { id: true } });
      userIds = users.map((u) => u.id);
    }

    // Diffusion potentiellement massive (tous les acheteurs ou tous les
    // vendeurs) : elle part en file, sinon l'admin attendrait l'envoi de
    // chaque SMS un par un dans sa propre requête HTTP.
    await this.notifications.enqueueMany(
      userIds.map((userId) => ({
        userId,
        payload: {
          template: "admin_broadcast",
          subject: dto.subject,
          text: dto.text,
        },
      })),
    );

    return { sent: userIds.length };
  }

  private async assertExists(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("Utilisateur introuvable.");
    return user;
  }
}
