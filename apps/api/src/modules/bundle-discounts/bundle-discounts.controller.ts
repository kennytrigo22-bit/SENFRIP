import { Body, Controller, Delete, Get, Put, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { BundleDiscountsService } from "./bundle-discounts.service";
import { UpsertBundleRuleDto } from "./dto/upsert-bundle-rule.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Remises multi-articles")
@Controller("bundle-discounts/mine")
export class BundleDiscountsController {
  constructor(private readonly bundleDiscountsService: BundleDiscountsService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.bundleDiscountsService.getMine(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Put()
  upsertMine(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertBundleRuleDto) {
    return this.bundleDiscountsService.upsertMine(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  removeMine(@CurrentUser() user: AuthenticatedUser) {
    return this.bundleDiscountsService.removeMine(user.id);
  }
}
