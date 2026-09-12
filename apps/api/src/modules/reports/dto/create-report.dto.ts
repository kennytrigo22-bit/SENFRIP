import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateReportDto {
  @IsOptional()
  @IsString()
  articleId?: string;

  @IsOptional()
  @IsString()
  vendorId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
