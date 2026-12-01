"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { PhoneField } from "@/components/phone-field";
import { GoogleIcon } from "@/components/google-icon";
import { cn } from "@/lib/utils";
import { usePhoneAuthEnabled } from "@/components/site-content-provider";
import { apiPublic, ApiError } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";
import { mergeGuestCartIntoAccount } from "@/lib/guest-cart";

type Method = "phone" | "email";

export default function ConnexionPage() {
  const phoneAuth = usePhoneAuthEnabled();
  const [methodChoice, setMethod] = useState<Method>("phone");
  // Téléphone désactivé dans l'admin : e-mail uniquement.
  const method: Method = phoneAuth ? methodChoice : "email";
  const [phone, setPhone] = useState("+221");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Compte créé mais pas encore vérifié : on propose de renvoyer le lien
  // (e-mail) ou de saisir le code (SMS) plutôt que de laisser bloqué.
  const [unverified, setUnverified] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  // Retour de Google avec un refus (voir AuthController.googleCallback).
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("erreur");
    if (reason === "google-complet") {
      setError(
        "Les inscriptions avec Google sont momentanément fermées. Créez votre compte avec votre adresse e-mail.",
      );
    } else if (reason === "compte-bloque") {
      setError("Ce compte est suspendu ou banni. Contactez le support si vous pensez qu'il s'agit d'une erreur.");
    }
  }, []);

  async function resendEmailLink() {
    setResending(true);
    setResendInfo(null);
    try {
      const result = await apiPublic("/auth/resend-email-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setResendInfo(result.message);
      window.location.href = `/verification-email?email=${encodeURIComponent(email)}`;
    } catch (err) {
      setResendInfo(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverified(false);
    setResendInfo(null);
    setLoading(true);
    try {
      const identifier = method === "phone" ? phone.trim() : email;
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
      // Le panier constitué avant la connexion rejoint le compte, sinon il
      // serait silencieusement perdu au moment précis où la personne accepte
      // de s'identifier POUR commander.
      await mergeGuestCartIntoAccount();

      // `?next=` l'emporte sur la destination par défaut : quelqu'un envoyé
      // ici depuis son panier doit y revenir, pas atterrir sur le catalogue.
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.href =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : await getPostLoginRedirectPath();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
      setUnverified(err instanceof ApiError && err.status === 403 && err.message.includes("non vérifié"));
    } finally {
      setLoading(false);
    }
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;

  return (
    <AuthShell
      title="Bon retour parmi nous !"
      subtitle="Connectez-vous pour continuer vos achats et ventes."
      imageKey="auth-connexion"
    >
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        {/* Onglets affichés seulement si le téléphone est activé dans l'admin. */}
        {phoneAuth && (
          <div className="mb-5 flex gap-1 rounded-full bg-surface-soft p-1">
            <button
              type="button"
              onClick={() => setMethod("phone")}
              className={cn(
                "flex-1 rounded-full py-2.5 text-sm font-bold transition-colors",
                method === "phone" ? "bg-brand-600 text-white" : "text-muted",
              )}
            >
              Téléphone
            </button>
            <button
              type="button"
              onClick={() => setMethod("email")}
              className={cn(
                "flex-1 rounded-full py-2.5 text-sm font-bold transition-colors",
                method === "email" ? "bg-brand-600 text-white" : "text-muted",
              )}
            >
              Identifiant
            </button>
          </div>
          )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {method === "phone" ? (
            <div>
              <Label htmlFor="phone">Téléphone</Label>
              <PhoneField id="phone" value={phone} onChange={setPhone} required />
            </div>
          ) : (
            <div>
              <Label htmlFor="email">Email ou nom d&apos;utilisateur</Label>
              <Input
                id="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
                required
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
            <div className="flex h-12 items-center rounded-full border border-transparent bg-neutral-100 pr-2 focus-within:border-brand-600 focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand-100">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-full flex-1 rounded-full bg-transparent px-5 text-sm text-neutral-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted hover:text-ink"
              >
                {showPassword ? <EyeOff size={18} strokeWidth={2} /> : <Eye size={18} strokeWidth={2} />}
              </button>
            </div>
          </div>

          <FieldError message={error ?? undefined} />
          {unverified && (
            <div className="rounded-2xl bg-surface-soft p-3 text-sm text-ink">
              {method === "email" && !email.includes("@") ? (
                <p>
                  Votre adresse e-mail n&apos;est pas encore vérifiée. Connectez-vous avec votre adresse e-mail pour
                  recevoir un nouveau code.
                </p>
              ) : method === "email" ? (
                <>
                  <p>Votre adresse e-mail n&apos;est pas encore vérifiée.</p>
                  <button
                    type="button"
                    onClick={resendEmailLink}
                    disabled={resending}
                    className="mt-1 font-semibold text-brand-600 underline disabled:opacity-50"
                  >
                    {resending ? "Envoi..." : "Recevoir un nouveau code par e-mail"}
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Saisissez le code reçu par SMS :{" "}
                    <Link href={`/verification?phone=${encodeURIComponent(phone.trim())}`} className="font-semibold text-brand-600 underline">
                      vérifier mon numéro
                    </Link>
                    .
                  </p>
                  <p className="mt-1 text-muted">
                    Pour recevoir un nouveau code de vérification par e-mail, choisissez l&apos;onglet « Identifiant » ci-dessus.
                  </p>
                </>
              )}
              {resendInfo && <p className="mt-2 text-muted">{resendInfo}</p>}
            </div>
          )}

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
