import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { CartService } from "./cart.service";
import { AddCartItemDto } from "./dto/add-cart-item.dto";
import { UpdateCartItemDto } from "./dto/update-cart-item.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Panier")
@Controller("cart")
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.cartService.getMine(user.id);
  }

  @Post("items")
  addItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.id, dto.articleId, dto.quantity);
  }

  @Patch("items/:articleId")
  updateItemQuantity(
    @CurrentUser() user: AuthenticatedUser,
    @Param("articleId") articleId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(user.id, articleId, dto.quantity);
  }

  @Delete("items/:articleId")
  removeItem(@CurrentUser() user: AuthenticatedUser, @Param("articleId") articleId: string) {
    return this.cartService.removeItem(user.id, articleId);
  }
}
