import { IsEnum, IsOptional, IsString, Matches } from "class-validator";
import { PayoutMethod } from "@prisma/client";

export class UpsertVendorProfileDto {
  @IsOptional()
  @IsString()
  preferredPointRelaisId?: string;

  @IsOptional()
  @IsEnum(PayoutMethod, { message: "Moyen de reversement invalide (WAVE ou ORANGE_MONEY)." })
  payoutMethod?: PayoutMethod;

  @IsOptional()
  @Matches(/^\+221[0-9]{9}$/, {
    message: "Le numéro de reversement doit être au format sénégalais +221XXXXXXXXX.",
  })
  payoutNumber?: string;
}
