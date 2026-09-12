import { Module } from "@nestjs/common";
import { VendorSettlementsController } from "./vendor-settlements.controller";
import { AdminVendorSettlementsController } from "./admin-vendor-settlements.controller";
import { VendorSettlementsService } from "./vendor-settlements.service";

@Module({
  controllers: [VendorSettlementsController, AdminVendorSettlementsController],
  providers: [VendorSettlementsService],
  exports: [VendorSettlementsService],
})
export class VendorSettlementsModule {}
