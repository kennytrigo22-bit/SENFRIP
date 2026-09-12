import { IsIn } from "class-validator";

export class ResolveReportDto {
  @IsIn(["REVIEWED", "DISMISSED", "ACTION_TAKEN"])
  status!: "REVIEWED" | "DISMISSED" | "ACTION_TAKEN";
}
