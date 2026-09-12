import { IsInt, IsNotEmpty, IsOptional, IsPositive, IsString } from "class-validator";

export class AddCartItemDto {
  @IsString()
  @IsNotEmpty()
  articleId!: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  quantity?: number;
}
