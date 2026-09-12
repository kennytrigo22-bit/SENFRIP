// Où envoyer la personne juste après une connexion réussie (cookies de
// session déjà posés) : les comptes admin/vendeur atterrissent sur leur
// tableau de bord (paramètres/vente), un compte client classique atterrit
// directement sur le catalogue — il n'a rien à faire sur une page de
// paramètres vide.
export async function getPostLoginRedirectPath(): Promise<string> {
  try {
    const res = await fetch("/api/proxy/users/me");
    if (!res.ok) return "/";
    const me = await res.json();
    return me.isAdmin || me.vendorProfile ? "/dashboard" : "/";
  } catch {
    return "/";
  }
}
