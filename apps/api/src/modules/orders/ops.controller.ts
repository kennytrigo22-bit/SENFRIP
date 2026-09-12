import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { OrdersService } from "./orders.service";
import { ConfirmDepositDto } from "./dto/confirm-deposit.dto";
import { ConfirmConsolidationDto } from "./dto/confirm-consolidation.dto";
import { ConfirmDeliveryDto } from "./dto/confirm-delivery.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

// Opérations réservées aux agents point relais (scopés à leur point relais) et
// aux administrateurs (accès global) — §5.5, §5.7, §7.5.
@UseGuards(JwtAuthGuard)
@ApiTags("Opérations point relais")
@Controller("ops")
export class OpsController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get("pending-deposits")
  listPendingDeposits(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.listPendingDeposits(user.id, user.isAdmin);
  }

  @Post("confirm-deposit")
  confirmDeposit(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConfirmDepositDto) {
    return this.ordersService.confirmDeposit(user.id, user.isAdmin, dto.code);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Get("ready-for-consolidation")
  listReadyForConsolidation() {
    return this.ordersService.listReadyForConsolidation();
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Post("orders/:id/confirm-consolidation")
  confirmConsolidation(@Param("id") id: string, @Body() dto: ConfirmConsolidationDto) {
    return this.ordersService.confirmConsolidation(id, dto.consolidationPointRelaisId);
  }

  @Get("ready-for-delivery")
  listReadyForDelivery(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.listReadyForDelivery(user.id, user.isAdmin);
  }

  @Get("at-point-relais")
  listAtPointRelais(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.listAtPointRelais(user.id, user.isAdmin);
  }

  @Post("orders/:id/confirm-delivery")
  confirmDelivery(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ConfirmDeliveryDto,
  ) {
    return this.ordersService.confirmDelivery(user.id, user.isAdmin, id, dto.cashCollected);
  }

  @Post("orders/:id/refuse-delivery")
  refuseDelivery(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.ordersService.refuseDelivery(user.id, user.isAdmin, id);
  }
}
