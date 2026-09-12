import { Controller, Get, UseGuards } from "@nestjs/common";
import { AdminStatsService } from "./admin-stats.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@ApiTags("Admin - Statistiques")
@Controller("admin/stats")
export class AdminStatsController {
  constructor(private readonly adminStatsService: AdminStatsService) {}

  @Get()
  getOverview() {
    return this.adminStatsService.getOverview();
  }

  @Get("dashboard")
  getDashboard() {
    return this.adminStatsService.getDashboard();
  }

  @Get("pending-counts")
  getPendingCounts() {
    return this.adminStatsService.getPendingCounts();
  }
}
