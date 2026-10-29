import { plainToInstance } from "class-transformer";
import {
  IsBooleanString,
  IsIn,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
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

  @IsOptional()
  @IsIn(["console", "dexchange"])
  SMS_PROVIDER?: string;

  @ValidateIf((env) => env.SMS_PROVIDER === "dexchange")
  @IsString()
  @IsNotEmpty({ message: "DEXCHANGE_API_KEY est requis avec SMS_PROVIDER=dexchange." })
  DEXCHANGE_API_KEY?: string;

  @ValidateIf((env) => env.SMS_PROVIDER === "dexchange")
  @IsString()
  @IsNotEmpty({ message: "DEXCHANGE_SIGNATURE est requis avec SMS_PROVIDER=dexchange." })
  DEXCHANGE_SIGNATURE?: string;

  @IsOptional()
  @IsIn(["console", "smtp"])
  EMAIL_PROVIDER?: string;

  @ValidateIf((env) => env.EMAIL_PROVIDER === "smtp")
  @IsString()
  @IsNotEmpty({ message: "SMTP_HOST est requis avec EMAIL_PROVIDER=smtp." })
  SMTP_HOST?: string;

  @ValidateIf((env) => env.EMAIL_PROVIDER === "smtp")
  @IsString()
  @IsNotEmpty({ message: "SMTP_USER est requis avec EMAIL_PROVIDER=smtp." })
  SMTP_USER?: string;

  @ValidateIf((env) => env.EMAIL_PROVIDER === "smtp")
  @IsString()
  @IsNotEmpty({ message: "SMTP_PASSWORD est requis avec EMAIL_PROVIDER=smtp." })
  SMTP_PASSWORD?: string;

  @ValidateIf((env) => env.EMAIL_PROVIDER === "smtp")
  @IsString()
  @IsNotEmpty({ message: "SMTP_FROM est requis avec EMAIL_PROVIDER=smtp (ex. KatiKati <no-reply@domaine>)." })
  SMTP_FROM?: string;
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
