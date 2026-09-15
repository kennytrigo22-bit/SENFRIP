"use client";

// Filet de sécurité racine : capture toute erreur non gérée par un
// error.tsx plus spécifique. Doit fournir son propre <html>/<body> — il
// remplace entièrement le layout racine quand il se déclenche.
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif" }}>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            padding: "1.5rem",
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Une erreur est survenue</h1>
          <p style={{ color: "#666" }}>Veuillez réessayer ou revenir à l&apos;accueil.</p>
          <button
            onClick={() => reset()}
            style={{
              padding: "0.6rem 1.2rem",
              borderRadius: "999px",
              border: "none",
              background: "#fe9f02",
              color: "#03120c",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
