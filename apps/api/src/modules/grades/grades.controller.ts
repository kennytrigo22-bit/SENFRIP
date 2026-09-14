import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, Header } from "@nestjs/common";
import { GradesService } from "./grades.service";
import { CreateGradeDto } from "./dto/create-grade.dto";
import { UpdateGradeDto } from "./dto/update-grade.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("Grades d'état")
@Controller("grades")
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  // Donnees de reference publiques, administrees et rarement modifiees :
  // 60 s de cache navigateur, puis 5 min pendant lesquelles la reponse
  // perimee est servie instantanement le temps du rafraichissement en
  // arriere-plan. Un changement admin est donc visible en moins d'une
  // minute. Aucun contenu specifique a un utilisateur ici.
  @Header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
  @Get()
  listActive(@Query("categoryId") categoryId?: string) {
    if (categoryId) return this.gradesService.findApplicable(categoryId);
    return this.gradesService.listActive();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("all")
  listAll() {
    return this.gradesService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post()
  create(@Body() dto: CreateGradeDto) {
    return this.gradesService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateGradeDto) {
    return this.gradesService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.gradesService.remove(id);
  }
}
