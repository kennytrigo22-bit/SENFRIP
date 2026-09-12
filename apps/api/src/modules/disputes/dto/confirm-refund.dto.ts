import { IsString, MinLength } from "class-validator";

export class ConfirmRefundDto {
  @IsString()
  @MinLength(1, { message: "La référence de la transaction Wave/Orange Money est obligatoire." })
  reference!: string;
}
