import { IsBoolean, IsDateString, IsInt, IsOptional, Max, Min } from "class-validator";

export class UpdatePromoCodeDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  discountPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
