import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { AdminUsersService } from "./admin-users.service";
import { ListUsersQueryDto } from "./dto/list-users-query.dto";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto";
import { BroadcastNotificationDto } from "./dto/broadcast-notification.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("SUPER_ADMIN")
@ApiTags("Admin - Utilisateurs")
@Controller()
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get("admin/users")
  list(@Query() query: ListUsersQueryDto) {
    return this.adminUsersService.list(query);
  }

  @Get("admin/users/:id")
  getDetail(@Param("id") id: string) {
    return this.adminUsersService.getDetail(id);
  }

  @Post("admin/users")
  create(@Body() dto: CreateUserDto) {
    return this.adminUsersService.create(dto);
  }

  @Patch("admin/users/:id")
  update(@Param("id") id: string, @Body() dto: UpdateUserDto) {
    return this.adminUsersService.update(id, dto);
  }

  @Patch("admin/users/:id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.adminUsersService.updateStatus(id, user.id, dto);
  }

  @Delete("admin/users/:id")
  remove(@Param("id") id: string) {
    return this.adminUsersService.remove(id);
  }

  // Accessible aux gestionnaires : envoyer un message n'est pas de la
  // gestion de compte utilisateur (ban/suspension/suppression), c'est le
  // canal de communication client/vendeur qui fait partie du processus de
  // commande.
  @Roles("ADMIN")
  @Post("admin/notifications/broadcast")
  broadcast(@Body() dto: BroadcastNotificationDto) {
    return this.adminUsersService.broadcastNotification(dto);
  }
}
