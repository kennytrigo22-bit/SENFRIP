import { Global, Module } from "@nestjs/common";
import { SystemParametersService } from "./system-parameters.service";
import { SystemParametersController } from "./system-parameters.controller";

@Global()
@Module({
  controllers: [SystemParametersController],
  providers: [SystemParametersService],
  exports: [SystemParametersService],
})
export class SystemParametersModule {}
