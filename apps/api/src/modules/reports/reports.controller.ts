import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ReportsService } from "./reports.service";
import { CreateReportDto } from "./dto/create-report.dto";
import { ResolveReportDto } from "./dto/resolve-report.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

// Au-delà de la limite globale de l'API, cet endpoint pourrait sinon être
// utilisé pour spammer la file de modération (aucune contrainte d'unicité
// sur Report, contrairement à Favorite/Review).
const REPORT_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@ApiTags("Signalements")
@Controller()
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Throttle(REPORT_THROTTLE)
  @UseGuards(JwtAuthGuard)
  @Post("reports")
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReportDto) {
    return this.reportsService.create(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/reports")
  listOpen() {
    return this.reportsService.listOpen();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin/reports/:id/resolve")
  resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ResolveReportDto,
  ) {
    return this.reportsService.resolve(id, dto.status, user.id);
  }
}
