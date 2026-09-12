import { Injectable, Logger } from "@nestjs/common";
import { PayoutProvider, PayoutRequest, PayoutResult } from "./payout-provider.interface";

// V1 : le virement Wave/Orange Money est effectué manuellement par l'admin
// depuis l'application Wave/OM elle-même, en dehors de KatiKati (§7.2 — décision
// produit tant que KatiKati n'a pas de compte marchand API). Ce provider ne
// déclenche donc aucun virement réel : il enregistre simplement la référence
// que l'admin a saisie après coup. À remplacer par un vrai client API (Wave
// Business, Orange Money Merchant) en V2, sans changer le code appelant
// (VendorSettlementsService ne connaît que l'interface PayoutProvider).
@Injectable()
export class ManualPayoutProvider implements PayoutProvider {
  private readonly logger = new Logger("Payout[manual]");

  async payout(request: PayoutRequest): Promise<PayoutResult> {
    this.logger.log(
      `Règlement manuel confirmé : ${request.amount} FCFA via ${request.method} (${request.number}), réf. ${request.reference}`,
    );
    return { success: true, providerReference: request.reference };
  }
}
