import { PayoutMethod } from "@prisma/client";

export const PAYOUT_PROVIDER = Symbol("PAYOUT_PROVIDER");

export interface PayoutRequest {
  method: PayoutMethod;
  number: string;
  amount: number;
  /** Référence externe de la transaction (fournie par l'admin en V1 manuelle). */
  reference: string;
}

export interface PayoutResult {
  success: boolean;
  providerReference: string;
}

export interface PayoutProvider {
  payout(request: PayoutRequest): Promise<PayoutResult>;
}
