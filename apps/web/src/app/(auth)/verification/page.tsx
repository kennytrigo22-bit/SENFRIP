"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { AuthShell } from "@/components/auth-shell";
import { apiPublic, ApiError } from "@/lib/api";
import { getPostLoginRedirectPath } from "@/lib/post-login-redirect";

function VerificationForm() {
  const params = useSearchParams();
  const phone = params.get("phone") ?? "";
  const email = params.get("email");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await apiPublic("/auth/verify-phone", {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      });
      if (result.fullyVerified) {
        await fetch("/api/session", {
          method: "POST",
          body: JSON.stringify({
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
          }),
        });
        window.location.href = await getPostLoginRedirectPath();
      } else if (email) {
        // Numéro vérifié, reste l'e-mail : page de saisie du code e-mail.
        window.location.href = `/verification-email?email=${encodeURIComponent(email)}`;
      } else {
        setInfo(result.message);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const result = await apiPublic("/auth/resend-phone-otp", {
        method: "POST",
        body: JSON.stringify({ phone }),
      });
      setInfo(result.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      title="Vérifiez votre téléphone"
      subtitle={`Un code à 6 chiffres a été envoyé au ${phone}.`}
    >
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="code">Code de vérification</Label>
            <Input
              id="code"
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>

          {info && <Alert variant="success">{info}</Alert>}
          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={loading}>
            Vérifier
            {!loading && <ShieldCheck size={18} strokeWidth={2} />}
          </Button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="mt-4 w-full text-center text-sm font-semibold text-brand-600"
        >
          {resending ? "Envoi..." : "Renvoyer le code"}
        </button>
      </div>
    </AuthShell>
  );
}

export default function VerificationPage() {
  return (
    <Suspense>
      <VerificationForm />
    </Suspense>
  );
}
