import { IsBoolean, IsOptional, IsString, IsUrl, MinLength } from "class-validator";

export class CreatePointRelaisDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  @MinLength(1)
  address!: string;

  @IsString()
  @MinLength(1)
  city!: string;

  @IsString()
  @MinLength(1)
  hours!: string;

  @IsOptional()
  @IsUrl({}, { message: "Lien Google Maps invalide." })
  mapsUrl?: string;

  @IsOptional()
  @IsUrl({}, { message: "Lien Yango invalide." })
  yangoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
