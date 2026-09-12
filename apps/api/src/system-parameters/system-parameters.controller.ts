import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { SystemParametersService } from "./system-parameters.service";
import { UpdateSystemParameterDto } from "./dto/update-system-parameter.dto";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { CurrentUser, AuthenticatedUser } from "../common/decorators/current-user.decorator";

@ApiTags("Admin - Paramètres système")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("SUPER_ADMIN")
@Controller("admin/system-parameters")
export class SystemParametersController {
  constructor(private readonly systemParametersService: SystemParametersService) {}

  @Get()
  listAll() {
    return this.systemParametersService.listAll();
  }

  @Patch(":key")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("key") key: string,
    @Body() dto: UpdateSystemParameterDto,
  ) {
    return this.systemParametersService.updateValue(key, dto.value, user.id);
  }
}
