import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Sous-commandes")
@Controller("sub-orders")
export class SubOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get("mine")
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findMySubOrders(user.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.ordersService.findSubOrderOne(user.id, id);
  }

  // Action acheteur (pas vendeur) : confirme explicitement la conformité de
  // l'article reçu dans le délai de signalement de 2h (§7.6).
  @Post(":id/validate")
  validate(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.ordersService.validateSubOrder(user.id, id);
  }
}
