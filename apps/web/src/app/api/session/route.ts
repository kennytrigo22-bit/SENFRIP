import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_MAX_AGE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_MAX_AGE,
} from "@/lib/auth-cookies";

// Une requête cross-site vers cette route (form POST ou fetch text/plain
// depuis un autre site, sans préflight CORS) pourrait sinon connecter la
// victime au compte de l'attaquant (login CSRF) en lui faisant poser les
// tokens de l'attaquant dans ses propres cookies httpOnly.
//
// On compare l'HÔTE de la page d'origine à celui demandé par le navigateur.
// Derrière le reverse proxy (Caddy), `req.nextUrl.origin` vaut l'adresse
// interne du conteneur (http://0.0.0.0:3000) et ne correspond jamais à
// https://<domaine> : il faut lire l'hôte transmis par le proxy
// (X-Forwarded-Host, sinon Host, que Caddy conserve). Le site n'est joignable
// que via ce proxy (port publié sur 127.0.0.1), ces en-têtes sont donc fiables.
function requestHost(req: NextRequest): string {
  return (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host).split(",")[0].trim();
}

function isSameOrigin(req: NextRequest): boolean {
  const source = req.headers.get("origin") ?? req.headers.get("referer");
  if (!source) return false;
  try {
    return new URL(source).host === requestHost(req);
  } catch {
    return false;
  }
}

// Stocke les tokens émis par l'API dans des cookies httpOnly côté web, pour
// que le JavaScript client n'y ait jamais directement accès (§8.2).
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ message: "Origine de la requête invalide." }, { status: 403 });
  }

  const { accessToken, refreshToken } = await req.json();
  if (!accessToken || !refreshToken) {
    return NextResponse.json({ message: "Tokens manquants." }, { status: 400 });
  }

  const cookieStore = await cookies();
  const secure = process.env.NODE_ENV === "production";

  cookieStore.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_COOKIE_MAX_AGE,
  });
  cookieStore.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: REFRESH_COOKIE_MAX_AGE,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;

  if (refreshToken) {
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // best-effort : on efface les cookies locaux même si l'appel échoue
    }
  }

  cookieStore.delete(ACCESS_COOKIE);
  cookieStore.delete(REFRESH_COOKIE);
  return NextResponse.json({ ok: true });
}
