import { plainToInstance } from "class-transformer";
import {
  IsBooleanString,
  IsIn,
  IsNotEmpty,
  IsNumberString,
  IsString,
  MinLength,
  validateSync,
} from "class-validator";

class EnvironmentVariables {
  @IsIn(["development", "production", "test"])
  NODE_ENV!: string;

  @IsNumberString()
  API_PORT!: string;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsString()
  @IsNotEmpty()
  REDIS_URL!: string;

  @IsString()
  @MinLength(32, { message: "JWT_ACCESS_SECRET doit contenir au moins 32 caractères." })
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(32, { message: "JWT_REFRESH_SECRET doit contenir au moins 32 caractères." })
  JWT_REFRESH_SECRET!: string;

  @IsString()
  @IsNotEmpty()
  S3_ENDPOINT!: string;

  @IsString()
  @IsNotEmpty()
  S3_BUCKET!: string;

  @IsBooleanString()
  S3_FORCE_PATH_STYLE!: string;

  @IsString()
  @IsNotEmpty()
  WEB_APP_URL!: string;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(", "))
      .join(" | ");
    throw new Error(`Configuration d'environnement invalide : ${messages}`);
  }

  return validatedConfig;
}
