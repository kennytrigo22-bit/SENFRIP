import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export enum BroadcastTarget {
  USER = "USER",
  ALL = "ALL",
  BUYERS = "BUYERS",
  VENDORS = "VENDORS",
}

export class BroadcastNotificationDto {
  @IsEnum(BroadcastTarget)
  target!: BroadcastTarget;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(150)
  subject!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;
}
