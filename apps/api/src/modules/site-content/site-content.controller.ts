import { Body, Controller, Delete, Get, Header, Param, ParseEnumPipe, Patch, Post, Put, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { SiteContentService } from "./site-content.service";
import { CreateHeroSlideDto, SetSiteImageDto, UpdateHeroSlideDto } from "./dto/hero-slide.dto";

enum MoveDirection {
  UP = "up",
  DOWN = "down",
}

@ApiTags("Contenu du site")
@Controller("site-content")
export class SiteContentController {
  constructor(private readonly siteContentService: SiteContentService) {}

  // Lu à chaque affichage du site : cache court, un changement admin est
  // visible en moins d'une minute.
  @Header("Cache-Control", "public, max-age=30, stale-while-revalidate=120")
  @Get()
  getPublicContent() {
    return this.siteContentService.getPublicContent();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/images")
  listImages() {
    return this.siteContentService.listImagesForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Put("admin/images/:key")
  setImage(@Param("key") key: string, @Body() dto: SetSiteImageDto) {
    return this.siteContentService.setImage(key, dto.url);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete("admin/images/:key")
  resetImage(@Param("key") key: string) {
    return this.siteContentService.resetImage(key);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("admin/slides")
  listSlides() {
    return this.siteContentService.listSlidesForAdmin();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin/slides")
  createSlide(@Body() dto: CreateHeroSlideDto) {
    return this.siteContentService.createSlide(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch("admin/slides/:id")
  updateSlide(@Param("id") id: string, @Body() dto: UpdateHeroSlideDto) {
    return this.siteContentService.updateSlide(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post("admin/slides/:id/move/:direction")
  moveSlide(@Param("id") id: string, @Param("direction", new ParseEnumPipe(MoveDirection)) direction: MoveDirection) {
    return this.siteContentService.moveSlide(id, direction);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete("admin/slides/:id")
  removeSlide(@Param("id") id: string) {
    return this.siteContentService.removeSlide(id);
  }
}
