"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { GoogleIcon } from "@/components/google-icon";
import { cn } from "@/lib/utils";
import { apiPublic, ApiError } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";

type Method = "phone" | "email";

export default function ConnexionPage() {
  const [method, setMethod] = useState<Method>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const identifier = method === "phone" ? `+221${phone.replace(/^0+/, "")}` : email;
      const result = await apiPublic("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      await fetch("/api/session", {
        method: "POST",
        body: JSON.stringify({
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
        }),
      });
      // Rechargement complet (pas router.push) : sinon les composants
      // persistants (en-tête, avatar, panier...) gardent en mémoire les
      // données de l'utilisateur précédent tant qu'ils ne sont pas
      // remontés, et Next.js peut aussi resservir une page mise en cache
      // pour l'ancienne session.
      window.location.href = await getPostLoginRedirectPath();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  return (
    <AuthShell
      title="Bon retour parmi nous !"
      subtitle="Connectez-vous pour continuer vos achats et ventes."
      image="/marketing/auth-connexion.jpg"
    >
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        <div className="mb-5 flex border-b border-border">
          <button
            type="button"
            onClick={() => setMethod("phone")}
            className={cn(
              "flex-1 pb-3 text-center text-sm font-bold transition-colors",
              method === "phone" ? "border-b-2 border-brand-600 text-brand-600" : "text-muted",
            )}
          >
            Numéro de téléphone
          </button>
          <button
            type="button"
            onClick={() => setMethod("email")}
            className={cn(
              "flex-1 pb-3 text-center text-sm font-bold transition-colors",
              method === "email" ? "border-b-2 border-brand-600 text-brand-600" : "text-muted",
            )}
          >
            E-mail
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {method === "phone" ? (
            <div>
              <Label htmlFor="phone">Numéro de téléphone</Label>
              <div className="flex h-12 items-center overflow-hidden rounded-lg border border-border bg-surface-soft focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600">
                <span className="flex h-full items-center gap-1.5 border-r border-border px-3 text-sm font-medium text-muted">
                  🇸🇳 +221
                </span>
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="77 123 45 67"
                  required
                  className="h-full flex-1 bg-transparent px-3 text-sm text-ink placeholder:text-muted focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div>
              <Label htmlFor="email">Adresse e-mail</Label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@email.com"
                required
                className="h-12 w-full rounded-lg border border-border bg-surface-soft px-4 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="mb-0">
                Mot de passe
              </Label>
              <Link href="/mot-de-passe-oublie" className="mb-1.5 text-xs font-semibold text-brand-600">
                Mot de passe oublié ?
              </Link>
            </div>
            <div className="relative flex h-12 items-center rounded-lg border border-border bg-surface-soft focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-full flex-1 bg-transparent px-4 text-sm text-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="flex h-full items-center px-3 text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff size={18} strokeWidth={2} /> : <Eye size={18} strokeWidth={2} />}
              </button>
            </div>
          </div>

          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={loading}>
            Se connecter
            {!loading && <LogIn size={18} strokeWidth={2} />}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs font-semibold text-muted">OU</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <a
          href={`${apiUrl}/api/auth/google`}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-border bg-surface text-sm font-semibold text-ink hover:bg-surface-soft"
        >
          <GoogleIcon size={18} />
          Continuer avec Google
        </a>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Pas encore de compte ?{" "}
        <Link href="/inscription" className="font-bold text-brand-600">
          S&apos;inscrire
        </Link>
      </p>
    </AuthShell>
  );
}
