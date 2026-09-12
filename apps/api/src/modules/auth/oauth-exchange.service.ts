import { Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";

interface ExchangePayload {
  accessToken: string;
  refreshToken: string;
  needsCguAcceptance: boolean;
}

const CODE_TTL_MS = 60_000;

// Échange à usage unique pour le callback OAuth (§8.2) : plutôt que de
// transmettre les tokens JWT directement dans l'URL de redirection (fragment
// ou query string), le callback génère un code opaque à courte durée de vie,
// que le front échange immédiatement contre les vrais tokens via un appel
// serveur-à-serveur. Le code seul, s'il fuitait (historique navigateur, logs
// de proxy, referrer), ne permet pas de se connecter au compte.
@Injectable()
export class OAuthExchangeService {
  private readonly codes = new Map<string, { payload: ExchangePayload; expiresAt: number }>();

  issue(payload: ExchangePayload): string {
    this.sweepExpired();
    const code = randomBytes(32).toString("hex");
    this.codes.set(code, { payload, expiresAt: Date.now() + CODE_TTL_MS });
    return code;
  }

  consume(code: string): ExchangePayload | null {
    const entry = this.codes.get(code);
    this.codes.delete(code);
    if (!entry || entry.expiresAt < Date.now()) return null;
    return entry.payload;
  }

  private sweepExpired() {
    const now = Date.now();
    for (const [code, entry] of this.codes) {
      if (entry.expiresAt < now) this.codes.delete(code);
    }
  }
}
