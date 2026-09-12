import { IsBoolean, IsInt, IsOptional, IsString, MinLength } from "class-validator";

export class CreateSizeOptionDto {
  @IsString()
  @MinLength(1)
  categoryId!: string;

  @IsString()
  @MinLength(1)
  value!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
