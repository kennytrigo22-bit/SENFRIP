import { IsEnum } from "class-validator";

export enum ReportPeriod {
  DAY = "day",
  WEEK = "week",
  MONTH = "month",
  YEAR = "year",
}

export enum ReportFormat {
  XLSX = "xlsx",
  PDF = "pdf",
}

export class ReportQueryDto {
  @IsEnum(ReportPeriod, { message: "Période invalide." })
  period!: ReportPeriod;

  @IsEnum(ReportFormat, { message: "Format invalide." })
  format!: ReportFormat;
}
