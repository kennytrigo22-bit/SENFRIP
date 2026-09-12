import { Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { FollowsService } from "./follows.service";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Suivi vendeurs")
@Controller("follows")
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.followsService.listMine(user.id);
  }

  @Get(":sellerId")
  isFollowing(@CurrentUser() user: AuthenticatedUser, @Param("sellerId") sellerId: string) {
    return this.followsService.isFollowing(user.id, sellerId);
  }

  @Post(":sellerId")
  follow(@CurrentUser() user: AuthenticatedUser, @Param("sellerId") sellerId: string) {
    return this.followsService.follow(user.id, sellerId);
  }

  @Delete(":sellerId")
  unfollow(@CurrentUser() user: AuthenticatedUser, @Param("sellerId") sellerId: string) {
    return this.followsService.unfollow(user.id, sellerId);
  }
}
