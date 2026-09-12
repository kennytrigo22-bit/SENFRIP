import { IsOptional, IsString, MinLength } from "class-validator";

export class StartConversationDto {
  @IsString()
  @MinLength(1)
  sellerId!: string;

  @IsOptional()
  @IsString()
  articleId?: string;
}
