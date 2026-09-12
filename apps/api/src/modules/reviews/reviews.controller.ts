import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { ReviewsService } from "./reviews.service";
import { CreateReviewDto } from "./dto/create-review.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("Avis")
@Controller("reviews")
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get("seller/:sellerId")
  listBySeller(@Param("sellerId") sellerId: string) {
    return this.reviewsService.listBySeller(sellerId);
  }

  @UseGuards(JwtAuthGuard)
  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.reviewsService.listMine(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get("sub-order/:subOrderId")
  getForSubOrder(@CurrentUser() user: AuthenticatedUser, @Param("subOrderId") subOrderId: string) {
    return this.reviewsService.getForSubOrder(user.id, subOrderId);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(user.id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete("admin/:id")
  removeAsAdmin(@Param("id") id: string) {
    return this.reviewsService.remove(id);
  }
}
