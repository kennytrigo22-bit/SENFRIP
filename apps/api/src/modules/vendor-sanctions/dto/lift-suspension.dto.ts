import { IsString, MinLength } from "class-validator";

export class LiftSuspensionDto {
  @IsString()
  @MinLength(5, { message: "Précisez le motif de la levée de suspension (au moins 5 caractères)." })
  note!: string;
}
