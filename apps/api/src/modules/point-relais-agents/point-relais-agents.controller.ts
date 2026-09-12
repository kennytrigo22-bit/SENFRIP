import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { PointRelaisAgentsService } from "./point-relais-agents.service";
import { AssignPointRelaisAgentDto } from "./dto/assign-point-relais-agent.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

@UseGuards(JwtAuthGuard)
@ApiTags("Agents point relais")
@Controller("point-relais-agents")
export class PointRelaisAgentsController {
  constructor(private readonly pointRelaisAgentsService: PointRelaisAgentsService) {}

  @Get("mine")
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.pointRelaisAgentsService.getMine(user.id);
  }

  @UseGuards(RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get()
  list() {
    return this.pointRelaisAgentsService.list();
  }

  @UseGuards(RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post()
  assign(@Body() dto: AssignPointRelaisAgentDto) {
    return this.pointRelaisAgentsService.assign(dto);
  }

  @UseGuards(RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.pointRelaisAgentsService.remove(id);
  }
}
