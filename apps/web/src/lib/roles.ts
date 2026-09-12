interface RoleFields {
  isAdmin?: boolean;
  adminRole?: "GESTIONNAIRE" | "SUPER_ADMIN" | null;
}

// Un compte admin créé avant l'introduction des niveaux d'accès
// (adminRole=null) reste traité comme super admin — même logique que côté API.
export function isSuperAdmin(user: RoleFields | null | undefined): boolean {
  if (!user?.isAdmin) return false;
  return user.adminRole === "SUPER_ADMIN" || !user.adminRole;
}

export function isGestionnaire(user: RoleFields | null | undefined): boolean {
  return !!user?.isAdmin && user.adminRole === "GESTIONNAIRE";
}
