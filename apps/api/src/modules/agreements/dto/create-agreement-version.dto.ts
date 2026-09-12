import { IsEnum, IsString, MinLength } from "class-validator";
import { CguCgvType } from "@prisma/client";

export class CreateAgreementVersionDto {
  @IsEnum(CguCgvType, { message: "Type de conditions invalide." })
  type!: CguCgvType;

  @IsString()
  @MinLength(1)
  version!: string;

  @IsString()
  @MinLength(1)
  content!: string;
}
