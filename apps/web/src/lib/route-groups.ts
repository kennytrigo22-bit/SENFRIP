// Pages d'authentification : écran autonome, sans header ni barre de
// navigation du site (la maquette Stitch montre ces pages comme un flux
// séparé, pas comme une page de l'app avec sa coquille habituelle).
export const AUTH_PREFIXES = [
  "/connexion",
  "/inscription",
  "/verification",
  "/verification-email",
  "/mot-de-passe-oublie",
  "/auth",
];

// Seul /admin garde sa coquille dédiée (sidebar back-office). Les pages
// vendeur (/vendeur/*) font partie du site normal — même en-tête et même
// barre de navigation que le reste de la marketplace, juste avec plus de
// contenu (tableau de bord, articles, ventes...).
export const BACK_OFFICE_PREFIXES = ["/admin"];
