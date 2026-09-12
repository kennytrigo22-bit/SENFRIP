import { Module } from "@nestjs/common";
import { BundleDiscountsService } from "./bundle-discounts.service";
import { BundleDiscountsController } from "./bundle-discounts.controller";

@Module({
  controllers: [BundleDiscountsController],
  providers: [BundleDiscountsService],
  exports: [BundleDiscountsService],
})
export class BundleDiscountsModule {}
