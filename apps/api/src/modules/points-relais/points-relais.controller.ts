import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { PointsRelaisService } from "./points-relais.service";
import { CreatePointRelaisDto } from "./dto/create-point-relais.dto";
import { UpdatePointRelaisDto } from "./dto/update-point-relais.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("Points relais")
@Controller("points-relais")
export class PointsRelaisController {
  constructor(private readonly pointsRelaisService: PointsRelaisService) {}

  @Get()
  listActive() {
    return this.pointsRelaisService.listActive();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("all")
  listAll() {
    return this.pointsRelaisService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post()
  create(@Body() dto: CreatePointRelaisDto) {
    return this.pointsRelaisService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdatePointRelaisDto) {
    return this.pointsRelaisService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.pointsRelaisService.remove(id);
  }
}
