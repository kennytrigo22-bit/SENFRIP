import { IsNotEmpty, IsString } from "class-validator";

export class ConfirmDepositDto {
  @IsString()
  @IsNotEmpty()
  code!: string;
}
