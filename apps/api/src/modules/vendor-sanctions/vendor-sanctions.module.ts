import { Module } from "@nestjs/common";
import { VendorSanctionsController } from "./vendor-sanctions.controller";
import { VendorSanctionsService } from "./vendor-sanctions.service";

@Module({
  controllers: [VendorSanctionsController],
  providers: [VendorSanctionsService],
  exports: [VendorSanctionsService],
})
export class VendorSanctionsModule {}
