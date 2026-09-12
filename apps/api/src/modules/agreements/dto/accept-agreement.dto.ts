import { IsEnum } from "class-validator";
import { CguCgvType } from "@prisma/client";

export class AcceptAgreementDto {
  @IsEnum(CguCgvType, { message: "Type de conditions invalide." })
  type!: CguCgvType;
}
