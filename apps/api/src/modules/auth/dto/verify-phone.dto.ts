import { IsString, Length, Matches } from "class-validator";

export class VerifyPhoneDto {
  @Matches(/^\+221[0-9]{9}$/, { message: "Numéro de téléphone invalide." })
  phone!: string;

  @IsString()
  @Length(6, 6, { message: "Le code doit contenir 6 chiffres." })
  code!: string;
}
