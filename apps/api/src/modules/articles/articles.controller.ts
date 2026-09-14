import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { Request, Response } from "express";
import { ArticlesService } from "./articles.service";
import { CreateArticleDto } from "./dto/create-article.dto";
import { UpdateArticleDto } from "./dto/update-article.dto";
import { QueryArticlesDto } from "./dto/query-articles.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

// Duree de fraicheur acceptee sur le catalogue et les fiches produit,
// arretee avec le proprietaire du produit : une annonce publiee peut mettre
// jusqu'a 5 min a apparaitre, en echange d'un catalogue servi depuis le
// cache le reste du temps.
const CATALOG_TTL_SECONDS = 300;

// La fiche produit, elle, porte la disponibilite reelle de l'article :
// un exemplaire vendu doit cesser d'etre annonce comme disponible tout de
// suite, pas cinq minutes plus tard. Une seconde de cache suffit a absorber
// les rafales (plusieurs visiteurs sur la meme fiche au meme instant) sans
// jamais afficher un etat visiblement perime.
const PRODUCT_TTL_SECONDS = 1;

@ApiTags("Articles")
@Controller("articles")
export class ArticlesController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Get("pricing")
  getPricing(@Query("price", ParseIntPipe) price: number) {
    return this.articlesService.getPricing(price);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine")
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.articlesService.findMine(user.id);
  }

  // Le cache est pose a la main plutot qu'avec @Header parce que la reponse
  // n'est pas la meme pour tout le monde : quand le visiteur est connecte,
  // findCatalog masque les annonces des vendeurs qu'il a bloques (et de ceux
  // qui l'ont bloque). Un "public" uniforme autoriserait un cache partage
  // (CDN, proxy) a resservir le catalogue filtre d'un utilisateur a un autre,
  // ce qui annulerait purement et simplement la fonction de blocage.
  //
  // Visiteur anonyme  -> reponse identique pour tous : cache partage 5 min.
  // Visiteur connecte -> "private" : seul son propre navigateur la garde.
  // Vary: Authorization empeche en plus un intermediaire de melanger les deux.
  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  findCatalog(
    @Query() query: QueryArticlesDto,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    res.setHeader(
      "Cache-Control",
      user
        ? `private, max-age=${CATALOG_TTL_SECONDS}`
        : `public, max-age=${CATALOG_TTL_SECONDS}, stale-while-revalidate=${CATALOG_TTL_SECONDS * 2}`,
    );
    res.setHeader("Vary", "Authorization");
    return this.articlesService.findCatalog(query, user?.id);
  }

  // La fiche produit ne depend d'aucun visiteur (le prix negocie est lu par
  // un autre appel, authentifie) : le cache peut etre partage. Pas de
  // stale-while-revalidate ici — servir sciemment une version perimee irait
  // contre la raison meme du TTL court sur cette page.
  @Header("Cache-Control", `public, max-age=${PRODUCT_TTL_SECONDS}`)
  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.articlesService.findOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateArticleDto, @Req() req: Request) {
    return this.articlesService.create(user.id, dto, req.ip);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateArticleDto,
  ) {
    return this.articlesService.update(user.id, id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(":id")
  withdraw(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.articlesService.withdraw(user.id, id);
  }
}
