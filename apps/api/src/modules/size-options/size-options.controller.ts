import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { SizeOptionsService } from "./size-options.service";
import { CreateSizeOptionDto } from "./dto/create-size-option.dto";
import { UpdateSizeOptionDto } from "./dto/update-size-option.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { Roles } from "../../common/decorators/roles.decorator";
import { ApiTags } from "@nestjs/swagger";

@ApiTags("Tailles")
@Controller("size-options")
export class SizeOptionsController {
  constructor(private readonly sizeOptionsService: SizeOptionsService) {}

  @Get()
  findApplicable(@Query("categoryId") categoryId?: string) {
    if (!categoryId) throw new BadRequestException("categoryId requis.");
    return this.sizeOptionsService.findApplicable(categoryId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Get("all")
  listAll() {
    return this.sizeOptionsService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Post()
  create(@Body() dto: CreateSizeOptionDto) {
    return this.sizeOptionsService.create(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateSizeOptionDto) {
    return this.sizeOptionsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("SUPER_ADMIN")
  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.sizeOptionsService.remove(id);
  }
}
