import { IsNotEmpty, IsString } from "class-validator";

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: "Renseignez votre e-mail ou votre nom d'utilisateur." })
  identifier!: string;

  @IsString()
  @IsNotEmpty({ message: "Le mot de passe est obligatoire." })
  password!: string;
}
