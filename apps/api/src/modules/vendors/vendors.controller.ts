import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { VendorsService } from "./vendors.service";
import { QueryArticlesDto } from "../articles/dto/query-articles.dto";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@ApiTags("Vendeurs")
@Controller("vendors")
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  // Déclaré AVANT `:sellerId`, sinon Nest ferait correspondre la racine à la
  // route paramétrée et l'annuaire n'existerait jamais.
  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  list(@CurrentUser() user?: AuthenticatedUser) {
    return this.vendorsService.list(user?.id);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(":sellerId")
  getProfile(@Param("sellerId") sellerId: string, @CurrentUser() user?: AuthenticatedUser) {
    return this.vendorsService.getProfile(sellerId, user?.id);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(":sellerId/articles")
  getArticles(
    @Param("sellerId") sellerId: string,
    @Query() query: QueryArticlesDto,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    return this.vendorsService.getArticles(sellerId, query, user?.id);
  }
}
