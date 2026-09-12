import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";
import { PayoutMethod } from "@prisma/client";

export class ConfirmPayoutDto {
  @IsString()
  @MinLength(1, { message: "La référence de la transaction Wave/Orange Money est obligatoire." })
  reference!: string;

  @IsOptional()
  @IsEnum(PayoutMethod, { message: "Moyen de reversement invalide." })
  payoutMethod?: PayoutMethod;

  @IsOptional()
  @IsString()
  payoutNumber?: string;
}
