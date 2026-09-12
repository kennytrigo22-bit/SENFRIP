import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { AnalyticsEventType } from "@prisma/client";

// Liste fermée pour eventName (CUSTOM) — évite qu'un client malveillant
// pollue la table avec des noms d'événement arbitraires.
export const ALLOWED_CUSTOM_EVENT_NAMES = [
  "add_to_cart",
  "toggle_favorite",
  "checkout_start",
  "order_placed",
  "visitor_profile",
] as const;

export class TrackEventDto {
  @IsEnum(AnalyticsEventType)
  type!: AnalyticsEventType;

  @IsString()
  @MaxLength(300)
  path!: string;

  @IsOptional()
  @IsIn(ALLOWED_CUSTOM_EVENT_NAMES)
  eventName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  targetSelector?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  xPercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  yPercent?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20000)
  viewportWidth?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20000)
  viewportHeight?: number;

  // Utilisé uniquement par l'événement "visitor_profile" — profil visiteur
  // anonyme (nouveau/récurrent, type d'appareil, référent) pour aider à
  // mieux cibler la vente. Aucune donnée personnelle identifiable.
  @IsOptional()
  @IsObject()
  metadata?: Record<string, string>;
}

export class TrackEventsBatchDto {
  @IsString()
  @MaxLength(64)
  sessionId!: string;

  @ValidateNested({ each: true })
  @Type(() => TrackEventDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  events!: TrackEventDto[];
}
