import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EMAIL_PROVIDER } from "./email-provider.interface";
import { ConsoleEmailProvider } from "./console-email.provider";
import { SmtpConfig, SmtpEmailProvider } from "./smtp-email.provider";

@Global()
@Module({
  providers: [
    {
      provide: EMAIL_PROVIDER,
      useFactory: (config: ConfigService) => {
        const provider = config.get<string>("providers.email");
        switch (provider) {
          case "smtp":
            return new SmtpEmailProvider(config.get<SmtpConfig>("smtp")!);
          // case "brevo": fournisseur via l'API HTTP Brevo, à ajouter ici
          // (en attendant, Brevo fonctionne déjà en "smtp" via son relais).
          case "console":
          default:
            return new ConsoleEmailProvider();
        }
      },
      inject: [ConfigService],
    },
  ],
  exports: [EMAIL_PROVIDER],
})
export class EmailModule {}
