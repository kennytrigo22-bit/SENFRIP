import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";

export class UpsertBundleRuleDto {
  @IsInt()
  @Min(2)
  @Max(50)
  minItems!: number;

  @IsInt()
  @Min(1)
  @Max(90)
  discountPercent!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
