import { IsNotEmpty, IsString } from "class-validator";

export class ForgotPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Renseignez votre e-mail ou votre nom d'utilisateur." })
  identifier!: string;
}
