"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { PhoneField } from "@/components/phone-field";
import { GoogleIcon } from "@/components/google-icon";
import { cn } from "@/lib/utils";
import { useGoogleSignupOpen, usePhoneAuthEnabled } from "@/components/site-content-provider";
import { normalizeUsername, usernameError, USERNAME_MAX_LENGTH } from "@katikati/shared";
import { apiPublic, ApiError } from "@/lib/api";

type Method = "phone" | "email";

export default function InscriptionPage() {
  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const phoneAuth = usePhoneAuthEnabled();
  const googleSignupOpen = useGoogleSignupOpen();
  const [methodChoice, setMethod] = useState<Method>("phone");
  // Téléphone désactivé dans l'admin : e-mail uniquement.
  const method: Method = phoneAuth ? methodChoice : "email";
  const [phone, setPhone] = useState("+221");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  // Retour de la vérification de disponibilité (null tant que rien n'est saisi).
  const [usernameStatus, setUsernameStatus] = useState<{ available: boolean; message: string | null } | null>(null);
  const [acceptCgu, setAcceptCgu] = useState(false);
  const [cguText, setCguText] = useState<string | null>(null);
  const [showCgu, setShowCgu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Vérifie le nom d'utilisateur pendant la saisie : règles locales d'abord,
  // puis disponibilité côté serveur (après une courte pause de frappe).
  useEffect(() => {
    if (!username.trim()) {
      setUsernameStatus(null);
      return;
    }
    const localError = usernameError(username);
    if (localError) {
      setUsernameStatus({ available: false, message: localError });
      return;
    }
    const timer = setTimeout(() => {
      apiPublic(`/auth/username-available?username=${encodeURIComponent(normalizeUsername(username))}`)
        .then(setUsernameStatus)
        .catch(() => setUsernameStatus(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [username]);

  useEffect(() => {
    apiPublic("/agreements/active/CGU")
      .then((v) => setCguText(v.content))
      .catch(() => setCguText(null));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiPublic("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          // L'email est demandé dans tous les cas : c'est le canal des
          // notifications ; le téléphone s'ajoute en inscription par SMS.
          ...(method === "phone" ? { phone, email } : { email }),
          password,
          firstName,
          lastName,
          username: normalizeUsername(username),
          acceptCgu,
        }),
      });
      // On enchaîne directement sur la saisie des codes reçus : SMS puis
      // e-mail pour une inscription par téléphone, e-mail seul sinon.
      if (method === "phone") {
        router.push(`/verification?phone=${encodeURIComponent(phone)}&email=${encodeURIComponent(email)}`);
      } else {
        router.push(`/verification-email?email=${encodeURIComponent(email)}`);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Achetez et vendez en toute confiance sur KatiKati."
      imageKey="auth-inscription"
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
              Email
            </button>
          </div>
          )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="firstName">Prénom</Label>
              <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="lastName">Nom</Label>
              <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            </div>
          </div>

          <div>
            <Label htmlFor="username">Nom d&apos;utilisateur</Label>
            <Input
              id="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={USERNAME_MAX_LENGTH}
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/s/g, ""))}
              placeholder="ex. awa_diop"
              required
            />
            {usernameStatus ? (
              <p className={cn("mt-1 text-xs", usernameStatus.available ? "text-success" : "text-warning-700 dark:text-warning-300")}>
                {usernameStatus.available ? "Ce nom d'utilisateur est disponible." : usernameStatus.message}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">
                Il vous servira à vous connecter et ne pourra plus être modifié.
              </p>
            )}
          </div>

          {method === "phone" && (
            <div>
              <Label htmlFor="phone">Téléphone</Label>
              <PhoneField id="phone" value={phone} onChange={setPhone} required />
            </div>
          )}

          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            {method === "phone" && (
              <p className="mt-1 text-xs text-muted">
                Obligatoire : vous y recevrez un code de vérification, puis le suivi de vos commandes.
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-brand-600"
                checked={acceptCgu}
                onChange={(e) => setAcceptCgu(e.target.checked)}
              />
              <span>
                J&apos;accepte les{" "}
                <button type="button" onClick={() => setShowCgu((v) => !v)} className="font-semibold underline">
                  Conditions Générales d&apos;Utilisation
                </button>
              </span>
            </label>
            {showCgu && (
              <div className="mt-2 max-h-40 overflow-y-auto rounded-2xl bg-surface-soft p-3 text-xs text-muted">
                {cguText ?? "Chargement..."}
              </div>
            )}
            {/* Information obligatoire au moment de la collecte (loi
                n° 2008-12) : à quoi servent les données et où lire le détail. */}
            <p className="mt-2 text-xs text-muted">
              Vos données servent à gérer votre compte et vos commandes. Pour en savoir plus et exercer vos
              droits, consultez notre{" "}
              <Link href="/legal/confidentialite" className="font-semibold underline">
                politique de confidentialité
              </Link>
              .
            </p>
          </div>

          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={loading}>
            Créer mon compte
            {!loading && <UserPlus size={18} strokeWidth={2} />}
          </Button>
        </form>

        {/* Masqué quand le nombre maximal de comptes Google est atteint
            (Admin → Paramètres système). */}
        {googleSignupOpen && (
          <>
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
              S&apos;inscrire avec Google
            </a>
          </>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-bold text-brand-600">
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
}
