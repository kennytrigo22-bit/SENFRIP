import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SMS_PROVIDER } from "./sms-provider.interface";
import { ConsoleSmsProvider } from "./console-sms.provider";
import { DexchangeConfig, DexchangeSmsProvider } from "./dexchange-sms.provider";

@Global()
@Module({
  providers: [
    {
      provide: SMS_PROVIDER,
      useFactory: (config: ConfigService) => {
        const provider = config.get<string>("providers.sms");
        switch (provider) {
          case "dexchange":
            return new DexchangeSmsProvider(config.get<DexchangeConfig>("dexchange")!);
          case "console":
          default:
            return new ConsoleSmsProvider();
        }
      },
      inject: [ConfigService],
    },
  ],
  exports: [SMS_PROVIDER],
})
export class SmsModule {}
