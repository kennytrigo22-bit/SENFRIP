import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomInt } from "crypto";
import { TicketStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "../../notifications/notifications.service";
import { StorageService } from "../../storage/storage.service";
import { CreateTicketDto } from "./dto/create-ticket.dto";
import { CreateTicketMessageDto } from "./dto/create-ticket-message.dto";
import { UpdateTicketStatusDto } from "./dto/update-ticket-status.dto";

const TICKET_NUMBER_DIGITS = 6;

function generateTicketNumber(): string {
  return `TCK-${randomInt(0, 10 ** TICKET_NUMBER_DIGITS).toString().padStart(TICKET_NUMBER_DIGITS, "0")}`;
}

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
  ) {}

  // Photos et notes vocales de ticket peuvent contenir des informations
  // personnelles (pièces jointes décrivant un problème de commande, voix de
  // l'utilisateur) — jamais servies via l'URL publique stockée en base.
  private async withAccessibleUrls<
    T extends { photoUrls: string[]; voiceNoteUrl: string | null },
  >(message: T): Promise<T> {
    const [photoUrls, voiceNoteUrl] = await Promise.all([
      Promise.all(message.photoUrls.map((url) => this.storage.toAccessibleUrl(url))),
      message.voiceNoteUrl ? this.storage.toAccessibleUrl(message.voiceNoteUrl) : Promise.resolve(null),
    ]);
    return { ...message, photoUrls, voiceNoteUrl };
  }

  async create(userId: string, dto: CreateTicketDto) {
    if (!dto.text?.trim() && !dto.voiceNoteUrl) {
      throw new BadRequestException("Décrivez votre problème par écrit ou par note vocale.");
    }

    let ticketNumber = generateTicketNumber();
    // Collision extrêmement improbable (1M de combinaisons) mais on
    // régénère si besoin plutôt que de risquer une erreur de contrainte unique.
    while (await this.prisma.supportTicket.findUnique({ where: { ticketNumber } })) {
      ticketNumber = generateTicketNumber();
    }

    const ticket = await this.prisma.supportTicket.create({
      data: {
        ticketNumber,
        userId,
        category: dto.category,
        subject: dto.subject,
        messages: {
          create: {
            authorId: userId,
            isAdminReply: false,
            text: dto.text,
            photoUrls: dto.photoUrls ?? [],
            voiceNoteUrl: dto.voiceNoteUrl,
          },
        },
      },
      include: { messages: true },
    });

    const admins = await this.prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } });
    await Promise.all(
      admins.map((admin) =>
        this.notifications.notifyUser(admin.id, {
          template: "ticket_created",
          subject: `Nouveau ticket support ${ticket.ticketNumber}`,
          text: `Nouveau ticket ${ticket.ticketNumber} : "${ticket.subject}".`,
        }),
      ),
    );

    return { ...ticket, messages: await Promise.all(ticket.messages.map((m) => this.withAccessibleUrls(m))) };
  }

  async listMine(userId: string) {
    const tickets = await this.prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      include: { messages: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { messages: true } } },
    });
    return this.withAccessibleUrlsInPreviews(tickets);
  }

  async listAllAdmin(status?: TicketStatus) {
    const tickets = await this.prisma.supportTicket.findMany({
      where: status ? { status } : undefined,
      orderBy: { updatedAt: "desc" },
      include: {
        user: { select: { firstName: true, lastName: true, phone: true, email: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
        _count: { select: { messages: true } },
      },
    });
    return this.withAccessibleUrlsInPreviews(tickets);
  }

  private withAccessibleUrlsInPreviews<T extends { messages: { photoUrls: string[]; voiceNoteUrl: string | null }[] }>(
    tickets: T[],
  ): Promise<T[]> {
    return Promise.all(
      tickets.map(async (ticket) => ({
        ...ticket,
        messages: await Promise.all(ticket.messages.map((m) => this.withAccessibleUrls(m))),
      })),
    );
  }

  async getDetail(userId: string, id: string, isAdmin: boolean) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: {
        user: { select: { firstName: true, lastName: true, phone: true, email: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { firstName: true, lastName: true } } },
        },
      },
    });
    if (!ticket) throw new NotFoundException("Ticket introuvable.");
    if (!isAdmin && ticket.userId !== userId) {
      throw new ForbiddenException("Ce ticket ne vous appartient pas.");
    }
    const messages = await Promise.all(ticket.messages.map((m) => this.withAccessibleUrls(m)));
    return { ...ticket, messages };
  }

  async addMessage(userId: string, ticketId: string, isAdmin: boolean, dto: CreateTicketMessageDto) {
    if (!dto.text && !dto.photoUrls?.length && !dto.voiceNoteUrl) {
      throw new BadRequestException("Message vide — ajoutez du texte, une photo ou une note vocale.");
    }
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException("Ticket introuvable.");
    if (!isAdmin && ticket.userId !== userId) {
      throw new ForbiddenException("Ce ticket ne vous appartient pas.");
    }

    const message = await this.prisma.ticketMessage.create({
      data: {
        ticketId,
        authorId: userId,
        isAdminReply: isAdmin,
        text: dto.text,
        photoUrls: dto.photoUrls ?? [],
        voiceNoteUrl: dto.voiceNoteUrl,
      },
    });

    const nextStatus = isAdmin
      ? ticket.status === TicketStatus.OUVERT
        ? TicketStatus.EN_COURS
        : ticket.status
      : ticket.status === TicketStatus.RESOLU || ticket.status === TicketStatus.FERME
        ? TicketStatus.OUVERT
        : ticket.status;
    await this.prisma.supportTicket.update({ where: { id: ticketId }, data: { status: nextStatus } });

    if (isAdmin) {
      await this.notifications.notifyUser(ticket.userId, {
        template: "ticket_reply",
        subject: `Réponse à votre ticket ${ticket.ticketNumber}`,
        text: `KatiKati a répondu à votre ticket ${ticket.ticketNumber}.`,
      });
    } else {
      const admins = await this.prisma.user.findMany({ where: { isAdmin: true }, select: { id: true } });
      await Promise.all(
        admins.map((admin) =>
          this.notifications.notifyUser(admin.id, {
            template: "ticket_reply",
            subject: `Nouvelle réponse sur le ticket ${ticket.ticketNumber}`,
            text: `Nouvelle réponse de l'utilisateur sur le ticket ${ticket.ticketNumber}.`,
          }),
        ),
      );
    }

    return this.withAccessibleUrls(message);
  }

  async updateStatus(id: string, dto: UpdateTicketStatusDto) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException("Ticket introuvable.");
    const updated = await this.prisma.supportTicket.update({ where: { id }, data: { status: dto.status } });

    await this.notifications.notifyUser(ticket.userId, {
      template: "ticket_status_changed",
      subject: `Ticket ${ticket.ticketNumber} — statut mis à jour`,
      text: `Votre ticket ${ticket.ticketNumber} est maintenant : ${dto.status}.`,
    });

    return updated;
  }
}
