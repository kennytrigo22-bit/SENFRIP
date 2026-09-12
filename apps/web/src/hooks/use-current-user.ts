"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { apiProxy } from "@/lib/api";

interface CurrentUser {
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  isAdmin: boolean;
  adminRole: "GESTIONNAIRE" | "SUPER_ADMIN" | null;
}

export function useCurrentUser() {
  const pathname = usePathname();
  const [user, setUser] = useState<CurrentUser | null>(null);

  // Recharge à chaque changement de page (pas seulement au montage) : sinon
  // un avatar ou un prénom modifié sur /profil reste affiché tel qu'avant
  // dans l'en-tête tant que le composant ne remonte pas.
  useEffect(() => {
    apiProxy("/users/me")
      .then(setUser)
      .catch(() => setUser(null));
  }, [pathname]);

  return user;
}
