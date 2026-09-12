import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { TicketStatus } from "@prisma/client";
import { TicketsService } from "./tickets.service";
import { CreateTicketDto } from "./dto/create-ticket.dto";
import { CreateTicketMessageDto } from "./dto/create-ticket-message.dto";
import { UpdateTicketStatusDto } from "./dto/update-ticket-status.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@UseGuards(JwtAuthGuard)
@ApiTags("Support")
@Controller()
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post("tickets")
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTicketDto) {
    return this.ticketsService.create(user.id, dto);
  }

  @Get("tickets/mine")
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.ticketsService.listMine(user.id);
  }

  @Get("tickets/:id")
  getDetail(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.ticketsService.getDetail(user.id, id, user.isAdmin);
  }

  @Post("tickets/:id/messages")
  addMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: CreateTicketMessageDto,
  ) {
    return this.ticketsService.addMessage(user.id, id, user.isAdmin, dto);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Get("admin/tickets")
  listAllAdmin(@Query("status") status?: TicketStatus) {
    return this.ticketsService.listAllAdmin(status);
  }

  @UseGuards(RolesGuard)
  @Roles("ADMIN")
  @Patch("admin/tickets/:id/status")
  updateStatus(@Param("id") id: string, @Body() dto: UpdateTicketStatusDto) {
    return this.ticketsService.updateStatus(id, dto);
  }
}
