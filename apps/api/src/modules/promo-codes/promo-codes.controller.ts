import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PromoCodesService } from "./promo-codes.service";
import { CreatePromoCodeDto } from "./dto/create-promo-code.dto";
import { UpdatePromoCodeDto } from "./dto/update-promo-code.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Codes promo")
@Controller()
export class PromoCodesController {
  constructor(private readonly promoCodesService: PromoCodesService) {}

  @UseGuards(JwtAuthGuard)
  @Post("promo-codes/mine")
  createMine(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePromoCodeDto) {
    return this.promoCodesService.createVendorCode(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get("promo-codes/mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.promoCodesService.listMine(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("promo-codes/mine/stats")
  statsMine(@CurrentUser() user: AuthenticatedUser) {
    return this.promoCodesService.getVendorStats(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch("promo-codes/mine/:id")
  updateMine(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdatePromoCodeDto) {
    return this.promoCodesService.update(id, user.id, false, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete("promo-codes/mine/:id")
  removeMine(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.promoCodesService.remove(id, user.id, false);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin/promo-codes")
  createAdmin(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePromoCodeDto) {
    return this.promoCodesService.createAdminCode(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/promo-codes")
  listAdmin() {
    return this.promoCodesService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/promo-codes/stats")
  statsAdmin() {
    return this.promoCodesService.getAdminStats();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch("admin/promo-codes/:id")
  updateAdmin(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdatePromoCodeDto) {
    return this.promoCodesService.update(id, user.id, true, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete("admin/promo-codes/:id")
  removeAdmin(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.promoCodesService.remove(id, user.id, true);
  }
}
