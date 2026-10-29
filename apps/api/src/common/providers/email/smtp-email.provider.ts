import { Injectable } from "@nestjs/common";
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
  private readonly transporter: Transporter;

  constructor(private readonly config: SmtpConfig) {
    this.transporter = createTransport({
      host: config.host,
      port: config.port,
      // 465 = TLS implicite ; 587/25 = STARTTLS, négocié automatiquement.
      secure: config.port === 465,
      auth: { user: config.user, pass: config.password },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.config.from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
  }
}
