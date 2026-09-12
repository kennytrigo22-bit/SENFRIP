import { Body, Controller, Get, Param, ParseEnumPipe, Post, Req, UseGuards } from "@nestjs/common";
import { CguCgvType } from "@prisma/client";
import { Request } from "express";
import { AgreementsService } from "./agreements.service";
import { AcceptAgreementDto } from "./dto/accept-agreement.dto";
import { CreateAgreementVersionDto } from "./dto/create-agreement-version.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("CGU/CGV")
@Controller("agreements")
export class AgreementsController {
  constructor(private readonly agreementsService: AgreementsService) {}

  @Get("active")
  listActive() {
    return this.agreementsService.listActive();
  }

  @Get("active/:type")
  getActive(@Param("type", new ParseEnumPipe(CguCgvType)) type: CguCgvType) {
    return this.agreementsService.getActive(type);
  }

  @UseGuards(JwtAuthGuard)
  @Get("accepted/:type")
  async hasAccepted(
    @CurrentUser() user: AuthenticatedUser,
    @Param("type", new ParseEnumPipe(CguCgvType)) type: CguCgvType,
  ) {
    return { accepted: await this.agreementsService.hasAccepted(user.id, type) };
  }

  @UseGuards(JwtAuthGuard)
  @Post("accept")
  accept(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AcceptAgreementDto,
    @Req() req: Request,
  ) {
    return this.agreementsService.accept(user.id, dto.type, req.ip);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/all")
  listAllVersions() {
    return this.agreementsService.listAllVersions();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin")
  createVersion(@Body() dto: CreateAgreementVersionDto) {
    return this.agreementsService.createVersion(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin/:id/publish")
  publishVersion(@Param("id") id: string) {
    return this.agreementsService.publishVersion(id);
  }
}
