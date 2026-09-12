export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function handle(res: Response) {
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(" ")
      : (data?.message ?? "Une erreur est survenue.");
    throw new ApiError(message, res.status);
  }
  return data;
}

// Appelle directement l'API publique (endpoints sans authentification :
// inscription, connexion, vérification...).
export async function apiPublic(path: string, options: RequestInit = {}) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  return handle(res);
}

// Appelle l'API via le proxy authentifié côté serveur Next.js (cookies
// httpOnly, jamais de token exposé au JavaScript client).
export async function apiProxy(path: string, options: RequestInit = {}) {
  // Pour un FormData (upload de fichiers), laisser le navigateur poser son
  // propre Content-Type (avec la boundary multipart) plutôt que le forcer.
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`/api/proxy${path}`, {
    ...options,
    headers: isFormData ? options.headers : { "Content-Type": "application/json", ...options.headers },
  });

  // Le proxy distingue deux 401 différents : "Non authentifié" (visiteur
  // jamais connecté — ex. le header qui vérifie le panier d'un invité, ne
  // doit rien déclencher) vs "Session expirée" (avait une session, le
  // refresh token est mort — c'est le seul cas où l'utilisateur doit être
  // rebasculé vers la connexion au lieu de rester bloqué sur une page qui
  // ne lui affiche qu'un message d'erreur inerte, même après un rechargement
  // manuel).
  if (res.status === 401 && typeof window !== "undefined") {
    const text = await res.clone().text();
    const message = text ? JSON.parse(text)?.message : null;
    if (message === "Session expirée.") {
      window.location.href = "/connexion";
      return new Promise(() => {}); // la navigation est en cours, ne jamais résoudre
    }
  }

  return handle(res);
}
