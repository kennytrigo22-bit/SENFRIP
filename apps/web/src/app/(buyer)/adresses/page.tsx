"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";

interface DeliveryZone {
  id: string;
  name: string;
}

interface Address {
  id: string;
  label: string | null;
  city: string;
  quartier: string;
  repere: string | null;
  deliveryZone: DeliveryZone | null;
  isDefault: boolean;
}

export default function AddressesPage() {
  const router = useRouter();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [label, setLabel] = useState("");
  const [city, setCity] = useState("");
  const [quartier, setQuartier] = useState("");
  const [repere, setRepere] = useState("");
  const [deliveryZoneId, setDeliveryZoneId] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function loadAddresses() {
    apiProxy("/addresses/mine")
      .then(setAddresses)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      });
  }

  useEffect(() => {
    loadAddresses();
    apiPublic("/delivery-zones").then(setZones).catch(() => setZones([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setLabel("");
    setCity("");
    setQuartier("");
    setRepere("");
    setDeliveryZoneId("");
    setIsDefault(false);
    setShowForm(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!city || !quartier) {
      setError("Renseignez la ville et le quartier.");
      return;
    }
    setSubmitting(true);
    try {
      await apiProxy("/addresses", {
        method: "POST",
        body: JSON.stringify({
          label: label || undefined,
          city,
          quartier,
          repere: repere || undefined,
          deliveryZoneId: deliveryZoneId || undefined,
          isDefault,
        }),
      });
      resetForm();
      loadAddresses();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    await apiProxy(`/addresses/${id}`, { method: "DELETE" });
    loadAddresses();
  }

  async function handleSetDefault(id: string) {
    await apiProxy(`/addresses/${id}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
    loadAddresses();
  }

  if (addresses === null) {
    return (
      <main className="mx-auto max-w-md px-5 py-8">
        <p className="text-sm text-neutral-400">Chargement...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Mes adresses" backHref="/dashboard" />

      <div className="space-y-3">
        {addresses.map((address) => (
          <Card key={address.id} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
              <MapPin size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  {address.label && (
                    <p className="font-heading text-sm font-bold text-neutral-900">{address.label}</p>
                  )}
                  <p className="text-sm text-neutral-700">
                    {address.quartier}, {address.city}
                  </p>
                  {address.repere && <p className="text-xs text-neutral-400">{address.repere}</p>}
                  {address.deliveryZone && (
                    <p className="text-xs text-neutral-400">Zone : {address.deliveryZone.name}</p>
                  )}
                </div>
                {address.isDefault && <Badge variant="brand">Par défaut</Badge>}
              </div>
              <div className="mt-3 flex gap-2">
                {!address.isDefault && (
                  <Button variant="outline" size="sm" onClick={() => handleSetDefault(address.id)}>
                    Définir par défaut
                  </Button>
                )}
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => handleDelete(address.id)}>
                  Supprimer
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {showForm ? (
        <Card className="mt-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <Label htmlFor="label">Nom (optionnel)</Label>
              <Input id="label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Maison, bureau..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="city">Ville</Label>
                <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="quartier">Quartier</Label>
                <Input id="quartier" value={quartier} onChange={(e) => setQuartier(e.target.value)} />
              </div>
            </div>
            <div>
              <Label htmlFor="repere">Repère (optionnel)</Label>
              <Input id="repere" value={repere} onChange={(e) => setRepere(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="zone">Zone de livraison (optionnel)</Label>
              <select
                id="zone"
                value={deliveryZoneId}
                onChange={(e) => setDeliveryZoneId(e.target.value)}
                className="h-12 w-full rounded-2xl border border-neutral-200 bg-surface px-4 text-sm"
              >
                <option value="">—</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
              />
              Définir comme adresse par défaut
            </label>
            <FieldError message={error ?? undefined} />
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={resetForm}>
                Annuler
              </Button>
              <Button type="submit" className="flex-1" loading={submitting}>
                Ajouter
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Button variant="outline" className="mt-4 flex w-full items-center gap-2" onClick={() => setShowForm(true)}>
          <Plus size={16} strokeWidth={2.5} />
          Ajouter une adresse
        </Button>
      )}
    </main>
  );
}
