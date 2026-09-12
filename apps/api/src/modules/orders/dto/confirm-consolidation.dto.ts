import { IsOptional, IsString } from "class-validator";

export class ConfirmConsolidationDto {
  @IsOptional()
  @IsString()
  consolidationPointRelaisId?: string;
}
