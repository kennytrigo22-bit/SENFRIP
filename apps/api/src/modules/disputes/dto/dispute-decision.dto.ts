import { IsString, MinLength } from "class-validator";

export class DisputeDecisionDto {
  @IsString()
  @MinLength(5, { message: "Précisez le motif de la décision (au moins 5 caractères)." })
  decisionNote!: string;
}
