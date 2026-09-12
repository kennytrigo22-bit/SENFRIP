import { Type } from "class-transformer";
import { IsBoolean, IsEnum, IsOptional, IsString, MinLength, ValidateIf, ValidateNested } from "class-validator";
import { ReceptionMode } from "@prisma/client";

class NewAddressDto {
  @IsOptional()
  @IsString()
  label?: string;

  @IsString()
  @MinLength(1)
  city!: string;

  @IsString()
  @MinLength(1)
  quartier!: string;

  @IsOptional()
  @IsString()
  repere?: string;
}

export class CheckoutDto {
  @IsEnum(ReceptionMode, { message: "Mode de réception invalide." })
  receptionMode!: ReceptionMode;

  @ValidateIf((o) => o.receptionMode === ReceptionMode.DOMICILE)
  @IsString({ message: "Choisissez une zone de livraison." })
  deliveryZoneId?: string;

  @ValidateIf((o) => o.receptionMode === ReceptionMode.DOMICILE)
  @IsOptional()
  @IsString()
  addressId?: string;

  @ValidateIf((o) => o.receptionMode === ReceptionMode.DOMICILE && !o.addressId)
  @ValidateNested()
  @Type(() => NewAddressDto)
  newAddress?: NewAddressDto;

  @ValidateIf((o) => o.receptionMode === ReceptionMode.POINT_RELAIS)
  @IsString({ message: "Choisissez un point relais de retrait." })
  pickupPointRelaisId?: string;

  @IsOptional()
  @IsBoolean()
  acceptCgv?: boolean;

  @IsOptional()
  @IsString()
  promoCode?: string;
}
