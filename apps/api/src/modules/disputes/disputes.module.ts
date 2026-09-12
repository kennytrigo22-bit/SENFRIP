import { Module } from "@nestjs/common";
import { DisputesController } from "./disputes.controller";
import { AdminDisputesController } from "./admin-disputes.controller";
import { DisputesService } from "./disputes.service";
import { OrdersModule } from "../orders/orders.module";

@Module({
  imports: [OrdersModule],
  controllers: [DisputesController, AdminDisputesController],
  providers: [DisputesService],
})
export class DisputesModule {}
