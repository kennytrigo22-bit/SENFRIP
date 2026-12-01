import { BadRequestException, Body, Controller, Get, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { VerifyPhoneDto } from "./dto/verify-phone.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";
import { VerifyEmailCodeDto } from "./dto/verify-email-code.dto";
import { ResendPhoneOtpDto } from "./dto/resend-phone-otp.dto";
import { ResendEmailVerificationDto } from "./dto/resend-email-verification.dto";
import { RefreshTokenDto } from "./dto/refresh-token.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { RequestPhoneChangeDto } from "./dto/request-phone-change.dto";
import { RequestEmailChangeDto } from "./dto/request-email-change.dto";
import { GoogleAuthGuard } from "./guards/google-auth.guard";
import { GoogleStateGuard } from "./guards/google-state.guard";
import { GoogleProfile } from "./strategies/google.strategy";
import { OAuthExchangeService } from "./oauth-exchange.service";
import { OAuthExchangeDto } from "./dto/oauth-exchange.dto";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ApiTags } from "@nestjs/swagger";

// Limites resserrées sur les endpoints sensibles (§8.2) : au-delà de la limite
// globale de l'API, ces routes sont particulièrement exposées au brute force
// et au spam SMS/email.
const SENSITIVE_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@ApiTags("Authentification")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
    private readonly oauthExchange: OAuthExchangeService,
  ) {}

  @Throttle(SENSITIVE_THROTTLE)
  @Post("register")
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, req.ip);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("verify-phone")
  verifyPhone(@Body() dto: VerifyPhoneDto) {
    return this.authService.verifyPhone(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("resend-phone-otp")
  resendPhoneOtp(@Body() dto: ResendPhoneOtpDto) {
    return this.authService.resendPhoneOtp(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("verify-email")
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("verify-email-code")
  verifyEmailCode(@Body() dto: VerifyEmailCodeDto) {
    return this.authService.verifyEmailCode(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("resend-email-verification")
  resendEmailVerification(@Body() dto: ResendEmailVerificationDto) {
    return this.authService.resendEmailVerification(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("login")
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("refresh")
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("logout")
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto);
  }

  // Échange le code opaque à usage unique émis par googleCallback contre les
  // tokens réels (§8.2) — voir OAuthExchangeService.
  @Throttle(SENSITIVE_THROTTLE)
  @Post("oauth/exchange")
  exchangeOAuthCode(@Body() dto: OAuthExchangeDto) {
    const payload = this.oauthExchange.consume(dto.code);
    if (!payload) {
      throw new BadRequestException("Code invalide ou expiré.");
    }
    return payload;
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("forgot-password")
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Throttle(SENSITIVE_THROTTLE)
  @Post("reset-password")
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle(SENSITIVE_THROTTLE)
  @Post("me/change-phone")
  requestPhoneChange(@CurrentUser() user: AuthenticatedUser, @Body() dto: RequestPhoneChangeDto) {
    return this.authService.requestPhoneChange(user.id, dto.newPhone);
  }

  @UseGuards(JwtAuthGuard)
  @Throttle(SENSITIVE_THROTTLE)
  @Post("me/change-email")
  requestEmailChange(@CurrentUser() user: AuthenticatedUser, @Body() dto: RequestEmailChangeDto) {
    return this.authService.requestEmailChange(user.id, dto.newEmail);
  }

  @UseGuards(GoogleAuthGuard)
  @Get("google")
  googleAuth() {
    // La redirection vers Google est gérée par le guard Passport.
  }

  @UseGuards(GoogleStateGuard, GoogleAuthGuard)
  @Get("google/callback")
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const profile = req.user as GoogleProfile;
    const result = await this.authService.googleLogin(profile);
    const webAppUrl = this.config.get<string>("webAppUrl");
    // Les tokens ne transitent jamais par l'URL de redirection : seul un code
    // opaque à usage unique (60s) y apparaît, échangé contre les vrais tokens
    // via un appel serveur-à-serveur (POST /auth/oauth/exchange) — voir
    // OAuthExchangeService.
    const code = this.oauthExchange.issue({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      needsCguAcceptance: result.needsCguAcceptance,
    });
    res.redirect(`${webAppUrl}/auth/google/callback?code=${code}`);
  }
}
