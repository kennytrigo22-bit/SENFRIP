"use client";

import { FormEvent, useEffect, useState } from "react";
import { Power, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface DeliveryZone {
  id: string;
  name: string;
  description: string;
  price: number;
  isActive: boolean;
}

export default function AdminZonesPage() {
  const [zones, setZones] = useState<DeliveryZone[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/delivery-zones/all")
      .then(setZones)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/delivery-zones", {
        method: "POST",
        body: JSON.stringify({ name, description, price: Number(price) }),
      });
      setName("");
      setDescription("");
      setPrice("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(zone: DeliveryZone) {
    try {
      await apiProxy(`/delivery-zones/${zone.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !zone.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(zone: DeliveryZone) {
    try {
      await apiProxy(`/delivery-zones/${zone.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Zones de livraison" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter une zone</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="name">Nom</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="description">Description (quartiers couverts)</Label>
              <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="price">Prix (FCFA)</Label>
              <Input id="price" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {zones === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {zones.map((zone) => (
              <Card key={zone.id}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-ink">{zone.name}</span>
                  {!zone.isActive && <Badge variant="neutral">inactif</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted">{zone.description}</p>
                <p className="mt-1 font-heading text-lg font-extrabold text-brand-600">
                  {zone.price.toLocaleString("fr-FR")} FCFA
                </p>
                <div className="mt-3 flex gap-1.5">
                  <IconActionButton
                    icon={Power}
                    label={zone.isActive ? "Désactiver" : "Activer"}
                    tone={zone.isActive ? "warning" : "success"}
                    showLabel
                    onClick={() => toggleActive(zone)}
                  />
                  <IconActionButton icon={Trash2} label="Supprimer" tone="danger" showLabel onClick={() => remove(zone)} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
