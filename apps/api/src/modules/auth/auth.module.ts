import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { OAuthExchangeService } from "./oauth-exchange.service";
import { JwtAccessStrategy } from "./strategies/jwt-access.strategy";
import { GoogleStrategy } from "./strategies/google.strategy";
import { AgreementsModule } from "../agreements/agreements.module";

@Module({
  imports: [PassportModule, JwtModule.register({}), AgreementsModule],
  controllers: [AuthController],
  providers: [AuthService, OAuthExchangeService, JwtAccessStrategy, GoogleStrategy],
  exports: [AuthService],
})
export class AuthModule {}
