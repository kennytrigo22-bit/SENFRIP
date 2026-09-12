import { IsEnum, IsOptional, IsString } from "class-validator";
import { PayoutMethod } from "@prisma/client";

export class ValidateListingBoostDto {
  @IsOptional()
  @IsEnum(PayoutMethod)
  payoutMethod?: PayoutMethod;

  @IsOptional()
  @IsString()
  payoutReference?: string;
}
