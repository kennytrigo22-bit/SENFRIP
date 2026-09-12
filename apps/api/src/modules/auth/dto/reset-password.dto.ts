import { IsNotEmpty, IsString, MinLength } from "class-validator";

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Renseignez votre téléphone ou votre email." })
  identifier!: string;

  @IsString()
  @IsNotEmpty({ message: "Le code est obligatoire." })
  code!: string;

  @IsString()
  @MinLength(8, { message: "Le mot de passe doit contenir au moins 8 caractères." })
  newPassword!: string;
}
