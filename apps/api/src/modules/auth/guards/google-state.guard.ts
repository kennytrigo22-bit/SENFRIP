import { BadRequestException, CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Request, Response } from "express";
import { OAUTH_STATE_COOKIE, OAUTH_STATE_COOKIE_PATH } from "./google-oauth-state.constants";

// Doit s'exécuter AVANT GoogleAuthGuard sur la route de callback : vérifie
// que le `state` renvoyé par Google correspond au cookie posé au départ du
// flow (voir GoogleAuthGuard), à usage unique (supprimé quel que soit le
// résultat).
@Injectable()
export class GoogleStateGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    const cookieState = req.cookies?.[OAUTH_STATE_COOKIE];
    const queryState = typeof req.query.state === "string" ? req.query.state : undefined;
    res.clearCookie(OAUTH_STATE_COOKIE, { path: OAUTH_STATE_COOKIE_PATH });

    if (!cookieState || !queryState || cookieState !== queryState) {
      throw new BadRequestException("Session de connexion Google invalide ou expirée. Réessayez.");
    }
    return true;
  }
}
