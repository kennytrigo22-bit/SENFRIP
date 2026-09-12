import { Module } from "@nestjs/common";
import { OrdersController } from "./orders.controller";
import { SubOrdersController } from "./sub-orders.controller";
import { OpsController } from "./ops.controller";
import { OrdersService } from "./orders.service";
import { AgreementsModule } from "../agreements/agreements.module";
import { ArticlesModule } from "../articles/articles.module";
import { VendorSettlementsModule } from "../vendor-settlements/vendor-settlements.module";
import { VendorSanctionsModule } from "../vendor-sanctions/vendor-sanctions.module";
import { PromoCodesModule } from "../promo-codes/promo-codes.module";
import { BundleDiscountsModule } from "../bundle-discounts/bundle-discounts.module";
import { ChatModule } from "../chat/chat.module";

@Module({
  imports: [
    AgreementsModule,
    ArticlesModule,
    VendorSettlementsModule,
    VendorSanctionsModule,
    PromoCodesModule,
    BundleDiscountsModule,
    ChatModule,
  ],
  controllers: [OrdersController, SubOrdersController, OpsController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
