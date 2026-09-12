import { Module } from "@nestjs/common";
import { PointRelaisAgentsController } from "./point-relais-agents.controller";
import { PointRelaisAgentsService } from "./point-relais-agents.service";

@Module({
  controllers: [PointRelaisAgentsController],
  providers: [PointRelaisAgentsService],
  exports: [PointRelaisAgentsService],
})
export class PointRelaisAgentsModule {}
