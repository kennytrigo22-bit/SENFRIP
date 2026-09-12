import { IsOptional, IsString, IsUrl, MinLength } from "class-validator";

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  lastName?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsUrl({ require_tld: false }, { message: "L'URL de la photo de profil est invalide." })
  avatarUrl?: string;
}
