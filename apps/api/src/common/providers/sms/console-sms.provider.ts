import { Injectable, Logger } from "@nestjs/common";
import { SmsProvider } from "./sms-provider.interface";

// Fournisseur SMS de développement : logge le message au lieu de l'envoyer.
// Permet de tester le parcours OTP en local sans compte fournisseur réel.
// Remplacer par un fournisseur réel (Twilio, agrégateur local...) en V1+ via
// SMS_PROVIDER dans l'environnement, sans changer le code appelant.
@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger("SMS[console]");

  async send(to: string, message: string): Promise<void> {
    this.logger.log(`→ ${to} : ${message}`);
  }
}
