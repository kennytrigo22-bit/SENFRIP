import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ChatService } from "./chat.service";
import { ChatGateway } from "./chat.gateway";
import { StartConversationDto } from "./dto/start-conversation.dto";
import { SetNegotiatedPriceDto } from "./dto/set-negotiated-price.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Chat")
@Controller("chat")
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  // Ticket court terme pour authentifier la connexion Socket.IO — le client
  // l'obtient via cet appel REST classique (passant par apiProxy et ses
  // cookies httpOnly) puis le fournit à `io({ auth: { ticket } })`.
  @Post("ws-ticket")
  getWsTicket(@CurrentUser() user: AuthenticatedUser) {
    return { ticket: this.chatService.signWsTicket(user.id) };
  }

  @Get("conversations")
  listConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listConversations(user.id);
  }

  @Get("unread-count")
  unreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.unreadCount(user.id);
  }

  // Consulté par la fiche produit / le panier pour afficher le prix négocié
  // de l'acheteur courant à la place du prix catalogue, s'il existe.
  @Get("negotiated-price/:articleId")
  async negotiatedPrice(@CurrentUser() user: AuthenticatedUser, @Param("articleId") articleId: string) {
    const price = await this.chatService.getNegotiatedPrice(user.id, articleId);
    return { negotiatedPrice: price };
  }

  @Post("conversations")
  startConversation(@CurrentUser() user: AuthenticatedUser, @Body() dto: StartConversationDto) {
    return this.chatService.findOrCreateConversation(user.id, dto.sellerId, dto.articleId ?? null);
  }

  @Get("conversations/:id/messages")
  listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Query("cursor") cursor?: string,
  ) {
    return this.chatService.listMessages(id, user.id, cursor);
  }

  @Post("conversations/:id/read")
  markRead(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.chatService.markRead(id, user.id);
  }

  @Patch("conversations/:id/price")
  async setNegotiatedPrice(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: SetNegotiatedPriceDto,
  ) {
    const result = await this.chatService.setNegotiatedPrice(user.id, id, dto.price);
    await this.chatGateway.broadcastMessage(id, result.message, result.buyerId);
    return result;
  }
}
