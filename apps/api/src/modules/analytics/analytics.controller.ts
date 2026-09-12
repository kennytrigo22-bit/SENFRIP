import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { ApiTags } from "@nestjs/swagger";
import { AnalyticsService } from "./analytics.service";
import { TrackEventsBatchDto } from "./dto/track-events.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";

// Endpoint public (aucun compte requis, sessionId anonyme côté client) —
// limite volontairement basse pour empêcher un client de spammer la table.
const TRACK_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@ApiTags("Analytics")
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Throttle(TRACK_THROTTLE)
  @Post("analytics/events")
  track(@Body() dto: TrackEventsBatchDto) {
    return this.analyticsService.recordEvents(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/overview")
  overview(@Query("days") days?: string) {
    return this.analyticsService.getOverview(parseDays(days));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/heatmap")
  heatmap(@Query("path") path: string, @Query("days") days?: string) {
    return this.analyticsService.getHeatmap(path || "/", parseDays(days));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/funnel")
  funnel(@Query("days") days?: string) {
    return this.analyticsService.getFunnel(parseDays(days));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/top-products")
  topProducts(@Query("days") days?: string) {
    return this.analyticsService.getTopProducts(parseDays(days));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/visitor-insights")
  visitorInsights(@Query("days") days?: string) {
    return this.analyticsService.getVisitorInsights(parseDays(days));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/analytics/sales-by-zone")
  salesByZone(@Query("days") days?: string) {
    return this.analyticsService.getSalesByZone(parseDays(days));
  }
}

function parseDays(raw: string | undefined): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 30;
  return Math.min(parsed, 365);
}
