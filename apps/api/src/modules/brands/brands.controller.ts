import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards, Header } from "@nestjs/common";
import { BrandsService } from "./brands.service";
import { CreateBrandDto } from "./dto/create-brand.dto";
import { UpdateBrandDto } from "./dto/update-brand.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("Marques")
@Controller("brands")
export class BrandsController {
  constructor(private readonly brandsService: BrandsService) {}

  // Donnees de reference publiques, administrees et rarement modifiees :
  // 60 s de cache navigateur, puis 5 min pendant lesquelles la reponse
  // perimee est servie instantanement le temps du rafraichissement en
  // arriere-plan. Un changement admin est donc visible en moins d'une
  // minute. Aucun contenu specifique a un utilisateur ici.
  @Header("Cache-Control", "public, max-age=60, stale-while-revalidate=300")
  @Get()
  listActive() {
    return this.brandsService.listActive();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("all")
  listAll() {
    return this.brandsService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post()
  create(@Body() dto: CreateBrandDto) {
    return this.brandsService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateBrandDto) {
    return this.brandsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.brandsService.remove(id);
  }
}
