import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { Logger } from "@nestjs/common";
import { MessageType } from "@prisma/client";
import { ChatService } from "./chat.service";
import { BlocksService } from "../blocks/blocks.service";
import { NotificationsService } from "../../notifications/notifications.service";

const MAX_MESSAGE_LENGTH = 2000;

// Partage le process/port HTTP existant de l'API (pas de service séparé) —
// cohérent avec l'hébergement Docker auto-géré confirmé dans le plan.
@WebSocketGateway({
  cors: { origin: process.env.WEB_APP_URL, credentials: true },
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  // Présence en mémoire (V1 mono-instance) : userId -> sockets ouverts. Sert
  // à décider si un nouveau message doit déclencher une notification
  // SMS/email (destinataire hors-ligne) ou non (déjà en train de discuter).
  private readonly onlineSockets = new Map<string, Set<string>>();

  constructor(
    private readonly chatService: ChatService,
    private readonly blocksService: BlocksService,
    private readonly notifications: NotificationsService,
  ) {}

  async handleConnection(client: Socket) {
    const ticket = client.handshake.auth?.ticket as string | undefined;
    const userId = ticket ? this.chatService.verifyWsTicket(ticket) : null;
    if (!userId) {
      client.disconnect(true);
      return;
    }
    client.data.userId = userId;
    await client.join(`user:${userId}`);
    if (!this.onlineSockets.has(userId)) this.onlineSockets.set(userId, new Set());
    this.onlineSockets.get(userId)!.add(client.id);
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId as string | undefined;
    if (!userId) return;
    const sockets = this.onlineSockets.get(userId);
    sockets?.delete(client.id);
    if (sockets && sockets.size === 0) this.onlineSockets.delete(userId);
  }

  private isOnline(userId: string): boolean {
    return this.onlineSockets.has(userId);
  }

  // Réutilisé par ChatController (ex. après un PATCH .../price REST — la
  // validation de prix vit dans une route HTTP classique, pas dans un
  // événement socket, mais les deux parties doivent recevoir le push live).
  async broadcastMessage(conversationId: string, message: unknown, recipientId: string) {
    this.server.to(`conversation:${conversationId}`).emit("message", message);
    // À la fois la room de la conversation (pour que l'auteur de l'action —
    // ex. celui qui vient d'accepter une offre — voie aussi son propre état
    // se rafraîchir sans recharger la page) et la room personnelle du
    // destinataire (pour mettre à jour la liste des conversations / le
    // badge s'il n'a pas ce fil ouvert).
    this.server.to(`conversation:${conversationId}`).emit("conversation:updated", { conversationId });
    this.server.to(`user:${recipientId}`).emit("conversation:updated", { conversationId });
    if (!this.isOnline(recipientId)) {
      await this.notifications.notifyUser(recipientId, {
        template: "chat_new_message",
        subject: "Nouveau message — KatiKati",
        text: "Vous avez reçu un nouveau message. Ouvrez l'application pour y répondre.",
      });
    }
  }

  @SubscribeMessage("joinConversation")
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string },
  ) {
    const userId = client.data.userId as string;
    try {
      const conversation = await this.chatService.getConversationForUser(body.conversationId, userId);
      const otherUserId = conversation.buyerId === userId ? conversation.sellerId : conversation.buyerId;
      if (await this.blocksService.isBlockedEitherWay(userId, otherUserId)) {
        return { error: "Impossible de rejoindre cette conversation." };
      }
      await client.join(`conversation:${body.conversationId}`);
      return { success: true };
    } catch (err) {
      this.logger.warn(`joinConversation refusé pour ${userId}: ${(err as Error).message}`);
      return { error: "Conversation inaccessible." };
    }
  }

  @SubscribeMessage("sendMessage")
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    body: { conversationId: string; text?: string },
  ) {
    const userId = client.data.userId as string;
    try {
      // Les messages socket ne passent pas par le ValidationPipe global (pas
      // de DTO côté gateway) : le type est donc imposé ici et jamais lu
      // depuis le client. Sans ça, n'importe qui pourrait forger un message
      // OFFER_ACCEPTED/SYSTEM dans le fil (faux "prix validé" affiché, et
      // une offre réellement ouverte rendue impossible à accepter puisque
      // findOpenOffer ne regarde que le dernier message de négociation).
      // Les vraies offres passent exclusivement par makeOffer/respondToOffer.
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text) return { error: "Message vide." };
      if (text.length > MAX_MESSAGE_LENGTH) {
        return { error: `Message trop long (${MAX_MESSAGE_LENGTH} caractères maximum).` };
      }

      const { message, recipientId } = await this.chatService.createMessage(body.conversationId, userId, {
        type: MessageType.TEXT,
        text,
      });

      await this.broadcastMessage(body.conversationId, message, recipientId);

      return { success: true, message };
    } catch (err) {
      this.logger.warn(`sendMessage refusé pour ${userId}: ${(err as Error).message}`);
      return { error: (err as Error).message ?? "Envoi impossible." };
    }
  }

  @SubscribeMessage("makeOffer")
  async handleMakeOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string; amount: number },
  ) {
    const userId = client.data.userId as string;
    try {
      // Entrée socket non validée par le ValidationPipe : on vérifie le type
      // ici plutôt que de laisser Prisma échouer sur un montant non entier.
      if (!Number.isInteger(body.amount)) return { error: "Montant invalide." };
      const { message, recipientId } = await this.chatService.makeOffer(userId, body.conversationId, body.amount);
      await this.broadcastMessage(body.conversationId, message, recipientId);
      return { success: true, message };
    } catch (err) {
      this.logger.warn(`makeOffer refusé pour ${userId}: ${(err as Error).message}`);
      return { error: (err as Error).message ?? "Offre impossible." };
    }
  }

  @SubscribeMessage("respondToOffer")
  async handleRespondToOffer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string; messageId: string; accept: boolean },
  ) {
    const userId = client.data.userId as string;
    try {
      const { message, recipientId } = await this.chatService.respondToOffer(
        userId,
        body.conversationId,
        body.messageId,
        body.accept,
      );
      await this.broadcastMessage(body.conversationId, message, recipientId);
      return { success: true, message };
    } catch (err) {
      this.logger.warn(`respondToOffer refusé pour ${userId}: ${(err as Error).message}`);
      return { error: (err as Error).message ?? "Réponse impossible." };
    }
  }
}
