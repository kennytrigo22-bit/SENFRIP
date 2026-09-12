import { Controller, Get, UseGuards } from "@nestjs/common";
import { VendorSettlementsService } from "./vendor-settlements.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Règlements vendeurs")
@Controller("vendor-settlements")
export class VendorSettlementsController {
  constructor(private readonly vendorSettlementsService: VendorSettlementsService) {}

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.vendorSettlementsService.listMine(user.id);
  }
}
