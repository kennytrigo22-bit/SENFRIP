import { Body, Controller, Get, Patch, Put, UseGuards } from "@nestjs/common";
import { UsersService } from "./users.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { UpsertVendorProfileDto } from "./dto/upsert-vendor-profile.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Utilisateurs")
@Controller("users/me")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch()
  updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Get("vendor-profile")
  getVendorProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getVendorProfile(user.id);
  }

  @Put("vendor-profile")
  upsertVendorProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertVendorProfileDto,
  ) {
    return this.usersService.upsertVendorProfile(user.id, dto);
  }

  @Get("seller-dashboard")
  getSellerDashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getSellerDashboard(user.id);
  }
}
