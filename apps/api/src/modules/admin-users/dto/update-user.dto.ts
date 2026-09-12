import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, Matches } from "class-validator";
import { AdminRole } from "@prisma/client";

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @Matches(/^\+221[0-9]{9}$/, {
    message: "Le numéro de téléphone doit être au format sénégalais +221XXXXXXXXX.",
  })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: "Adresse email invalide." })
  email?: string;

  @IsOptional()
  @IsBoolean()
  isAdmin?: boolean;

  @IsOptional()
  @IsEnum(AdminRole)
  adminRole?: AdminRole | null;
}
