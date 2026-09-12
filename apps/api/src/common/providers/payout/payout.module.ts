import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PAYOUT_PROVIDER } from "./payout-provider.interface";
import { ManualPayoutProvider } from "./manual-payout.provider";

@Global()
@Module({
  providers: [
    {
      provide: PAYOUT_PROVIDER,
      useFactory: (config: ConfigService) => {
        const provider = config.get<string>("providers.payout");
        switch (provider) {
          case "manual":
          default:
            return new ManualPayoutProvider();
        }
      },
      inject: [ConfigService],
    },
  ],
  exports: [PAYOUT_PROVIDER],
})
export class PayoutModule {}
