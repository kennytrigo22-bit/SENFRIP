import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { BoostStatus } from "@prisma/client";
import { ListingBoostsService } from "./listing-boosts.service";
import { CreateListingBoostDto } from "./dto/create-listing-boost.dto";
import { ValidateListingBoostDto } from "./dto/validate-listing-boost.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@UseGuards(JwtAuthGuard)
@ApiTags("Mise en avant payante")
@Controller()
export class ListingBoostsController {
  constructor(private readonly listingBoostsService: ListingBoostsService) {}

  @Get("listing-boosts/pricing")
  getPricing() {
    return this.listingBoostsService.getPaymentInfo();
  }

  @Post("listing-boosts")
  request(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateListingBoostDto) {
    return this.listingBoostsService.request(user.id, dto);
  }

  @Get("listing-boosts/mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.listingBoostsService.listMine(user.id);
  }

  @Delete("listing-boosts/:id")
  cancel(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.listingBoostsService.cancel(user.id, id);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Get("admin/listing-boosts")
  adminList(@Query("status") status?: BoostStatus) {
    return this.listingBoostsService.adminList(status);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Patch("admin/listing-boosts/:id/validate")
  validate(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: ValidateListingBoostDto) {
    return this.listingBoostsService.validate(user.id, id, dto);
  }
}
