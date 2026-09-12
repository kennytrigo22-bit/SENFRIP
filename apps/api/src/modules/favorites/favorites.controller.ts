import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { IsNotEmpty, IsString } from "class-validator";
import { FavoritesService } from "./favorites.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

class AddFavoriteDto {
  @IsString()
  @IsNotEmpty()
  articleId!: string;
}

@UseGuards(JwtAuthGuard)
@ApiTags("Favoris")
@Controller("favorites")
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.favoritesService.listMine(user.id);
  }

  @Post()
  add(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddFavoriteDto) {
    return this.favoritesService.add(user.id, dto.articleId);
  }

  @Delete(":articleId")
  remove(@CurrentUser() user: AuthenticatedUser, @Param("articleId") articleId: string) {
    return this.favoritesService.remove(user.id, articleId);
  }
}
