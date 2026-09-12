import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ConfigService } from "@nestjs/config";
import { Profile, Strategy, VerifyCallback } from "passport-google-oauth20";

export interface GoogleProfile {
  googleId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
}

// Nécessite GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET configurés dans .env pour
// fonctionner réellement (voir README). Des valeurs par défaut permettent à
// l'application de démarrer même sans ces identifiants encore obtenus.
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>("google.clientId") || "not-configured",
      clientSecret: config.get<string>("google.clientSecret") || "not-configured",
      callbackURL: config.get<string>("google.callbackUrl"),
      scope: ["email", "profile"],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error("Impossible de récupérer l'email du compte Google."), undefined);
      return;
    }
    const googleProfile: GoogleProfile = {
      googleId: profile.id,
      email,
      firstName: profile.name?.givenName,
      lastName: profile.name?.familyName,
      avatarUrl: profile.photos?.[0]?.value,
    };
    done(null, googleProfile);
  }
}
