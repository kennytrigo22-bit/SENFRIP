import { PartialType } from "@nestjs/mapped-types";
import { IsBoolean, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from "class-validator";

export class CreateHeroSlideDto {
  @IsString()
  @MinLength(1)
  imageUrl!: string;

  @IsString()
  @MinLength(1, { message: "Le titre est obligatoire." })
  @MaxLength(80)
  title!: string;

  @IsString()
  @MaxLength(160)
  subtitle!: string;

  @IsString()
  @MinLength(1, { message: "Le texte du bouton est obligatoire." })
  @MaxLength(40)
  ctaLabel!: string;

  // Lien interne uniquement (ex. /catalogue) : un lien externe dans le
  // carrousel pourrait renvoyer les visiteurs vers un site frauduleux.
  @IsString()
  @Matches(/^\/(?!\/)/, { message: "Le lien doit être une page du site, commençant par / (ex. /catalogue)." })
  ctaHref!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateHeroSlideDto extends PartialType(CreateHeroSlideDto) {}

export class SetSiteImageDto {
  @IsString()
  @MinLength(1)
  url!: string;
}
