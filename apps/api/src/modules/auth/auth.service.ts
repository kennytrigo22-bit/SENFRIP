import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import * as argon2 from "argon2";
import { AccountStatus, AdminRole, CguCgvType, OtpPurpose, User } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { AgreementsService } from "../agreements/agreements.service";
import { SMS_PROVIDER, SmsProvider } from "../../common/providers/sms/sms-provider.interface";
import { EMAIL_PROVIDER, EmailProvider } from "../../common/providers/email/email-provider.interface";
import { NotificationsService } from "../../notifications/notifications.service";
import {
  EMAIL_VERIFICATION_TTL_MS,
  MAX_OTP_ATTEMPTS,
  PASSWORD_RESET_TTL_MS,
  PHONE_OTP_TTL_MS,
  generateNumericOtp,
  generateOpaqueToken,
  generateRefreshTokenSecret,
  hashCode,
  parseDurationMs,
} from "./auth.utils";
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
import { GoogleProfile } from "./strategies/google.strategy";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { SystemParameterKey, normalizeUsername, usernameError } from "@katikati/shared";

const GENERIC_INVALID_CODE = "Code invalide ou expiré.";
const GENERIC_INVALID_CREDENTIALS = "Identifiants invalides.";
const PHONE_REGEX = /^\+221[0-9]{9}$/;
const SMS_MAX_PER_MINUTE = 1;
export const GOOGLE_SIGNUP_CLOSED = "google-complet";
const PHONE_DISABLED_MESSAGE = "Le numéro de téléphone n'est pas disponible pour le moment : utilisez votre adresse e-mail.";
const SMS_MAX_PER_HOUR = 5;

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly agreementsService: AgreementsService,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
    @Inject(EMAIL_PROVIDER) private readonly emailProvider: EmailProvider,
    private readonly notifications: NotificationsService,
    private readonly systemParameters: SystemParametersService,
  ) {}

  // Paramètre admin « téléphone activé » : désactivé, tout passe par l'e-mail
  // (inscription, connexion, mot de passe oublié) et aucun SMS n'est envoyé.
  private get phoneAuthEnabled(): boolean {
    return this.systemParameters.getBooleanOr(SystemParameterKey.PHONE_AUTH_ENABLED, false);
  }

  private assertPhoneAuthEnabled() {
    if (!this.phoneAuthEnabled) throw new BadRequestException(PHONE_DISABLED_MESSAGE);
  }

  // Google n'autorise qu'un nombre limité d'utilisateurs tant que l'appli
  // OAuth n'est pas publiée : au-delà du seuil fixé dans l'admin, on n'accepte
  // plus de NOUVEAU compte relié à Google (les comptes existants, eux,
  // continuent de se connecter).
  async isGoogleSignupOpen(): Promise<boolean> {
    const max = this.systemParameters.getIntOr(SystemParameterKey.GOOGLE_SIGNUP_MAX_ACCOUNTS, 100);
    const linked = await this.prisma.user.count({ where: { googleId: { not: null } } });
    return linked < max;
  }

  // Disponibilité d'un nom d'utilisateur (aide à la saisie à l'inscription).
  async checkUsername(value: string) {
    const username = normalizeUsername(value ?? "");
    const error = usernameError(username);
    if (error) return { available: false, message: error };
    const taken = await this.prisma.user.findUnique({ where: { username }, select: { id: true } });
    return taken
      ? { available: false, message: "Ce nom d'utilisateur est déjà pris." }
      : { available: true, message: null };
  }

  // Nom d'utilisateur libre dérivé d'un e-mail (comptes créés via Google, qui
  // ne passent pas par le formulaire d'inscription).
  private async generateUsernameFromEmail(email: string): Promise<string> {
    const base =
      normalizeUsername(email.split("@")[0])
        .replace(/[^a-z0-9._-]/g, "")
        .replace(/^[._-]+/, "")
        .slice(0, 14) || "membre";
    const padded = base.length >= 3 ? base : `${base}${"000".slice(base.length)}`;
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = attempt === 0 ? padded : `${padded}${Math.floor(1000 + Math.random() * 9000)}`;
      if (usernameError(candidate)) continue;
      const taken = await this.prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
      if (!taken) return candidate;
    }
    return `membre${Date.now().toString(36)}`.slice(0, 20);
  }

  // --------------------------------------------------------------------
  // Inscription
  // --------------------------------------------------------------------

  async register(dto: RegisterDto, ipAddress?: string) {
    if (dto.phone) this.assertPhoneAuthEnabled();
    // E-mail en minuscules : « Awa@x.com » et « awa@x.com » sont la même
    // adresse, elle ne doit pas permettre deux comptes.
    dto.email = dto.email.trim().toLowerCase();
    const username = normalizeUsername(dto.username);
    const invalidUsername = usernameError(username);
    if (invalidUsername) throw new BadRequestException(invalidUsername);
    if (await this.prisma.user.findUnique({ where: { username } })) {
      throw new ConflictException("Ce nom d'utilisateur est déjà pris.");
    }
    if (dto.phone && (await this.prisma.user.findUnique({ where: { phone: dto.phone } }))) {
      throw new ConflictException("Ce numéro de téléphone est déjà utilisé.");
    }
    if (dto.email && (await this.prisma.user.findUnique({ where: { email: dto.email } }))) {
      throw new ConflictException("Cet email est déjà utilisé.");
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        email: dto.email,
        username,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
      },
    });

    await this.agreementsService.accept(user.id, CguCgvType.CGU, ipAddress);

    // Sans code SMS ni lien e-mail, le compte ne pourrait jamais être activé
    // et bloquerait le numéro et l'e-mail (« déjà utilisé ») : en cas d'échec
    // d'envoi, on annule l'inscription (codes et acceptation CGU supprimés
    // en cascade) pour que la personne puisse simplement réessayer.
    try {
      if (dto.phone) await this.sendPhoneOtp(user.id, dto.phone);
      await this.sendEmailVerificationCode(user.id, dto.email);
    } catch (error) {
      await this.prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
      if (error instanceof HttpException) throw error;
      this.logger.error(`Inscription annulée, envoi de la vérification impossible : ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        "Nous n'avons pas pu vous envoyer le code de vérification, votre compte n'a donc pas été créé. Réessayez dans quelques minutes.",
      );
    }

    return {
      userId: user.id,
      message: dto.phone
        ? "Compte créé. Vérifiez votre téléphone et votre email pour l'activer avant de vous connecter."
        : "Compte créé. Vérifiez votre email pour l'activer avant de vous connecter.",
    };
  }

  // --------------------------------------------------------------------
  // Vérification téléphone (OTP)
  // --------------------------------------------------------------------

  async resendPhoneOtp(dto: ResendPhoneOtpDto) {
    this.assertPhoneAuthEnabled();
    const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) throw new NotFoundException("Aucun compte associé à ce numéro.");
    if (user.phoneVerifiedAt) throw new BadRequestException("Ce numéro est déjà vérifié.");
    await this.sendPhoneOtp(user.id, dto.phone);
    return { message: "Un nouveau code a été envoyé par SMS." };
  }

  async verifyPhone(dto: VerifyPhoneDto) {
    this.assertPhoneAuthEnabled();
    // Recherche par cible de l'OTP (pas par user.phone) : ceci couvre à la fois
    // la vérification initiale à l'inscription (où target == user.phone déjà)
    // et un changement de numéro en cours (où target est le NOUVEAU numéro,
    // pas encore affecté à l'utilisateur).
    const pending = await this.prisma.otpCode.findFirst({
      where: { target: dto.phone, purpose: OtpPurpose.PHONE_VERIFICATION, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!pending) throw new BadRequestException(GENERIC_INVALID_CODE);

    const otp = await this.consumeOtp(pending.userId, OtpPurpose.PHONE_VERIFICATION, dto.code);
    if (!otp) throw new BadRequestException(GENERIC_INVALID_CODE);

    const updated = await this.prisma.user.update({
      where: { id: otp.userId },
      data: { phone: otp.target, phoneVerifiedAt: new Date() },
    });

    return this.buildVerificationResult(updated);
  }

  // Amorce un changement de numéro pour un utilisateur déjà connecté : envoie
  // un code au NOUVEAU numéro, qui n'est affecté au compte qu'après
  // confirmation via verifyPhone (même endpoint que l'inscription).
  async requestPhoneChange(userId: string, newPhone: string) {
    this.assertPhoneAuthEnabled();
    const existing = await this.prisma.user.findUnique({ where: { phone: newPhone } });
    if (existing && existing.id !== userId) {
      throw new ConflictException("Ce numéro est déjà utilisé par un autre compte.");
    }
    await this.sendPhoneOtp(userId, newPhone);
    return { message: "Un code de vérification a été envoyé au nouveau numéro." };
  }

  async requestEmailChange(userId: string, newEmail: string) {
    const existing = await this.prisma.user.findUnique({ where: { email: newEmail } });
    if (existing && existing.id !== userId) {
      throw new ConflictException("Cet email est déjà utilisé par un autre compte.");
    }
    await this.sendEmailVerificationCode(userId, newEmail);
    return { message: "Un code de vérification a été envoyé au nouvel email." };
  }

  // --------------------------------------------------------------------
  // Vérification email (lien)
  // --------------------------------------------------------------------

  async resendEmailVerification(dto: ResendEmailVerificationDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new NotFoundException("Aucun compte associé à cet email.");
    if (user.emailVerifiedAt) throw new BadRequestException("Cet email est déjà vérifié.");
    await this.sendEmailVerificationCode(user.id, dto.email);
    return { message: "Un nouveau code de vérification a été envoyé par email." };
  }

  // Code à 6 chiffres reçu par e-mail, saisi sur la page affichée juste
  // après l'inscription (ou pré-rempli par le lien du même e-mail). Même
  // logique que verifyPhone : recherche par cible (couvre aussi un
  // changement d'e-mail en cours) et nombre d'essais limité.
  async verifyEmailCode(dto: VerifyEmailCodeDto) {
    const email = dto.email.trim().toLowerCase();
    const pending = await this.prisma.otpCode.findFirst({
      where: { target: { equals: email, mode: "insensitive" }, purpose: OtpPurpose.EMAIL_VERIFICATION, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!pending) throw new BadRequestException(GENERIC_INVALID_CODE);

    const otp = await this.consumeOtp(pending.userId, OtpPurpose.EMAIL_VERIFICATION, dto.code);
    if (!otp) throw new BadRequestException(GENERIC_INVALID_CODE);

    const updated = await this.prisma.user.update({
      where: { id: otp.userId },
      data: { email: otp.target, emailVerifiedAt: new Date() },
    });
    return this.buildVerificationResult(updated);
  }

  // Ancien lien (jeton opaque) des e-mails envoyés avant le passage au code.
  async verifyEmail(dto: VerifyEmailDto) {
    const codeHash = hashCode(dto.token);
    const otp = await this.prisma.otpCode.findFirst({
      where: { purpose: OtpPurpose.EMAIL_VERIFICATION, codeHash, consumedAt: null },
    });
    if (!otp || otp.expiresAt < new Date()) {
      throw new BadRequestException("Lien invalide ou expiré.");
    }

    await this.prisma.otpCode.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() },
    });
    const updated = await this.prisma.user.update({
      where: { id: otp.userId },
      data: { email: otp.target, emailVerifiedAt: new Date() },
    });

    return this.buildVerificationResult(updated);
  }

  // --------------------------------------------------------------------
  // Connexion / session
  // --------------------------------------------------------------------

  async login(dto: LoginDto) {
    if (PHONE_REGEX.test(dto.identifier)) this.assertPhoneAuthEnabled();
    const user = await this.findByIdentifier(dto.identifier);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException(GENERIC_INVALID_CREDENTIALS);
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) throw new UnauthorizedException(GENERIC_INVALID_CREDENTIALS);

    if (!this.isFullyVerified(user)) {
      throw new ForbiddenException(
        this.phoneAuthEnabled
          ? "Compte non vérifié. Vérifiez votre email (et votre téléphone si vous l'avez renseigné) avant de vous connecter."
          : "Compte non vérifié. Saisissez le code reçu par e-mail avant de vous connecter.",
      );
    }
    this.assertAccountActive(user);

    const tokens = await this.issueTokenPair(user.id, user.isAdmin, user.adminRole);
    return { user: this.toPublicUser(user), ...tokens };
  }

  async refresh(dto: RefreshTokenDto): Promise<TokenPair> {
    const row = await this.consumeRefreshToken(dto.refreshToken);
    const user = await this.prisma.user.findUnique({ where: { id: row.userId } });
    if (!user) throw new UnauthorizedException("Session invalide.");
    this.assertAccountActive(user);
    return this.issueTokenPair(user.id, user.isAdmin, user.adminRole);
  }

  async logout(dto: RefreshTokenDto) {
    const [id, secret] = dto.refreshToken.split(".");
    if (id && secret) {
      const row = await this.prisma.refreshToken.findUnique({ where: { id } });
      if (row && !row.revokedAt && row.tokenHash === hashCode(secret)) {
        await this.prisma.refreshToken.update({
          where: { id },
          data: { revokedAt: new Date() },
        });
      }
    }
    return { success: true };
  }

  // --------------------------------------------------------------------
  // Mot de passe oublié
  // --------------------------------------------------------------------

  async forgotPassword(dto: ForgotPasswordDto) {
    if (PHONE_REGEX.test(dto.identifier)) this.assertPhoneAuthEnabled();
    const user = await this.findByIdentifier(dto.identifier);
    const byPhone = PHONE_REGEX.test(dto.identifier);
    // Quota SMS dépassé : on n'envoie rien mais on garde la réponse générique
    // (une erreur 429 révélerait que le numéro correspond à un compte).
    if (user && !(byPhone && (await this.isSmsQuotaExceeded(user.phone!)))) {
      const code = generateNumericOtp();
      const target = byPhone ? user.phone! : user.email!;
      await this.prisma.otpCode.create({
        data: {
          userId: user.id,
          purpose: OtpPurpose.PASSWORD_RESET,
          target,
          codeHash: hashCode(code),
          expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
        },
      });
      const message = `Votre code de réinitialisation KatiKati est ${code}. Il expire dans 30 minutes.`;
      if (byPhone) {
        await this.smsProvider.send(target, message);
      } else {
        await this.emailProvider.send({
          to: target,
          subject: "Réinitialisation de votre mot de passe KatiKati",
          html: `<p>${message}</p>`,
          text: message,
        });
      }
    }
    // Réponse générique dans tous les cas pour ne pas révéler l'existence d'un compte.
    return {
      message: "Si un compte existe pour cet identifiant, un code de réinitialisation a été envoyé.",
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) throw new BadRequestException(GENERIC_INVALID_CODE);

    const otp = await this.consumeOtp(user.id, OtpPurpose.PASSWORD_RESET, dto.code);
    if (!otp) throw new BadRequestException(GENERIC_INVALID_CODE);

    const passwordHash = await argon2.hash(dto.newPassword);
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await this.prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: "Mot de passe mis à jour. Reconnectez-vous." };
  }

  // --------------------------------------------------------------------
  // Google OAuth
  // --------------------------------------------------------------------

  async googleLogin(profile: GoogleProfile) {
    let user = await this.prisma.user.findUnique({ where: { googleId: profile.googleId } });

    if (!user) {
      // Nouveau lien avec Google (création ou rattachement) : soumis au seuil.
      if (!(await this.isGoogleSignupOpen())) {
        throw new ForbiddenException(GOOGLE_SIGNUP_CLOSED);
      }
      const existingByEmail = await this.prisma.user.findUnique({
        where: { email: profile.email },
      });
      if (existingByEmail) {
        user = await this.prisma.user.update({
          where: { id: existingByEmail.id },
          data: {
            googleId: profile.googleId,
            emailVerifiedAt: existingByEmail.emailVerifiedAt ?? new Date(),
          },
        });
      } else {
        user = await this.prisma.user.create({
          data: {
            googleId: profile.googleId,
            email: profile.email,
            username: await this.generateUsernameFromEmail(profile.email),
            firstName: profile.firstName,
            lastName: profile.lastName,
            avatarUrl: profile.avatarUrl,
            emailVerifiedAt: new Date(),
          },
        });
      }
    }

    this.assertAccountActive(user);
    const needsCguAcceptance = !(await this.agreementsService.hasAccepted(
      user.id,
      CguCgvType.CGU,
    ));
    const tokens = await this.issueTokenPair(user.id, user.isAdmin, user.adminRole);
    return { ...tokens, needsCguAcceptance };
  }

  // --------------------------------------------------------------------
  // Aides internes
  // --------------------------------------------------------------------

  // Chaque SMS est facturé : le throttling par IP ne suffit pas (une attaque
  // distribuée peut viser le même numéro, ou en viser beaucoup). On plafonne
  // donc aussi par numéro destinataire, en s'appuyant sur les OTP déjà émis.
  private async isSmsQuotaExceeded(phone: string): Promise<boolean> {
    const now = Date.now();
    const [lastMinute, lastHour] = await Promise.all([
      this.prisma.otpCode.count({
        where: { target: phone, createdAt: { gte: new Date(now - 60_000) } },
      }),
      this.prisma.otpCode.count({
        where: { target: phone, createdAt: { gte: new Date(now - 3_600_000) } },
      }),
    ]);
    return lastMinute >= SMS_MAX_PER_MINUTE || lastHour >= SMS_MAX_PER_HOUR;
  }

  private async sendPhoneOtp(userId: string, phone: string) {
    if (await this.isSmsQuotaExceeded(phone)) {
      throw new HttpException(
        "Trop de codes envoyés à ce numéro. Réessayez dans quelques minutes.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = generateNumericOtp();
    await this.prisma.otpCode.create({
      data: {
        userId,
        purpose: OtpPurpose.PHONE_VERIFICATION,
        target: phone,
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + PHONE_OTP_TTL_MS),
      },
    });
    await this.smsProvider.send(
      phone,
      `Votre code de vérification KatiKati est ${code}. Il expire dans 10 minutes.`,
    );
  }

  private async sendEmailVerificationCode(userId: string, email: string) {
    const code = generateNumericOtp();
    await this.prisma.otpCode.create({
      data: {
        userId,
        purpose: OtpPurpose.EMAIL_VERIFICATION,
        target: email,
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });
    // Le lien pré-remplit la page de saisie avec ce même code : il ne donne
    // pas plus de droits que le code lui-même (même limite d'essais).
    const link = `${this.config.get<string>("webAppUrl")}/verification-email?email=${encodeURIComponent(email)}&code=${code}`;
    await this.emailProvider.send({
      to: email,
      subject: `${code} est votre code de vérification KatiKati`,
      html: `<p>Bonjour,</p>
<p>Voici votre code de vérification KatiKati :</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:16px 0">${code}</p>
<p>Saisissez-le sur la page de vérification, ou cliquez sur ce lien : <a href="${link}">vérifier mon adresse e-mail</a>.</p>
<p>Ce code est valable 24 heures. Si vous n'avez pas créé de compte KatiKati, ignorez ce message.</p>`,
      text: `Votre code de vérification KatiKati : ${code}

Ou cliquez sur ce lien : ${link}

Ce code est valable 24 heures.`,
    });
  }

  private async consumeOtp(userId: string, purpose: OtpPurpose, submittedCode: string) {
    const otp = await this.prisma.otpCode.findFirst({
      where: { userId, purpose, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!otp || otp.expiresAt < new Date() || otp.attempts >= MAX_OTP_ATTEMPTS) {
      return null;
    }
    if (otp.codeHash !== hashCode(submittedCode)) {
      await this.prisma.otpCode.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      return null;
    }
    await this.prisma.otpCode.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() },
    });
    return otp;
  }

  private async consumeRefreshToken(refreshToken: string) {
    const [id, secret] = refreshToken.split(".");
    if (!id || !secret) throw new UnauthorizedException("Session invalide.");

    const row = await this.prisma.refreshToken.findUnique({ where: { id } });
    if (!row || row.revokedAt || row.expiresAt < new Date() || row.tokenHash !== hashCode(secret)) {
      throw new UnauthorizedException("Session invalide.");
    }
    // Rotation : le refresh token consommé est immédiatement révoqué.
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return row;
  }

  private async issueTokenPair(
    userId: string,
    isAdmin: boolean,
    adminRole: AdminRole | null,
  ): Promise<TokenPair> {
    const accessToken = this.jwtService.sign(
      { sub: userId, isAdmin, adminRole },
      {
        secret: this.config.get<string>("jwt.accessSecret"),
        expiresIn: this.config.get<string>("jwt.accessExpiresIn"),
      },
    );

    const refreshSecret = generateRefreshTokenSecret();
    const refreshExpiresIn = this.config.get<string>("jwt.refreshExpiresIn")!;
    const row = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashCode(refreshSecret),
        expiresAt: new Date(Date.now() + parseDurationMs(refreshExpiresIn)),
      },
    });

    return { accessToken, refreshToken: `${row.id}.${refreshSecret}` };
  }

  // Identifiant de connexion : numéro (+221...), e-mail (contient « @ ») ou
  // nom d'utilisateur (insensible à la casse, stocké en minuscules).
  private async findByIdentifier(identifier: string): Promise<User | null> {
    const value = identifier.trim();
    if (PHONE_REGEX.test(value)) {
      return this.prisma.user.findUnique({ where: { phone: value } });
    }
    if (value.includes("@")) {
      return this.prisma.user.findFirst({ where: { email: { equals: value, mode: "insensitive" } } });
    }
    return this.prisma.user.findUnique({ where: { username: normalizeUsername(value) } });
  }

  // L'email vérifié est exigé de tous (canal des notifications) ; le
  // téléphone, facultatif, doit être vérifié s'il est renseigné — sauf si le
  // téléphone est désactivé (aucun code SMS ne pourrait alors être reçu).
  private isFullyVerified(user: User): boolean {
    const phoneOk = !this.phoneAuthEnabled || !user.phone || !!user.phoneVerifiedAt;
    const emailOk = !!user.email && !!user.emailVerifiedAt;
    return phoneOk && emailOk;
  }

  private assertAccountActive(user: User) {
    if (user.accountStatus === AccountStatus.BANNED) {
      throw new ForbiddenException("Ce compte a été banni.");
    }
    if (user.accountStatus === AccountStatus.SUSPENDED) {
      throw new ForbiddenException("Ce compte est actuellement suspendu.");
    }
  }

  private toPublicUser(user: User) {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser;
  }

  private async buildVerificationResult(user: User) {
    if (!this.isFullyVerified(user)) {
      return {
        verified: true,
        fullyVerified: false,
        message: user.emailVerifiedAt
          ? "Email vérifié. Validez maintenant le code reçu par SMS pour activer votre compte."
          : "Numéro vérifié. Saisissez maintenant le code reçu par e-mail pour activer votre compte.",
      };
    }
    const tokens = await this.issueTokenPair(user.id, user.isAdmin, user.adminRole);
    await this.notifications.enqueue(user.id, {
      template: "account_verified",
      subject: "Bienvenue sur KatiKati !",
      text: "Votre compte est vérifié. Vous pouvez désormais acheter et vendre en toute confiance sur KatiKati.",
    });
    return { verified: true, fullyVerified: true, user: this.toPublicUser(user), ...tokens };
  }
}
