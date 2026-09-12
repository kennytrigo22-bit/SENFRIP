import { Matches } from "class-validator";

export class RequestPhoneChangeDto {
  @Matches(/^\+221[0-9]{9}$/, { message: "Numéro de téléphone invalide (format +221XXXXXXXXX)." })
  newPhone!: string;
}
