import { IsBoolean, IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class CreateGradeDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(1)
  label!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  // Vide/absent = grade universel (valable pour toutes les catégories).
  @IsOptional()
  @IsString()
  categoryId?: string;
}
