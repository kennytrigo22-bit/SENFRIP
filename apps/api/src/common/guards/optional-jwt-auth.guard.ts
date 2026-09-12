import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

// Comme JwtAuthGuard, mais ne bloque jamais la requête : un token absent ou
// invalide laisse simplement `req.user` indéfini au lieu de renvoyer 401 —
// utilisé sur les endpoints publics qui personnalisent leur réponse quand un
// utilisateur connecté est présent (ex. masquage des utilisateurs bloqués
// dans le catalogue), sans exiger d'authentification pour les visiteurs.
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<TUser = unknown>(_err: unknown, user: TUser): TUser {
    return user;
  }
}
