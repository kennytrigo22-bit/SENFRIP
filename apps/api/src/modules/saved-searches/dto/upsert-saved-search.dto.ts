import { IsBoolean, IsInt, IsOptional, IsString, Min } from "class-validator";

export class UpsertSavedSearchDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  size?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @IsString()
  gradeId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
