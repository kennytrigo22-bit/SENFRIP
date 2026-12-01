export default () => ({
  nodeEnv: process.env.NODE_ENV,
  port: parseInt(process.env.API_PORT ?? "4000", 10),
  webAppUrl: process.env.WEB_APP_URL,
  database: {
    url: process.env.DATABASE_URL,
  },
  redis: {
    url: process.env.REDIS_URL,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? "30d",
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackUrl: process.env.GOOGLE_CALLBACK_URL,
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION ?? "us-east-1",
    bucket: process.env.S3_BUCKET,
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    publicBaseUrl: process.env.S3_PUBLIC_BASE_URL,
  },
  dexchange: {
    apiUrl: process.env.DEXCHANGE_API_URL ?? "https://api.dexchange-sms.com/api/v1",
    apiKey: process.env.DEXCHANGE_API_KEY,
    signature: process.env.DEXCHANGE_SIGNATURE,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT ?? "587", 10),
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM,
  },
  // Assistante Katy (Claude). Sans clé, Katy est simplement désactivée.
  assistant: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.KATY_MODEL ?? "claude-opus-5-5",
  },
  providers: {
    sms: process.env.SMS_PROVIDER ?? "console",
    email: process.env.EMAIL_PROVIDER ?? "console",
    payout: process.env.PAYOUT_PROVIDER ?? "manual",
  },
});
