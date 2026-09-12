import { Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { BlocksService } from "./blocks.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Blocage utilisateurs")
@Controller("blocks")
export class BlocksController {
  constructor(private readonly blocksService: BlocksService) {}

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.blocksService.listMine(user.id);
  }

  @Get(":userId/status")
  status(@CurrentUser() user: AuthenticatedUser, @Param("userId") userId: string) {
    return this.blocksService.status(user.id, userId);
  }

  @Post(":userId")
  block(@CurrentUser() user: AuthenticatedUser, @Param("userId") userId: string) {
    return this.blocksService.block(user.id, userId);
  }

  @Delete(":userId")
  unblock(@CurrentUser() user: AuthenticatedUser, @Param("userId") userId: string) {
    return this.blocksService.unblock(user.id, userId);
  }
}
