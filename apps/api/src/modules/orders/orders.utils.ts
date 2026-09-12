import { randomInt } from "crypto";

// Code de dépôt court, à présenter par le vendeur à l'agent du point relais
// (scan ou saisie manuelle, §5.5). Alphabet sans caractères ambigus (0/O, 1/I).
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

export function generateDepositCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
  }
  return code;
}
