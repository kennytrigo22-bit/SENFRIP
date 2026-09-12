import { Type } from "class-transformer";
import { IsEnum, IsInt, IsOptional, IsString, Min } from "class-validator";
import { AccountStatus } from "@prisma/client";

export enum UserRoleFilter {
  ALL = "ALL",
  ADMIN = "ADMIN",
  VENDOR = "VENDOR",
}

export class ListUsersQueryDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsEnum(UserRoleFilter)
  role?: UserRoleFilter;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
