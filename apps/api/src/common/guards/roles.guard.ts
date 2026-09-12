import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AppRole, ROLES_KEY } from "../decorators/roles.decorator";
import { AuthenticatedUser } from "../decorators/current-user.decorator";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<AppRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const user: AuthenticatedUser = context.switchToHttp().getRequest().user;
    if (requiredRoles.includes("ADMIN") && !user?.isAdmin) {
      throw new ForbiddenException("Accès réservé aux administrateurs.");
    }
    if (requiredRoles.includes("SUPER_ADMIN")) {
      // Un compte admin créé avant l'introduction des niveaux d'accès
      // (adminRole=null) reste traité comme super admin, non restreint.
      const isSuperAdmin = user?.isAdmin && (user.adminRole === "SUPER_ADMIN" || !user.adminRole);
      if (!isSuperAdmin) {
        throw new ForbiddenException("Accès réservé au super administrateur.");
      }
    }
    return true;
  }
}
