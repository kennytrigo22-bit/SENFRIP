import { createHash, randomBytes, randomInt } from "crypto";

// Durée de vie technique des codes OTP/liens de vérification — n'est pas une
// valeur métier listée au §7.8 du cahier des charges (ce n'est ni un délai
// commercial, ni un montant, ni un seuil de sanction), donc pas de nécessité de
// la rendre configurable en base ; c'est un paramètre de sécurité technique.
export const PHONE_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const MAX_OTP_ATTEMPTS = 5;

export function generateNumericOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export function generateRefreshTokenSecret(): string {
  return randomBytes(48).toString("hex");
}

const DURATION_UNITS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationMs(input: string): number {
  const match = /^(\d+)\s*(s|m|h|d)$/.exec(input.trim());
  if (!match) {
    throw new Error(`Format de durée invalide : "${input}" (attendu ex. "15m", "30d").`);
  }
  const [, amount, unit] = match;
  return parseInt(amount, 10) * DURATION_UNITS[unit];
}
