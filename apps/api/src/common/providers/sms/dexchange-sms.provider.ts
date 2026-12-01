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
    // Le numéro est masqué : les logs serveur ne doivent pas lister les
    // numéros des utilisateurs en clair.
    const maskedTo = `${to.slice(0, 7)}***`;
    let response: Response;
    try {
      response = await fetch(`${this.config.apiUrl.replace(/\/+$/, "")}/send/sms`, {
        method: "POST",
        headers: {
          "X-Api-Key": this.config.apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
          // DEXCHANGE est derrière Cloudflare, qui bloque certains clients
          // HTTP génériques : on s'identifie explicitement.
          "User-Agent": "KatiKati/1.0 (+https://katikati.cabinet-aclog.com)",
        },
        body: JSON.stringify({
          number: [to.replace(/^\+/, "")],
          signature: this.config.signature,
          content: message,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      // Panne réseau, DNS, délai dépassé... : la cause réelle est dans
      // error.cause (fetch ne renvoie sinon que « fetch failed »).
      const cause = (error as Error & { cause?: Error }).cause?.message ?? (error as Error).message;
      this.logger.error(`DEXCHANGE injoignable pour ${maskedTo} : ${cause}`);
      throw new Error(`DEXCHANGE injoignable : ${cause}`);
    }

    if (!response.ok) {
      // Réponse JSON de DEXCHANGE ({ message }) ou page HTML de Cloudflare :
      // on garde un extrait lisible.
      const body = (await response.text().catch(() => ""))
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300);
      this.logger.error(`Échec d'envoi vers ${maskedTo} (HTTP ${response.status}) : ${body}`);
      throw new Error(`DEXCHANGE a refusé l'envoi du SMS (HTTP ${response.status}).`);
    }
  }
}
