import { IsInt, IsString, Min, MinLength } from "class-validator";

export class CreateListingBoostDto {
  @IsString()
  articleId!: string;

  @IsInt()
  @Min(1)
  durationDays!: number;

  // Numéro Wave/Orange Money depuis lequel le vendeur a effectué le dépôt —
  // c'est ce que l'admin vérifie avant de valider (§ retour utilisateur).
  @IsString()
  @MinLength(6)
  payerPhone!: string;
}
