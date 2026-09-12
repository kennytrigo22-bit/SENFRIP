import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { VendorSanctionsService } from "./vendor-sanctions.service";
import { BanVendorDto } from "./dto/ban-vendor.dto";
import { LiftSuspensionDto } from "./dto/lift-suspension.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("SUPER_ADMIN")
@ApiTags("Vendeurs - Sanctions")
@Controller("admin/vendor-sanctions")
export class VendorSanctionsController {
  constructor(private readonly vendorSanctionsService: VendorSanctionsService) {}

  @Get("ban-review-queue")
  listBanReviewQueue() {
    return this.vendorSanctionsService.listBanReviewQueue();
  }

  @Post(":vendorProfileId/ban")
  banVendor(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("vendorProfileId") vendorProfileId: string,
    @Body() dto: BanVendorDto,
  ) {
    return this.vendorSanctionsService.banVendor(admin.id, vendorProfileId, dto.note);
  }

  @Post(":vendorProfileId/lift-suspension")
  liftSuspension(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("vendorProfileId") vendorProfileId: string,
    @Body() dto: LiftSuspensionDto,
  ) {
    return this.vendorSanctionsService.liftSuspension(admin.id, vendorProfileId, dto.note);
  }
}
