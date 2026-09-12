import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { SavedSearchesService } from "./saved-searches.service";
import { UpsertSavedSearchDto } from "./dto/upsert-saved-search.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@UseGuards(JwtAuthGuard)
@ApiTags("Recherches enregistrées")
@Controller("saved-searches")
export class SavedSearchesController {
  constructor(private readonly savedSearchesService: SavedSearchesService) {}

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.savedSearchesService.listMine(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertSavedSearchDto) {
    return this.savedSearchesService.create(user.id, dto);
  }

  @Patch(":id")
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpsertSavedSearchDto) {
    return this.savedSearchesService.update(id, user.id, dto);
  }

  @Delete(":id")
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.savedSearchesService.remove(id, user.id);
  }
}
