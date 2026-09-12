import { Controller, Get, Query, Res, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { ExportsService } from "./exports.service";
import { ReportFormat, ReportQueryDto } from "./dto/report-query.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

const CONTENT_TYPES: Record<ReportFormat, string> = {
  [ReportFormat.XLSX]: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  [ReportFormat.PDF]: "application/pdf",
};

@UseGuards(JwtAuthGuard)
@ApiTags("Rapports exportables")
@Controller()
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @UseGuards(RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/exports/report")
  async adminReport(@Query() query: ReportQueryDto, @Res() res: Response) {
    const buffer = await this.exportsService.generateForAdmin(query.period, query.format);
    this.send(res, buffer, query.format, `katikati-rapport-admin-${query.period}`);
  }

  @Get("vendor/exports/report")
  async vendorReport(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ReportQueryDto,
    @Res() res: Response,
  ) {
    const buffer = await this.exportsService.generateForVendor(user.id, query.period, query.format);
    this.send(res, buffer, query.format, `katikati-rapport-vendeur-${query.period}`);
  }

  private send(res: Response, buffer: Buffer, format: ReportFormat, filenameBase: string) {
    const extension = format === ReportFormat.XLSX ? "xlsx" : "pdf";
    res.setHeader("Content-Type", CONTENT_TYPES[format]);
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.${extension}"`);
    res.send(buffer);
  }
}
