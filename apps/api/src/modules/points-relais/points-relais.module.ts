import { Module } from "@nestjs/common";
import { PointsRelaisController } from "./points-relais.controller";
import { PointsRelaisService } from "./points-relais.service";

@Module({
  controllers: [PointsRelaisController],
  providers: [PointsRelaisService],
})
export class PointsRelaisModule {}
