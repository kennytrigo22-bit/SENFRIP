// Règles du nom d'utilisateur, partagées par l'API (validation) et le site
// (aide à la saisie). Stocké en minuscules : « Awa_Diop » et « awa_diop »
// désignent le même compte, et il n'est jamais modifiable par l'utilisateur.
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;

// Commence par une lettre ou un chiffre ; ensuite lettres, chiffres, point,
// tiret ou tiret bas. Jamais de « @ » : c'est ce qui le distingue d'un e-mail
// dans le champ de connexion.
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,19}$/;

// Noms qui pourraient faire croire à un compte officiel de la plateforme.
export const RESERVED_USERNAMES = [
  "admin",
  "administrateur",
  "katikati",
  "katy",
  "support",
  "moderateur",
  "moderation",
  "contact",
  "aide",
  "help",
  "root",
  "system",
  "systeme",
  "noreply",
  "no-reply",
];

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

// Message d'erreur en français, ou null si le nom est valide.
export function usernameError(value: string): string | null {
  const username = normalizeUsername(value);
  if (username.length < USERNAME_MIN_LENGTH || username.length > USERNAME_MAX_LENGTH) {
    return `Le nom d'utilisateur doit contenir entre ${USERNAME_MIN_LENGTH} et ${USERNAME_MAX_LENGTH} caractères.`;
  }
  if (!USERNAME_PATTERN.test(username)) {
    return "Le nom d'utilisateur ne peut contenir que des lettres, des chiffres, « . », « _ » ou « - », et doit commencer par une lettre ou un chiffre.";
  }
  if (RESERVED_USERNAMES.includes(username)) {
    return "Ce nom d'utilisateur est réservé, choisissez-en un autre.";
  }
  return null;
}
