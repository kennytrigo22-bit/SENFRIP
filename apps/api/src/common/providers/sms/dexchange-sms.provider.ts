import { Injectable, Logger } from "@nestjs/common";
import { SmsProvider } from "./sms-provider.interface";

const REQUEST_TIMEOUT_MS = 10_000;

export interface DexchangeConfig {
  apiUrl: string;
  apiKey: string;
  signature: string;
}

// Fournisseur SMS DEXCHANGE (Sénégal). Réservé aux codes OTP (inscription,
// changement de numéro, mot de passe oublié) : les notifications passent par
// l'email et l'appli, pas par SMS (voir NotificationsService).
// API v1 : POST {apiUrl}/send/sms, clé dans l'en-tête X-Api-Key (le Bearer est
// déprécié), numéros au format international SANS le « + » (221XXXXXXXXX).
// On n'utilise pas leur /send/otp : nos codes (6 chiffres, durée, tentatives
// limitées) restent générés et vérifiés ici, DEXCHANGE ne fait que l'envoi.
// Erreurs notables : 400 solde insuffisant, 401 clé invalide, 403 signature
// non vérifiée (seules DEXCHANGE, DSMS SN et DSMS le sont par défaut).
@Injectable()
export class DexchangeSmsProvider implements SmsProvider {
  private readonly logger = new Logger("SMS[dexchange]");

  constructor(private readonly config: DexchangeConfig) {}

  async send(to: string, message: string): Promise<void> {
    const response = await fetch(`${this.config.apiUrl.replace(/\/+$/, "")}/send/sms`, {
      method: "POST",
      headers: {
        "X-Api-Key": this.config.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        number: [to.replace(/^\+/, "")],
        signature: this.config.signature,
        content: message,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      // Le numéro est masqué : les logs serveur ne doivent pas lister les
      // numéros des utilisateurs en clair.
      this.logger.error(`Échec d'envoi vers ${to.slice(0, 7)}*** (HTTP ${response.status}) : ${body}`);
      throw new Error(`DEXCHANGE a refusé l'envoi du SMS (HTTP ${response.status}).`);
    }
  }
}
