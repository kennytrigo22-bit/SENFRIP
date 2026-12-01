"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { AuthShell } from "@/components/auth-shell";
import { apiPublic, ApiError } from "@/lib/api";
import { usePhoneAuthEnabled } from "@/components/site-content-provider";

export default function MotDePasseOubliePage() {
  const router = useRouter();
  const phoneAuth = usePhoneAuthEnabled();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiPublic("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      router.push(`/mot-de-passe-oublie/reinitialiser?identifier=${encodeURIComponent(identifier)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle={
        phoneAuth
          ? "Renseignez votre téléphone, votre email ou votre nom d'utilisateur pour recevoir un code de réinitialisation."
          : "Renseignez votre email ou votre nom d'utilisateur pour recevoir un code de réinitialisation."
      }
    >
      <div className="rounded-card border border-border bg-surface p-6 shadow-soft">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="identifier">{phoneAuth ? "Téléphone, email ou nom d'utilisateur" : "Email ou nom d'utilisateur"}</Label>
            <Input id="identifier" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
          </div>

          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={loading}>
            Recevoir le code
            {!loading && <Send size={18} strokeWidth={2} />}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
