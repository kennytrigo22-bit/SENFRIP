import { Equals, IsEmail, IsOptional, IsString, Matches, MinLength } from "class-validator";

export class RegisterDto {
  @IsOptional()
  @Matches(/^\+221[0-9]{9}$/, {
    message: "Le numéro de téléphone doit être au format sénégalais +221XXXXXXXXX.",
  })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: "Adresse email invalide." })
  email?: string;

  @IsString()
  @MinLength(8, { message: "Le mot de passe doit contenir au moins 8 caractères." })
  password!: string;

  @IsString()
  @MinLength(1, { message: "Le prénom est obligatoire." })
  firstName!: string;

  @IsString()
  @MinLength(1, { message: "Le nom est obligatoire." })
  lastName!: string;

  @Equals(true, { message: "Vous devez accepter les Conditions Générales d'Utilisation." })
  acceptCgu!: boolean;
}
