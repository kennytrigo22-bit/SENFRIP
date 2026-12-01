"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { AvatarPicker } from "@/components/avatar-picker";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";
import { usePhoneAuthEnabled } from "@/components/site-content-provider";

interface Me {
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  username: string | null;
  avatarUrl: string | null;
}

function ChangePhoneField({ currentPhone, onChanged }: { currentPhone: string; onChanged: (phone: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState<"input" | "code">("input");
  const [newPhone, setNewPhone] = useState("+221");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiProxy("/auth/me/change-phone", { method: "POST", body: JSON.stringify({ newPhone }) });
      setStep("code");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiPublic("/auth/verify-phone", { method: "POST", body: JSON.stringify({ phone: newPhone, code }) });
      onChanged(newPhone);
      setEditing(false);
      setStep("input");
      setCode("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div>
        <Label htmlFor="phone">Téléphone</Label>
        <div className="flex h-12 items-center justify-between rounded-2xl border border-border bg-surface-soft px-4">
          <span className="text-sm text-ink">{currentPhone || "—"}</span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 text-xs font-semibold text-brand-600"
          >
            <Pencil size={13} strokeWidth={2.25} />
            Modifier
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-3 dark:bg-brand-900/10">
      <div className="mb-2 flex items-center justify-between">
        <Label htmlFor="newPhone">{step === "input" ? "Nouveau numéro" : "Code reçu par SMS"}</Label>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setStep("input");
            setError(null);
          }}
          aria-label="Annuler"
        >
          <X size={16} strokeWidth={2.25} className="text-muted" />
        </button>
      </div>
      {step === "input" ? (
        <form onSubmit={sendCode} className="space-y-2">
          <Input
            id="newPhone"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="+221771234567"
            required
          />
          <FieldError message={error ?? undefined} />
          <Button type="submit" size="sm" className="w-full" loading={busy}>
            Envoyer le code
          </Button>
        </form>
      ) : (
        <form onSubmit={confirmCode} className="space-y-2">
          <p className="text-xs text-muted">Code envoyé au {newPhone}.</p>
          <Input
            id="phoneCode"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            inputMode="numeric"
            required
          />
          <FieldError message={error ?? undefined} />
          <Button type="submit" size="sm" className="w-full" loading={busy}>
            Confirmer
          </Button>
        </form>
      )}
    </div>
  );
}

function ChangeEmailField({ currentEmail }: { currentEmail: string }) {
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Le nouvel e-mail n'est enregistré qu'après saisie du code reçu dessus.
  async function confirmCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiPublic("/auth/verify-email-code", { method: "POST", body: JSON.stringify({ email: newEmail, code }) });
      setConfirmedEmail(newEmail);
      setEditing(false);
      setSent(false);
      setCode("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function sendLink(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiProxy("/auth/me/change-email", { method: "POST", body: JSON.stringify({ newEmail }) });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div>
        <Label htmlFor="email">Email</Label>
        <div className="flex h-12 items-center justify-between rounded-2xl border border-border bg-surface-soft px-4">
          <span className="text-sm text-ink">{confirmedEmail ?? (currentEmail || "—")}</span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 text-xs font-semibold text-brand-600"
          >
            <Pencil size={13} strokeWidth={2.25} />
            Modifier
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-3 dark:bg-brand-900/10">
      <div className="mb-2 flex items-center justify-between">
        <Label htmlFor="newEmail">Nouvel email</Label>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setSent(false);
            setError(null);
          }}
          aria-label="Annuler"
        >
          <X size={16} strokeWidth={2.25} className="text-muted" />
        </button>
      </div>
      {sent ? (
        <form onSubmit={confirmCode} className="space-y-2">
          <p className="text-xs text-muted">Code envoyé à {newEmail}. Saisissez-le pour confirmer le changement.</p>
          <Input
            id="emailCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/D/g, ""))}
            placeholder="123456"
            required
          />
          <FieldError message={error ?? undefined} />
          <Button type="submit" size="sm" className="w-full" loading={busy} disabled={code.length !== 6}>
            Confirmer le nouvel e-mail
          </Button>
        </form>
      ) : (
        <form onSubmit={sendLink} className="space-y-2">
          <Input
            id="newEmail"
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="vous@exemple.com"
            required
          />
          <FieldError message={error ?? undefined} />
          <Button type="submit" size="sm" className="w-full" loading={busy}>
            Recevoir un code de vérification
          </Button>
        </form>
      )}
    </div>
  );
}

export default function EditProfilePage() {
  const router = useRouter();
  const phoneAuth = usePhoneAuthEnabled();
  const [loading, setLoading] = useState(true);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiProxy("/users/me")
      .then((me: Me) => {
        setFirstName(me.firstName ?? "");
        setLastName(me.lastName ?? "");
        setCity(me.city ?? "");
        setPhone(me.phone ?? "");
        setEmail(me.email ?? "");
        setUsername(me.username);
        setAvatarUrl(me.avatarUrl ?? null);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      await apiProxy("/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          firstName: firstName || undefined,
          lastName: lastName || undefined,
          city: city || undefined,
        }),
      });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSaving(false);
    }
  }

  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase();

  if (loading) {
    return (
      <main className="mx-auto max-w-md px-5 py-8">
        <p className="text-sm text-muted">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Modifier mon profil" backHref="/dashboard" />

      <div className="mb-6 flex items-center gap-4">
        <AvatarPicker initialUrl={avatarUrl} initials={initials} onUpdated={setAvatarUrl} />
        <p className="text-xs text-muted">
          Cliquez sur l&apos;avatar pour changer votre photo de profil (JPEG, PNG ou WebP).
        </p>
      </div>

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
          <Label htmlFor="city">Ville</Label>
          <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Dakar" />
        </div>

        {success && <Alert variant="success">Profil mis à jour.</Alert>}
        <FieldError message={error ?? undefined} />

        <Button type="submit" className="w-full" size="lg" loading={saving}>
          Enregistrer
        </Button>
      </form>

      <div className="mt-4 space-y-3">
        {username && (
          <div>
            <Label htmlFor="username">Nom d&apos;utilisateur</Label>
            {/* Non modifiable : c'est l'identifiant de connexion du compte. */}
            <div className="flex h-12 items-center rounded-2xl border border-border bg-surface-soft px-4">
              <span className="text-sm text-ink">@{username}</span>
            </div>
          </div>
        )}
        {phoneAuth && <ChangePhoneField currentPhone={phone} onChanged={setPhone} />}
        <ChangeEmailField currentEmail={email} />
      </div>
    </main>
  );
}
