export const OAUTH_STATE_COOKIE = "katikati_oauth_state";
// Couvre /api/auth/google (où le cookie est posé) et /api/auth/google/callback
// (où il est lu) — un préfixe de chemin suffit, les navigateurs matchent par
// segment.
export const OAUTH_STATE_COOKIE_PATH = "/api/auth/google";
