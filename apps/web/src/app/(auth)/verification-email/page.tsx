"use client";

import { FormEvent, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { apiPublic, ApiError } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";

interface VerificationResult {
  fullyVerified: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
}

// Ouvre la session si le compte est entièrement vérifié, sinon affiche
// l'étape restante (ex. code SMS).
async function finishVerification(result: VerificationResult, onPending: (message: string) => void) {
  if (!result.fullyVerified) {
    onPending(result.message ?? "Vérification enregistrée.");
    return;
  }
  await fetch("/api/session", {
    method: "POST",
    body: JSON.stringify({ accessToken: result.accessToken, refreshToken: result.refreshToken }),
  });
  window.location.href = await getPostLoginRedirectPath();
}

// Page affichée juste après l'inscription : la personne saisit le code à
// 6 chiffres reçu par e-mail. Le lien de l'e-mail ouvre cette même page avec
// le code pré-rempli (validation automatique).
function VerificationEmailContent() {
  const params = useSearchParams();
  const legacyToken = params.get("token");
  const email = params.get("email") ?? "";
  const [code, setCode] = useState(params.get("code") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const autoSubmitted = useRef(false);

  const verify = useCallback(
    async (submittedCode: string) => {
      setError(null);
      setLoading(true);
      try {
        const result = await apiPublic("/auth/verify-email-code", {
          method: "POST",
          body: JSON.stringify({ email, code: submittedCode }),
        });
        setVerified(true);
        await finishVerification(result, setInfo);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
      } finally {
        setLoading(false);
      }
    },
    [email],
  );

  useEffect(() => {
    if (autoSubmitted.current) return;
    autoSubmitted.current = true;
    // Anciens liens (jeton) envoyés avant le passage au code.
    if (legacyToken) {
      setLoading(true);
      apiPublic("/auth/verify-email", { method: "POST", body: JSON.stringify({ token: legacyToken }) })
        .then((result) => {
          setVerified(true);
          return finishVerification(result, setInfo);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : "Une erreur est survenue."))
        .finally(() => setLoading(false));
      return;
    }
    const prefilled = params.get("code");
    if (email && prefilled && /^\d{6}$/.test(prefilled)) verify(prefilled);
  }, [email, legacyToken, params, verify]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    verify(code.trim());
  }

  async function handleResend() {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const result = await apiPublic("/auth/resend-email-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setInfo(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setResending(false);
    }
  }

  if (legacyToken) {
    return (
      <AuthShell title="Vérification de l'email" subtitle="">
        {loading && <Alert variant="success">Vérification en cours...</Alert>}
        {info && <Alert variant="success">{info}</Alert>}
        {error && (
          <>
            <Alert variant="danger">{error}</Alert>
            <Link href="/connexion" className="mt-4 block text-center text-sm font-semibold text-brand-600">
              Retour à la connexion
            </Link>
          </>
        )}
      </AuthShell>
    );
  }

  if (!email) {
    return (
      <AuthShell title="Vérification de l'email" subtitle="">
        <Alert variant="danger">Adresse e-mail manquante.</Alert>
        <Link href="/connexion" className="mt-4 block text-center text-sm font-semibold text-brand-600">
          Retour à la connexion
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Vérifiez votre e-mail" subtitle={`Un code à 6 chiffres a été envoyé à ${email}.`}>
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        {verified && info ? (
          <Alert variant="success">{info}</Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="code">Code de vérification</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                required
              />
              <p className="mt-1.5 text-xs text-muted">Pensez à regarder dans vos courriers indésirables (spam).</p>
            </div>

            {info && <Alert variant="success">{info}</Alert>}
            <FieldError message={error ?? undefined} />

            <Button type="submit" className="w-full gap-2" size="lg" loading={loading} disabled={code.length !== 6}>
              Vérifier mon e-mail
              {!loading && <MailCheck size={18} strokeWidth={2} />}
            </Button>
          </form>
        )}

        {!verified && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="mt-4 w-full text-center text-sm font-semibold text-brand-600 disabled:opacity-50"
          >
            {resending ? "Envoi..." : "Renvoyer le code"}
          </button>
        )}
      </div>
    </AuthShell>
  );
}

export default function VerificationEmailPage() {
  return (
    <Suspense>
      <VerificationEmailContent />
    </Suspense>
  );
}
