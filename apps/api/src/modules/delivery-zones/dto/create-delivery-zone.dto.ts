import { IsBoolean, IsInt, IsOptional, IsPositive, IsString, MinLength } from "class-validator";

export class CreateDeliveryZoneDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  description!: string;

  @IsInt()
  @IsPositive()
  price!: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
