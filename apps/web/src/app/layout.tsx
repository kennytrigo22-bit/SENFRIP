import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import "../styles/globals.css";
import { Header } from "@/components/header";
import { BottomNav } from "@/components/bottom-nav";
import { ThemeProvider } from "@/components/theme-provider";
import { PageShell } from "@/components/page-shell";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-cookies";

// Police auto-hébergée (fichier variable dans src/fonts) plutôt que
// next/font/google : évite toute dépendance réseau au démarrage — le
// téléchargement via Google Fonts échoue dans certains environnements
// (proxy/certificat TLS) et fait silencieusement retomber sur la police
// système, ce qui ne doit jamais arriver pour la charte KatiKati.
const hankenGrotesk = localFont({
  src: "../fonts/HankenGrotesk-Variable.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KatiKati — Le carrefour de la seconde main",
  description:
    "Achetez et vendez vêtements, meubles, électronique et tout objet de seconde main partout au Sénégal.",
  icons: { icon: "/logo-katikati-icon.png", apple: "/logo-katikati-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f5" },
    { media: "(prefers-color-scheme: dark)", color: "#131313" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // L'état de connexion est déterminé ici, côté serveur, à partir des cookies
  // httpOnly — et non par un appel client. Sans ça, l'en-tête montrait à un
  // visiteur anonyme les icônes messagerie, notifications et profil, qui ne
  // mènent qu'à des pages inaccessibles.
  //
  // Même règle que le proxy : une session existe tant qu'il reste au moins un
  // des deux jetons (un access token expiré est renouvelé par le refresh).
  const cookieStore = await cookies();
  const isAuthenticated =
    Boolean(cookieStore.get(ACCESS_COOKIE)?.value) || Boolean(cookieStore.get(REFRESH_COOKIE)?.value);

  return (
    <html lang="fr" className={hankenGrotesk.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <AnalyticsTracker />
          <Header isAuthenticated={isAuthenticated} />
          <PageShell>{children}</PageShell>
          <BottomNav isAuthenticated={isAuthenticated} />
          <CookieConsentBanner />
        </ThemeProvider>
      </body>
    </html>
  );
}
