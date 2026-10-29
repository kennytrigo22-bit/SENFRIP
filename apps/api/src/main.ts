import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { ValidationPipe } from "@nestjs/common";
import { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const isProduction = config.get<string>("nodeEnv") === "production";

  // En production l'API est derrière Caddy : sans "trust proxy", req.ip vaut
  // l'IP du reverse proxy pour tout le monde, et le ThrottlerGuard appliquerait
  // une seule limite partagée par l'ensemble des visiteurs.
  if (isProduction) app.set("trust proxy", 1);

  // Le provider "console" (OTP/liens loggés en clair sur stdout au lieu
  // d'être envoyés) est réservé au développement local — le laisser actif en
  // production ferait fuiter les codes de vérification/réinitialisation dans
  // les logs serveur ET empêcherait silencieusement tout envoi réel.
  // ALLOW_CONSOLE_PROVIDERS=true est une dérogation volontaire pour une bêta
  // fermée, tant qu'aucun provider réel n'est branché : les codes sont alors
  // lus par l'admin dans `docker compose logs api`.
  if (isProduction && process.env.ALLOW_CONSOLE_PROVIDERS !== "true") {
    const smsProvider = config.get<string>("providers.sms");
    const emailProvider = config.get<string>("providers.email");
    if (smsProvider === "console" || emailProvider === "console") {
      throw new Error(
        `Configuration invalide pour la production : SMS_PROVIDER="${smsProvider}" / EMAIL_PROVIDER="${emailProvider}" — ` +
          `un provider réel (Twilio, SMTP, ...) doit être configuré avant le déploiement.`,
      );
    }
  }

  app.use(helmet());
  // Uniquement pour le cookie d'état OAuth Google (anti-CSRF) — l'API reste
  // stateless pour le reste (Bearer JWT), aucune session n'est créée ici.
  app.use(cookieParser());
  const corsOrigins: (string | RegExp)[] = [
    config.get<string>("webAppUrl")!,
  ];
  // Les tunnels de démo ne sont acceptés qu'hors production : n'importe qui
  // peut ouvrir un *.trycloudflare.com et faire des requêtes avec cookies.
  if (!isProduction) {
    const tunnelOrigin = config.get<string>("TUNNEL_WEB_URL");
    if (tunnelOrigin) corsOrigins.push(tunnelOrigin);
    corsOrigins.push(/\.trycloudflare\.com$/);
  }

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.setGlobalPrefix("api");

  // Documentation interactive de l'API (désactivée en production pour ne pas
  // exposer le schéma complet publiquement).
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("KatiKati API")
      .setDescription(
        "API REST de la marketplace KatiKati — le carrefour de la seconde main (tout objet d'occasion : vêtements, meubles, électronique...). " +
          "Les routes authentifiées attendent un header `Authorization: Bearer <accessToken>`.",
      )
      .setVersion("1.0")
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("api/docs", app, document);
  }

  const port = config.get<number>("port") ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`KatiKati API démarrée sur http://localhost:${port}/api`);
}

bootstrap();
