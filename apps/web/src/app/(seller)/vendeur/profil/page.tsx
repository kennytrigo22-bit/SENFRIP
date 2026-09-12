"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiPublic, apiProxy, ApiError } from "@/lib/api";

const selectClass =
  "h-12 w-full rounded-2xl border border-neutral-200 bg-surface px-4 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

interface PointRelais {
  id: string;
  name: string;
  city: string;
}

export default function VendorProfilePage() {
  const router = useRouter();
  const [pointsRelais, setPointsRelais] = useState<PointRelais[]>([]);
  const [preferredPointRelaisId, setPreferredPointRelaisId] = useState("");
  const [payoutMethod, setPayoutMethod] = useState<"" | "WAVE" | "ORANGE_MONEY">("");
  const [payoutNumber, setPayoutNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const list = await apiPublic("/points-relais");
        setPointsRelais(list);
      } catch {
        // liste vide en cas d'échec, le formulaire reste utilisable
      }
      try {
        const profile = await apiProxy("/users/me/vendor-profile");
        setPreferredPointRelaisId(profile.preferredPointRelaisId ?? "");
        setPayoutMethod(profile.payoutMethod ?? "");
        setPayoutNumber(profile.payoutNumber ?? "");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.push("/connexion");
          return;
        }
        // 404 = pas encore de profil vendeur, formulaire vide, c'est normal
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setSaving(true);
    try {
      await apiProxy("/users/me/vendor-profile", {
        method: "PUT",
        body: JSON.stringify({
          preferredPointRelaisId: preferredPointRelaisId || undefined,
          payoutMethod: payoutMethod || undefined,
          payoutNumber: payoutNumber || undefined,
        }),
      });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-2xl px-5 py-8 lg:px-8">
        <p className="text-sm text-neutral-400">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Profil vendeur" backHref="/vendeur" />
      <p className="mt-1 mb-6 text-sm text-neutral-500">
        Renseignez votre point relais préféré et votre moyen de reversement pour commencer à
        vendre sur KatiKati.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="pointRelais">Point relais préféré</Label>
          <select
            id="pointRelais"
            value={preferredPointRelaisId}
            onChange={(e) => setPreferredPointRelaisId(e.target.value)}
            className={selectClass}
          >
            <option value="">— Choisir —</option>
            {pointsRelais.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.name} ({pr.city})
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="payoutMethod">Moyen de reversement</Label>
          <select
            id="payoutMethod"
            value={payoutMethod}
            onChange={(e) => setPayoutMethod(e.target.value as typeof payoutMethod)}
            className={selectClass}
          >
            <option value="">— Choisir —</option>
            <option value="WAVE">Wave</option>
            <option value="ORANGE_MONEY">Orange Money</option>
          </select>
        </div>

        {payoutMethod && (
          <div>
            <Label htmlFor="payoutNumber">Numéro {payoutMethod === "WAVE" ? "Wave" : "Orange Money"}</Label>
            <Input
              id="payoutNumber"
              placeholder="+221771234567"
              value={payoutNumber}
              onChange={(e) => setPayoutNumber(e.target.value)}
            />
          </div>
        )}

        {success && <Alert variant="success">Profil vendeur enregistré.</Alert>}
        <FieldError message={error ?? undefined} />

        <Button type="submit" className="w-full" size="lg" loading={saving}>
          Enregistrer
        </Button>
      </form>
    </main>
  );
}
