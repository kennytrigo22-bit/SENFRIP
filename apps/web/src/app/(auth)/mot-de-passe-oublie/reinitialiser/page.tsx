"use client";

import { FormEvent, Suspense, useState } from "react";
import { usePhoneAuthEnabled } from "@/components/site-content-provider";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { apiPublic, ApiError } from "@/lib/api";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const phoneAuth = usePhoneAuthEnabled();
  const [identifier, setIdentifier] = useState(params.get("identifier") ?? "");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiPublic("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      router.push("/connexion");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Réinitialiser le mot de passe"
      subtitle="Entrez le code reçu et choisissez un nouveau mot de passe."
    >
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="identifier">{phoneAuth ? "Téléphone, email ou nom d'utilisateur" : "Email ou nom d'utilisateur"}</Label>
            <Input
              id="identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="code">Code reçu</Label>
            <Input
              id="code"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="newPassword">Nouveau mot de passe</Label>
            <Input
              id="newPassword"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={loading}>
            Réinitialiser
            {!loading && <KeyRound size={18} strokeWidth={2} />}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

export default function ReinitialiserPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
