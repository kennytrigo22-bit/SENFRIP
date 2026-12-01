import { Injectable, Logger } from "@nestjs/common";
import { createTransport, Transporter } from "nodemailer";
import { EmailMessage, EmailProvider } from "./email-provider.interface";

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
}

// Fournisseur email SMTP générique : boîte mail du domaine, ou relais d'un
// service transactionnel (ex. Brevo : smtp-relay.brevo.com:587) sans changer
// de code — seules les variables SMTP_* diffèrent.
@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private readonly logger = new Logger("Email[smtp]");
  private readonly transporter: Transporter;

  constructor(private readonly config: SmtpConfig) {
    this.transporter = createTransport({
      host: config.host,
      port: config.port,
      // 465 = TLS implicite ; 587/25 = STARTTLS, négocié automatiquement.
      secure: config.port === 465,
      auth: { user: config.user, pass: config.password },
      // Délais courts : un serveur SMTP injoignable ne doit pas bloquer une
      // inscription pendant plusieurs minutes.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    // Test de connexion au démarrage : une erreur de configuration (hôte,
    // port, identifiants, certificat) apparaît tout de suite dans les logs
    // au lieu d'être découverte à la première inscription.
    this.transporter
      .verify()
      .then(() => this.logger.log(`Connexion SMTP OK (${config.host}:${config.port}, ${config.user}).`))
      .catch((error: Error) =>
        this.logger.error(`Connexion SMTP impossible (${config.host}:${config.port}, ${config.user}) : ${error.message}`),
      );
  }

  async send(message: EmailMessage): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.config.from,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });
    } catch (error) {
      this.logger.error(`Échec d'envoi à ${message.to} (« ${message.subject} ») : ${(error as Error).message}`);
      throw error;
    }
  }
}
