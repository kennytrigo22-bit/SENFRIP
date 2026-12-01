import { Equals, IsEmail, IsOptional, IsString, Matches, MinLength } from "class-validator";

export class RegisterDto {
  @IsOptional()
  @Matches(/^\+221[0-9]{9}$/, {
    message: "Le numéro de téléphone doit être au format sénégalais +221XXXXXXXXX.",
  })
  phone?: string;

  // Obligatoire même pour une inscription par téléphone : l'email vérifié est
  // le canal des notifications (le SMS est réservé aux codes OTP).
  @IsEmail({}, { message: "Adresse email invalide." })
  email!: string;

  // Règles détaillées (longueur, caractères, noms réservés) vérifiées par
  // AuthService avec usernameError(), partagé avec le site.
  @IsString()
  @MinLength(1, { message: "Le nom d'utilisateur est obligatoire." })
  username!: string;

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
