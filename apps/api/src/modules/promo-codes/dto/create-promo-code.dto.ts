import { IsInt, IsOptional, IsString, Matches, Max, Min, IsDateString } from "class-validator";

export class CreatePromoCodeDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{3,24}$/, {
    message: "Le code doit contenir 3 à 24 caractères (lettres, chiffres, - ou _).",
  })
  code!: string;

  @IsInt()
  @Min(1)
  @Max(90)
  discountPercent!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
