import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { OrdersService } from "./orders.service";
import { CheckoutDto } from "./dto/checkout.dto";
import { PreviewDiscountsDto } from "./dto/preview-discounts.dto";
import { AdminQueryOrdersDto } from "./dto/admin-query-orders.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Commandes")
@Controller("orders")
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Get("admin/all")
  adminList(@Query() query: AdminQueryOrdersDto) {
    return this.ordersService.adminList(query);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Get("admin/:id")
  adminFindOne(@Param("id") id: string) {
    return this.ordersService.adminFindOne(id);
  }

  @Post("checkout")
  checkout(@CurrentUser() user: AuthenticatedUser, @Body() dto: CheckoutDto, @Req() req: Request) {
    return this.ordersService.checkout(user.id, dto, req.ip);
  }

  @Post("preview-discounts")
  previewDiscounts(@CurrentUser() user: AuthenticatedUser, @Body() dto: PreviewDiscountsDto) {
    return this.ordersService.previewDiscounts(user.id, dto.code);
  }

  @Get("mine")
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findMine(user.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.ordersService.findOne(user.id, id);
  }
}
