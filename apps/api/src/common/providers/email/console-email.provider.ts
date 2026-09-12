import { Injectable, Logger } from "@nestjs/common";
import { EmailMessage, EmailProvider } from "./email-provider.interface";

// Fournisseur email de développement : logge le message au lieu de l'envoyer.
// Remplacer par un fournisseur réel (SMTP, SendGrid...) en V1+ via
// EMAIL_PROVIDER dans l'environnement, sans changer le code appelant.
@Injectable()
export class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger("Email[console]");

  async send(message: EmailMessage): Promise<void> {
    this.logger.log(`→ ${message.to} : ${message.subject}\n${message.text ?? message.html}`);
  }
}
