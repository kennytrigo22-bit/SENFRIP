import { IsNotEmpty, IsString } from "class-validator";

export class ForgotPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Renseignez votre téléphone ou votre email." })
  identifier!: string;
}
