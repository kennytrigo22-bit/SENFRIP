import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { DisputesService } from "./disputes.service";
import { DisputeDecisionDto } from "./dto/dispute-decision.dto";
import { ConfirmRefundDto } from "./dto/confirm-refund.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("ADMIN")
@ApiTags("Admin - Litiges")
@Controller("admin/disputes")
export class AdminDisputesController {
  constructor(private readonly disputesService: DisputesService) {}

  @Get()
  listQueue() {
    return this.disputesService.listAdminQueue();
  }

  @Get("awaiting-refund")
  listAwaitingRefund() {
    return this.disputesService.listAdminAwaitingRefund();
  }

  @Post(":id/start-examination")
  startExamination(@CurrentUser() admin: AuthenticatedUser, @Param("id") id: string) {
    return this.disputesService.startExamination(admin.id, id);
  }

  @Post(":id/reject")
  reject(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: DisputeDecisionDto,
  ) {
    return this.disputesService.reject(admin.id, id, dto.decisionNote);
  }

  @Post(":id/uphold")
  uphold(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: DisputeDecisionDto,
  ) {
    return this.disputesService.uphold(admin.id, id, dto.decisionNote);
  }

  @Post(":id/confirm-refund")
  confirmRefund(
    @CurrentUser() admin: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: ConfirmRefundDto,
  ) {
    return this.disputesService.confirmRefund(admin.id, id, dto);
  }
}
