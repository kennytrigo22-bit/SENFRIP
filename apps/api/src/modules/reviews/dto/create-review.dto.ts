import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";

export class CreateReviewDto {
  @IsString()
  @MinLength(1)
  subOrderId!: string;

  @IsInt()
  @Min(1, { message: "La note doit être comprise entre 1 et 5." })
  @Max(5, { message: "La note doit être comprise entre 1 et 5." })
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}
