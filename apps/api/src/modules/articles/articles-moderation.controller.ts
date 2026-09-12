import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { ArticlesService } from "./articles.service";
import { RejectArticleDto } from "./dto/reject-article.dto";
import { AdminQueryArticlesDto } from "./dto/admin-query-articles.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@ApiTags("Articles - Modération")
@Controller("admin/articles")
export class ArticlesModerationController {
  constructor(private readonly articlesService: ArticlesService) {}

  @Get("moderation-queue")
  listModerationQueue() {
    return this.articlesService.listModerationQueue();
  }

  @Get()
  list(@Query() query: AdminQueryArticlesDto) {
    return this.articlesService.adminList(query);
  }

  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.articlesService.adminRemove(id);
  }

  @Post(":id/approve")
  approve(@CurrentUser() admin: AuthenticatedUser, @Param("id") id: string) {
    return this.articlesService.approve(admin.id, id);
  }

  @Post(":id/reject")
  reject(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: RejectArticleDto,
  ) {
    return this.articlesService.reject(admin.id, id, dto.reason);
  }
}
