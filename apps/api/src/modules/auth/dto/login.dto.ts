import { IsNotEmpty, IsString } from "class-validator";

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: "Renseignez votre téléphone ou votre email." })
  identifier!: string;

  @IsString()
  @IsNotEmpty({ message: "Le mot de passe est obligatoire." })
  password!: string;
}
