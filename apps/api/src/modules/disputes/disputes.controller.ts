import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import { Request } from "express";
import { DisputesService } from "./disputes.service";
import { CreateDisputeDto } from "./dto/create-dispute.dto";
import { RefundDetailsDto } from "./dto/refund-details.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Litiges")
@Controller("disputes")
export class DisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDisputeDto, @Req() req: Request) {
    return this.disputesService.create(user.id, dto, req.ip);
  }

  @Get("mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.disputesService.listMine(user.id);
  }

  @Get("mine/selling")
  listMineAsSeller(@CurrentUser() user: AuthenticatedUser) {
    return this.disputesService.listMineAsSeller(user.id);
  }

  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.disputesService.findOne(user.id, user.isAdmin, id);
  }

  @Post(":id/refund-details")
  submitRefundDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: RefundDetailsDto,
  ) {
    return this.disputesService.submitRefundDetails(user.id, id, dto);
  }

  // Action acheteur : confirme avoir déposé le retour au point relais —
  // déclenche directement la mise en attente de remboursement (voir
  // DisputesService.confirmReturnDeposit).
  @Post(":id/confirm-return-deposit")
  confirmReturnDeposit(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.disputesService.confirmReturnDeposit(user.id, id);
  }
}
