import { IsOptional, IsString, MinLength } from "class-validator";

export class PreviewDiscountsDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  code?: string;
}
