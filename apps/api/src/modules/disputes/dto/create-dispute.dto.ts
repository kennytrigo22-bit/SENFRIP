import { ArrayMaxSize, ArrayMinSize, ArrayNotEmpty, IsArray, IsString, IsUrl, MinLength } from "class-validator";

export class CreateDisputeDto {
  @IsString()
  @MinLength(1)
  subOrderItemId!: string;

  @IsString()
  @MinLength(1, { message: "Précisez le motif du signalement." })
  reason!: string;

  @IsString()
  @MinLength(10, { message: "Décrivez le problème (au moins 10 caractères)." })
  description!: string;

  @IsArray()
  @ArrayNotEmpty({ message: "Ajoutez au moins une photo à l'appui de votre signalement." })
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @IsUrl({ require_tld: false }, { each: true, message: "URL de photo invalide." })
  photoUrls!: string[];
}
