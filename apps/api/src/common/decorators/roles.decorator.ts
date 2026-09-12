import { SetMetadata } from "@nestjs/common";

// ADMIN = accessible aux deux niveaux back-office (gestionnaire + super admin).
// SUPER_ADMIN = réservé au niveau super admin (utilisateurs, paramètres
// système, sanctions vendeurs, configuration catalogue/promo/légal,
// analytics comportementales...).
export type AppRole = "ADMIN" | "SUPER_ADMIN";

export const ROLES_KEY = "roles";
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);
