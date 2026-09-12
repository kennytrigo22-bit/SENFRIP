import { ExecutionContext, Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { Response } from "express";
import { randomBytes } from "crypto";
import { OAUTH_STATE_COOKIE, OAUTH_STATE_COOKIE_PATH } from "./google-oauth-state.constants";

// passport-google-oauth20 ne génère/valide un paramètre `state` anti-CSRF que
// s'il dispose d'une session Express — cette API est stateless (JWT only),
// donc sans ce guard, l'étape OAuth Google n'aurait aucune protection contre
// le "login CSRF" (un attaquant forge un lien de callback avec SON propre
// code d'autorisation pour connecter la victime à son compte à son insu).
// On implémente donc l'état nous-mêmes, via un cookie httpOnly à courte
// durée de vie comparé manuellement dans GoogleStateGuard sur le callback.
@Injectable()
export class GoogleAuthGuard extends AuthGuard("google") {
  getAuthenticateOptions(context: ExecutionContext) {
    const res = context.switchToHttp().getResponse<Response>();
    const state = randomBytes(24).toString("hex");
    res.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 5 * 60 * 1000,
      path: OAUTH_STATE_COOKIE_PATH,
    });
    return { state };
  }
}
