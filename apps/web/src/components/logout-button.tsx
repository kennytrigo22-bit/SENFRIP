"use client";

import { LogOut } from "lucide-react";

export function LogoutButton() {
  async function handleLogout() {
    await fetch("/api/session", { method: "DELETE" });
    // Rechargement complet : les composants persistants (avatar, panier,
    // notifications...) gardent sinon en mémoire les données de la session
    // qui vient de se terminer tant qu'ils ne remontent pas.
    window.location.href = "/connexion";
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      aria-label="Déconnexion"
      className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-700"
    >
      <LogOut size={18} strokeWidth={2} />
    </button>
  );
}
