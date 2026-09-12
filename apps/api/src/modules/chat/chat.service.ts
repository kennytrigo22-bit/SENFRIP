import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "crypto";
import { MessageType } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { BlocksService } from "../blocks/blocks.service";

interface WsTicketPayload {
  sub: string;
  type: "ws_ticket";
  jti: string;
}

const WS_TICKET_TTL_SECONDS = 30;

@Injectable()
export class ChatService {
  // Suivi anti-rejeu des tickets déjà consommés (V1 mono-instance, en
  // mémoire — voir le plan pour la bascule Redis si multi-instance).
  private readonly consumedTicketIds = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly blocksService: BlocksService,
  ) {}

  // Pont entre l'auth par cookie httpOnly (côté Next.js) et Socket.IO : un
  // ticket signé, à usage unique et très court (30s), obtenu via un appel
  // REST authentifié classique (apiProxy), puis passé à la connexion socket.
  signWsTicket(userId: string): string {
    return this.jwtService.sign(
      { sub: userId, type: "ws_ticket", jti: randomUUID() },
      { secret: this.config.get<string>("jwt.accessSecret"), expiresIn: WS_TICKET_TTL_SECONDS },
    );
  }

  verifyWsTicket(ticket: string): string | null {
    this.pruneConsumedTickets();
    try {
      const payload = this.jwtService.verify<WsTicketPayload>(ticket, {
        secret: this.config.get<string>("jwt.accessSecret"),
      });
      if (payload.type !== "ws_ticket") return null;
      if (this.consumedTicketIds.has(payload.jti)) return null;
      this.consumedTicketIds.set(payload.jti, Date.now() + WS_TICKET_TTL_SECONDS * 1000);
      return payload.sub;
    } catch {
      return null;
    }
  }

  private pruneConsumedTickets() {
    const now = Date.now();
    for (const [jti, expiresAt] of this.consumedTicketIds) {
      if (expiresAt < now) this.consumedTicketIds.delete(jti);
    }
  }

  async unreadCount(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: {
        OR: [{ buyerId: userId }, { sellerId: userId }],
        lastMessageAt: { not: null },
      },
      select: { buyerId: true, lastMessageAt: true, buyerLastReadAt: true, sellerLastReadAt: true },
    });
    const count = conversations.filter((c) => {
      const lastReadAt = c.buyerId === userId ? c.buyerLastReadAt : c.sellerLastReadAt;
      return !lastReadAt || (c.lastMessageAt && lastReadAt < c.lastMessageAt);
    }).length;
    return { count };
  }

  listConversations(userId: string) {
    return this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      orderBy: { lastMessageAt: "desc" },
      include: {
        buyer: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        seller: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        article: { select: { id: true, title: true, price: true, photos: { take: 1, orderBy: { sortOrder: "asc" } } } },
      },
    });
  }

  async getConversationForUser(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) throw new NotFoundException("Conversation introuvable.");
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException("Cette conversation ne vous appartient pas.");
    }
    return conversation;
  }

  async listMessages(conversationId: string, userId: string, cursor?: string) {
    await this.getConversationForUser(conversationId, userId);
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "desc" },
      take: 30,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    });
  }

  // Retrouve un fil existant ou en crée un — le seul point d'entrée pour
  // ouvrir une conversation (fiche produit avec article, ou page boutique
  // sans article). `articleId` null n'étant pas garanti unique par Postgres
  // au sein d'une contrainte @@unique, on cherche explicitement avant de
  // créer plutôt que de s'appuyer sur upsert pour ce cas.
  async findOrCreateConversation(buyerId: string, sellerId: string, articleId: string | null) {
    if (buyerId === sellerId) {
      throw new BadRequestException("Vous ne pouvez pas vous contacter vous-même.");
    }
    const seller = await this.prisma.user.findUnique({ where: { id: sellerId } });
    if (!seller) throw new NotFoundException("Vendeur introuvable.");
    if (await this.blocksService.isBlockedEitherWay(buyerId, sellerId)) {
      throw new ForbiddenException("Impossible de contacter cet utilisateur.");
    }

    const existing = await this.prisma.conversation.findFirst({ where: { buyerId, sellerId, articleId } });
    if (existing) return existing;
    return this.prisma.conversation.create({ data: { buyerId, sellerId, articleId } });
  }

  // Le vendeur fixe (ou révise) le prix accordé à cet acheteur pour cet
  // article — jamais une hausse par rapport au prix catalogue. Lu ensuite
  // par OrdersService au checkout (Phase 6) via getNegotiatedPrice, et par
  // le fil de discussion / la fiche produit pour l'afficher.
  async setNegotiatedPrice(sellerId: string, conversationId: string, price: number) {
    if (price <= 0) throw new BadRequestException("Le prix doit être supérieur à 0.");
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { article: true },
    });
    if (!conversation) throw new NotFoundException("Conversation introuvable.");
    if (conversation.sellerId !== sellerId) {
      throw new ForbiddenException("Seul le vendeur peut valider un prix.");
    }
    // Un blocage survenu en cours de négociation coupe aussi cette action —
    // même règle qu'à l'envoi d'un message ou d'une offre.
    if (await this.blocksService.isBlockedEitherWay(sellerId, conversation.buyerId)) {
      throw new ForbiddenException("Vous ne pouvez plus échanger avec cet utilisateur.");
    }
    if (!conversation.article) {
      throw new BadRequestException("Cette conversation n'est liée à aucun article.");
    }
    if (price > conversation.article.price) {
      throw new BadRequestException("Le prix validé ne peut pas dépasser le prix catalogue.");
    }

    const now = new Date();
    const [, message] = await this.prisma.$transaction([
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { negotiatedPrice: price, negotiatedPriceSetAt: now, lastMessageAt: now },
      }),
      this.prisma.message.create({
        data: {
          conversationId,
          senderId: sellerId,
          type: MessageType.SYSTEM,
          text: `Le vendeur a validé un prix de ${price} FCFA pour cet article.`,
          offerAmount: price,
        },
      }),
    ]);
    return { negotiatedPrice: price, negotiatedPriceSetAt: now, message, buyerId: conversation.buyerId };
  }

  // Prix négocié en cours pour cet acheteur précis sur cet article précis —
  // strictement scopé par buyerId, jamais visible/applicable à un autre
  // acheteur (voir OrdersService.checkout, Phase 6).
  async getNegotiatedPrice(buyerId: string, articleId: string): Promise<number | null> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { buyerId, articleId, negotiatedPrice: { not: null } },
      orderBy: { negotiatedPriceSetAt: "desc" },
    });
    return conversation?.negotiatedPrice ?? null;
  }

  // Appelé par OrdersService quand la réservation de stock échoue pour un
  // article dont le prix venait d'être négocié (un autre acheteur a conclu
  // avant — la négociation était bel et bien "premier arrivé, premier
  // servi", non garantie par une réservation). Nettoie le prix devenu
  // obsolète et informe les deux parties dans le fil, hors transaction de
  // commande (celle-ci a déjà été annulée).
  async expireNegotiatedPrice(buyerId: string, articleId: string) {
    const conversation = await this.prisma.conversation.findFirst({
      where: { buyerId, articleId, negotiatedPrice: { not: null } },
      orderBy: { negotiatedPriceSetAt: "desc" },
    });
    if (!conversation) return;
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.conversation.update({
        where: { id: conversation.id },
        data: { negotiatedPrice: null, negotiatedPriceSetAt: null, lastMessageAt: now },
      }),
      this.prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderId: conversation.sellerId,
          type: MessageType.SYSTEM,
          text: "Cet article a été vendu — la négociation est close.",
        },
      }),
    ]);
  }

  async markRead(conversationId: string, userId: string) {
    const conversation = await this.getConversationForUser(conversationId, userId);
    const isBuyer = conversation.buyerId === userId;
    return this.prisma.conversation.update({
      where: { id: conversationId },
      data: isBuyer ? { buyerLastReadAt: new Date() } : { sellerLastReadAt: new Date() },
    });
  }

  // L'offre "ouverte" se déduit de l'historique — le dernier message de
  // type OFFER/COUNTER_OFFER/OFFER_ACCEPTED/OFFER_REJECTED. S'il s'agit
  // d'une proposition (pas encore acceptée/refusée), c'est elle qui est
  // ouverte ; modèle append-only, pas de colonne mutable séparée.
  private async findOpenOffer(conversationId: string) {
    const last = await this.prisma.message.findFirst({
      where: {
        conversationId,
        type: { in: [MessageType.OFFER, MessageType.COUNTER_OFFER, MessageType.OFFER_ACCEPTED, MessageType.OFFER_REJECTED] },
      },
      orderBy: { createdAt: "desc" },
    });
    if (last && (last.type === MessageType.OFFER || last.type === MessageType.COUNTER_OFFER)) return last;
    return null;
  }

  // L'une ou l'autre partie propose un montant — première proposition de
  // l'échange (OFFER) ou réponse à une offre déjà ouverte (COUNTER_OFFER),
  // y compris pour reviser sa propre proposition précédente.
  async makeOffer(userId: string, conversationId: string, amount: number) {
    if (amount <= 0) throw new BadRequestException("Le montant doit être supérieur à 0.");
    const conversation = await this.getConversationForUser(conversationId, userId);
    if (!conversation.articleId) {
      throw new BadRequestException("Cette conversation n'est liée à aucun article.");
    }
    const otherUserId = conversation.buyerId === userId ? conversation.sellerId : conversation.buyerId;
    if (await this.blocksService.isBlockedEitherWay(userId, otherUserId)) {
      throw new ForbiddenException("Vous ne pouvez plus échanger avec cet utilisateur.");
    }

    const openOffer = await this.findOpenOffer(conversationId);
    const type = openOffer ? MessageType.COUNTER_OFFER : MessageType.OFFER;

    const now = new Date();
    const isBuyer = conversation.buyerId === userId;
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({ data: { conversationId, senderId: userId, type, offerAmount: amount } }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now, ...(isBuyer ? { buyerLastReadAt: now } : { sellerLastReadAt: now }) },
      }),
    ]);
    return { message, recipientId: otherUserId };
  }

  // Seul le destinataire de l'offre ouverte (jamais son propre auteur) peut
  // l'accepter ou la refuser. Une acceptation verrouille le prix négocié —
  // même mécanisme de fond que setNegotiatedPrice, quelle que soit la
  // partie qui a proposé ce montant à l'origine (le vendeur reste
  // implicitement consentant s'il a lui-même formulé la contre-offre
  // acceptée par l'acheteur).
  async respondToOffer(userId: string, conversationId: string, messageId: string, accept: boolean) {
    const conversation = await this.getConversationForUser(conversationId, userId);
    const otherUserId = conversation.buyerId === userId ? conversation.sellerId : conversation.buyerId;
    // Un blocage survenu après l'envoi de l'offre doit empêcher de la
    // conclure — sans quoi un prix négocié pourrait encore être verrouillé
    // entre deux utilisateurs qui ne peuvent plus se parler.
    if (await this.blocksService.isBlockedEitherWay(userId, otherUserId)) {
      throw new ForbiddenException("Vous ne pouvez plus échanger avec cet utilisateur.");
    }
    const openOffer = await this.findOpenOffer(conversationId);
    if (!openOffer || openOffer.id !== messageId) {
      throw new BadRequestException("Cette offre n'est plus valable.");
    }
    if (openOffer.senderId === userId) {
      throw new ForbiddenException("Vous ne pouvez pas répondre à votre propre offre.");
    }

    const now = new Date();
    const isBuyer = conversation.buyerId === userId;
    const baseUpdate = { lastMessageAt: now, ...(isBuyer ? { buyerLastReadAt: now } : { sellerLastReadAt: now }) };

    if (!accept) {
      const [message] = await this.prisma.$transaction([
        this.prisma.message.create({
          data: { conversationId, senderId: userId, type: MessageType.OFFER_REJECTED, offerAmount: openOffer.offerAmount },
        }),
        this.prisma.conversation.update({ where: { id: conversationId }, data: baseUpdate }),
      ]);
      return { message, recipientId: openOffer.senderId, negotiatedPrice: null };
    }

    const amount = openOffer.offerAmount!;
    if (conversation.articleId) {
      const article = await this.prisma.article.findUnique({ where: { id: conversation.articleId } });
      if (article && amount > article.price) {
        throw new BadRequestException("Ce montant dépasse le prix catalogue.");
      }
    }

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { conversationId, senderId: userId, type: MessageType.OFFER_ACCEPTED, offerAmount: amount },
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { ...baseUpdate, negotiatedPrice: amount, negotiatedPriceSetAt: now },
      }),
    ]);
    return { message, recipientId: openOffer.senderId, negotiatedPrice: amount };
  }

  async createMessage(
    conversationId: string,
    senderId: string,
    input: { type: MessageType; text?: string; offerAmount?: number },
  ) {
    const conversation = await this.getConversationForUser(conversationId, senderId);
    const otherUserId = conversation.buyerId === senderId ? conversation.sellerId : conversation.buyerId;
    if (await this.blocksService.isBlockedEitherWay(senderId, otherUserId)) {
      throw new ForbiddenException("Vous ne pouvez plus échanger avec cet utilisateur.");
    }

    const now = new Date();
    const isBuyer = conversation.buyerId === senderId;
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { conversationId, senderId, type: input.type, text: input.text, offerAmount: input.offerAmount },
      }),
      // L'expéditeur a par définition lu jusqu'à son propre message — évite
      // qu'il se voie compter son propre envoi comme non lu.
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now, ...(isBuyer ? { buyerLastReadAt: now } : { sellerLastReadAt: now }) },
      }),
    ]);
    return { message, conversation, recipientId: otherUserId };
  }
}
