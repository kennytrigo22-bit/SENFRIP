import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { SettlementStatus } from "@prisma/client";
import { VendorSettlementsService } from "./vendor-settlements.service";
import { ConfirmPayoutDto } from "./dto/confirm-payout.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@ApiTags("Admin - Règlements vendeurs")
@Controller("admin/vendor-settlements")
export class AdminVendorSettlementsController {
  constructor(private readonly vendorSettlementsService: VendorSettlementsService) {}

  @Get()
  list(@Query("status") status?: SettlementStatus) {
    return this.vendorSettlementsService.listAdmin(status);
  }

  @Post(":id/confirm-payout")
  confirmPayout(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ConfirmPayoutDto,
  ) {
    return this.vendorSettlementsService.confirmPayout(admin.id, id, dto);
  }
}
