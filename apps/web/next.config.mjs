const isDev = process.env.NODE_ENV !== "production";

// Origine du stockage photos (MinIO en local / S3 en prod), pour autoriser les
// <img src> qui pointent dessus sans ouvrir la CSP à n'importe quelle source.
const photosOrigin = (() => {
  try {
    return new URL(process.env.S3_PUBLIC_BASE_URL ?? "http://localhost:9000").origin;
  } catch {
    return "http://localhost:9000";
  }
})();

const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").origin;
  } catch {
    return "http://localhost:4000";
  }
})();

const csp = [
  "default-src 'self'",
  // 'unsafe-eval' n'est nécessaire qu'en dev (webpack HMR / Fast Refresh) —
  // jamais servi en production.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${photosOrigin}`,
  `connect-src 'self' ${apiOrigin} ${isDev ? "ws:" : ""}`,
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // La note vocale (support/tickets) a besoin du micro sur notre propre
  // origine — seul (self) est autorisé, jamais les iframes tierces.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

if (!isDev) {
  // HSTS n'a d'effet que servi sur une réponse HTTPS — les navigateurs
  // l'ignorent silencieusement en HTTP, donc on ne le pose qu'en prod pour
  // éviter toute confusion en dev local.
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@katikati/shared"],
  // Contourne un bug connu du pool de workers de génération statique de
  // Next.js 15.5.x (race condition intermittente : "Cannot read properties
  // of null (reading 'useContext')" sur une page aléatoire à chaque build,
  // dans un monorepo pnpm avec un layout racine fournissant un contexte
  // React). La génération séquentielle (1 worker) est stable ; sans impact
  // sur les temps de réponse runtime, seulement sur la durée du build.
  experimental: {
    cpus: 1,
  },
  // Build Docker optimisé : n'embarque que les fichiers nécessaires à
  // l'exécution (server.js autonome), au lieu de node_modules complet.
  output: "standalone",
  // Retire l'en-tête "X-Powered-By: Next.js" qui fingerprint inutilement la
  // stack technique auprès d'un attaquant.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: photosOrigin.startsWith("https") ? "https" : "http", hostname: new URL(photosOrigin).hostname, port: new URL(photosOrigin).port || undefined },
      ...(isDev ? [{ protocol: "http", hostname: "localhost" }] : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
