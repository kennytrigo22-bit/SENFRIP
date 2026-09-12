import { Module } from "@nestjs/common";
import { SizeOptionsController } from "./size-options.controller";
import { SizeOptionsService } from "./size-options.service";

@Module({
  controllers: [SizeOptionsController],
  providers: [SizeOptionsService],
  exports: [SizeOptionsService],
})
export class SizeOptionsModule {}
