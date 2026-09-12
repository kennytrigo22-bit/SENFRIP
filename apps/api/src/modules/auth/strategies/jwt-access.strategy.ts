import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ConfigService } from "@nestjs/config";
import { ExtractJwt, Strategy } from "passport-jwt";
import type { AdminRole } from "@prisma/client";
import { AuthenticatedUser } from "../../../common/decorators/current-user.decorator";

interface AccessTokenPayload {
  sub: string;
  isAdmin: boolean;
  adminRole?: AdminRole | null;
}

@Injectable()
export class JwtAccessStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>("jwt.accessSecret")!,
    });
  }

  validate(payload: AccessTokenPayload): AuthenticatedUser {
    return { id: payload.sub, isAdmin: payload.isAdmin, adminRole: payload.adminRole ?? null };
  }
}
