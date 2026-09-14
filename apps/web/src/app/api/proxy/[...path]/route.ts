import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_MAX_AGE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_MAX_AGE,
} from "@/lib/auth-cookies";

// Proxy authentifié entre le web et l'API : lit les tokens depuis les cookies
// httpOnly (jamais exposés au JavaScript client) et les rejoue vers l'API
// NestJS avec l'en-tête Authorization. Rafraîchit automatiquement la session
// si l'access token a expiré.
const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Le refresh token est à usage unique côté API (rotation) : si une page déclenche
// plusieurs appels /api/proxy en parallèle au moment où l'access token vient
// d'expirer, chacun tente de rafraîchir avec le même refresh token — un seul
// appel réseau doit réellement consommer ce token, les autres doivent réutiliser
// son résultat. Un simple verrou "tant que la promesse est en vol" ne suffit pas :
// des requêtes arrivent parfois juste APRÈS que le rafraîchissement a déjà abouti
// (round-trip déjà terminé) mais en présentant quand même l'ancien token — sans
// cache, elles retenteraient un rafraîchissement avec un token déjà révoqué et
// déclencheraient à tort une déconnexion ("Session expirée.") alors que la
// session est en réalité valide. On garde donc le résultat en cache quelques
// secondes après résolution, le temps que tout un lot de requêtes concurrentes
// se termine.
const REFRESH_CACHE_TTL_MS = 30_000;
const refreshCache = new Map<
  string,
  { promise: Promise<{ accessToken: string; refreshToken: string } | null>; expiresAt: number }
>();

function pruneRefreshCache() {
  const now = Date.now();
  for (const [key, entry] of refreshCache) {
    if (entry.expiresAt < now) refreshCache.delete(key);
  }
}

async function refreshTokens(refreshToken: string) {
  pruneRefreshCache();
  const cached = refreshCache.get(refreshToken);
  if (cached) return cached.promise;

  const promise = (async () => {
    const res = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { accessToken: string; refreshToken: string };
  })();

  refreshCache.set(refreshToken, { promise, expiresAt: Date.now() + REFRESH_CACHE_TTL_MS });
  return promise;
}

async function forward(req: NextRequest, path: string[], accessToken: string) {
  const search = req.nextUrl.search;
  const contentType = req.headers.get("content-type");
  // Le contenu binaire (upload multipart) doit être relayé en octets bruts —
  // passer par .text() corromprait les fichiers. Le Content-Type d'origine
  // (avec sa boundary multipart) est conservé tel quel.
  const isMultipart = contentType?.startsWith("multipart/form-data");
  const body = ["GET", "HEAD"].includes(req.method)
    ? undefined
    : isMultipart
      ? await req.arrayBuffer()
      : await req.text();

  return fetch(`${API_URL}/api/${path.join("/")}${search}`, {
    method: req.method,
    headers: {
      "Content-Type": contentType ?? "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body,
  });
}

// Tout ce qui transite par ce proxy a ete recupere avec le jeton d'un
// utilisateur precis. Sans directive explicite, un navigateur peut appliquer
// une mise en cache heuristique et resservir la reponse d'un compte apres un
// changement de session : on impose donc "no-store" par defaut.
//
// Quand l'API autorise explicitement un cache (donnees de reference,
// catalogue), on relaie sa directive mais en retrogradant systematiquement
// "public" en "private" : la reponse a beau etre cacheable, elle a ete
// obtenue sous une identite et ne doit jamais atterrir dans un cache partage.
function relayedCacheControl(apiRes: Response): string {
  const directive = apiRes.headers.get("cache-control");
  if (!directive) return "private, no-store";
  return directive.replace(/public/g, "private");
}

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  // Le chemin relayé est concaténé tel quel derrière `${API_URL}/api/` :
  // on refuse tout segment de remontée pour qu'une requête forgée ne puisse
  // pas viser une route hors du préfixe /api de l'API.
  if (path.some((segment) => segment === ".." || segment === ".")) {
    return NextResponse.json({ message: "Chemin invalide." }, { status: 400 });
  }
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return NextResponse.json({ message: "Non authentifié." }, { status: 401 });
  }

  let apiRes = accessToken ? await forward(req, path, accessToken) : undefined;

  if ((!apiRes || apiRes.status === 401) && refreshToken) {
    const refreshed = await refreshTokens(refreshToken);
    if (!refreshed) {
      cookieStore.delete(ACCESS_COOKIE);
      cookieStore.delete(REFRESH_COOKIE);
      return NextResponse.json({ message: "Session expirée." }, { status: 401 });
    }
    accessToken = refreshed.accessToken;
    cookieStore.set(ACCESS_COOKIE, refreshed.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ACCESS_COOKIE_MAX_AGE,
    });
    cookieStore.set(REFRESH_COOKIE, refreshed.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_COOKIE_MAX_AGE,
    });
    apiRes = await forward(req, path, accessToken);
  }

  if (!apiRes) {
    return NextResponse.json({ message: "Non authentifié." }, { status: 401 });
  }

  const responseContentType = apiRes.headers.get("content-type") ?? "";
  // Les téléchargements de fichiers (rapports Excel/PDF) doivent être relayés
  // en octets bruts — passer par .text() corromprait le binaire. On ne force
  // le JSON que pour les réponses qui le sont réellement.
  if (!responseContentType.includes("application/json")) {
    const buffer = await apiRes.arrayBuffer();
    const headers: Record<string, string> = {
      "Content-Type": responseContentType || "application/octet-stream",
      "Cache-Control": relayedCacheControl(apiRes),
    };
    const disposition = apiRes.headers.get("content-disposition");
    if (disposition) headers["Content-Disposition"] = disposition;
    return new NextResponse(buffer, { status: apiRes.status, headers });
  }

  const data = await apiRes.text();
  return new NextResponse(data, {
    status: apiRes.status,
    headers: { "Content-Type": "application/json", "Cache-Control": relayedCacheControl(apiRes) },
  });
}

export {
  handle as GET,
  handle as POST,
  handle as PATCH,
  handle as PUT,
  handle as DELETE,
};
