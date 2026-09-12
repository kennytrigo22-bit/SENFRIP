import { IsEnum, Matches } from "class-validator";
import { PayoutMethod } from "@prisma/client";

export class RefundDetailsDto {
  @IsEnum(PayoutMethod, { message: "Moyen de remboursement invalide (WAVE ou ORANGE_MONEY)." })
  method!: PayoutMethod;

  @Matches(/^\+221[0-9]{9}$/, { message: "Le numéro doit être au format sénégalais +221XXXXXXXXX." })
  number!: string;
}
