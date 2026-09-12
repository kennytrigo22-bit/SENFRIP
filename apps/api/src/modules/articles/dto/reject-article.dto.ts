import { IsString, MinLength } from "class-validator";

export class RejectArticleDto {
  @IsString()
  @MinLength(5, { message: "Précisez le motif du refus (au moins 5 caractères)." })
  reason!: string;
}
