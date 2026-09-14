import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, Header } from "@nestjs/common";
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

  // Donnees de reference publiques, administrees et rarement modifiees :
  // 60 s de cache navigateur, puis 5 min pendant lesquelles la reponse
  // perimee est servie instantanement le temps du rafraichissement en
  // arriere-plan. Un changement admin est donc visible en moins d'une
  // minute. Aucun contenu specifique a un utilisateur ici.
  @Header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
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
