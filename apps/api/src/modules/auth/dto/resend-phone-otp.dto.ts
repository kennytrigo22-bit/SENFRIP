import { Matches } from "class-validator";

export class ResendPhoneOtpDto {
  @Matches(/^\+221[0-9]{9}$/, { message: "Numéro de téléphone invalide." })
  phone!: string;
}
