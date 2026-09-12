import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Request } from "express";
import { ArticlesService } from "./articles.service";
import { CreateArticleDto } from "./dto/create-article.dto";
import { UpdateArticleDto } from "./dto/update-article.dto";
import { QueryArticlesDto } from "./dto/query-articles.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { OptionalJwtAuthGuard } from "../../common/guards/optional-jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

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

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  findCatalog(@Query() query: QueryArticlesDto, @CurrentUser() user?: AuthenticatedUser) {
    return this.articlesService.findCatalog(query, user?.id);
  }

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
