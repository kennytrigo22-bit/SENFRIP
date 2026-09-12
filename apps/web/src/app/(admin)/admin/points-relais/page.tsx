"use client";

import { FormEvent, useEffect, useState } from "react";
import { Power, Trash2, MapPin, Clock, Pencil, Navigation, Car } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface PointRelais {
  id: string;
  name: string;
  address: string;
  city: string;
  hours: string;
  mapsUrl: string | null;
  yangoUrl: string | null;
  isActive: boolean;
}

function EditPointRelaisForm({ point, onDone }: { point: PointRelais; onDone: () => void }) {
  const [mapsUrl, setMapsUrl] = useState(point.mapsUrl ?? "");
  const [yangoUrl, setYangoUrl] = useState(point.yangoUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiProxy(`/points-relais/${point.id}`, {
        method: "PATCH",
        body: JSON.stringify({ mapsUrl: mapsUrl || undefined, yangoUrl: yangoUrl || undefined }),
      });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-2 rounded-2xl bg-surface-soft p-3">
      <div>
        <Label htmlFor={`maps-${point.id}`}>Lien Google Maps</Label>
        <Input
          id={`maps-${point.id}`}
          value={mapsUrl}
          onChange={(e) => setMapsUrl(e.target.value)}
          placeholder="https://maps.app.goo.gl/..."
        />
      </div>
      <div>
        <Label htmlFor={`yango-${point.id}`}>Lien Yango</Label>
        <Input
          id={`yango-${point.id}`}
          value={yangoUrl}
          onChange={(e) => setYangoUrl(e.target.value)}
          placeholder="https://yango.com/..."
        />
      </div>
      <FieldError message={error ?? undefined} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={saving}>
          Enregistrer
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onDone}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

export default function AdminPointsRelaisPage() {
  const [points, setPoints] = useState<PointRelais[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [hours, setHours] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [yangoUrl, setYangoUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/points-relais/all")
      .then(setPoints)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/points-relais", {
        method: "POST",
        body: JSON.stringify({
          name,
          address,
          city,
          hours,
          mapsUrl: mapsUrl || undefined,
          yangoUrl: yangoUrl || undefined,
        }),
      });
      setName("");
      setAddress("");
      setCity("");
      setHours("");
      setMapsUrl("");
      setYangoUrl("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(point: PointRelais) {
    try {
      await apiProxy(`/points-relais/${point.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !point.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(point: PointRelais) {
    try {
      await apiProxy(`/points-relais/${point.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Points relais" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter un point relais</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="name">Nom</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="address">Adresse</Label>
              <Input id="address" value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="city">Ville</Label>
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="hours">Horaires</Label>
              <Input
                id="hours"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="Lun-Sam 9h-19h"
                required
              />
            </div>
            <div>
              <Label htmlFor="mapsUrl">Lien Google Maps (optionnel)</Label>
              <Input
                id="mapsUrl"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="https://maps.app.goo.gl/..."
              />
            </div>
            <div>
              <Label htmlFor="yangoUrl">Lien Yango (optionnel)</Label>
              <Input
                id="yangoUrl"
                value={yangoUrl}
                onChange={(e) => setYangoUrl(e.target.value)}
                placeholder="https://yango.com/..."
              />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {points === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {points.map((point) => (
              <Card key={point.id}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-ink">{point.name}</span>
                  {!point.isActive && <Badge variant="neutral">inactif</Badge>}
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-sm text-muted">
                  <MapPin size={14} strokeWidth={2} className="mt-0.5 flex-shrink-0" />
                  {point.address}, {point.city}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <Clock size={14} strokeWidth={2} className="flex-shrink-0" />
                  {point.hours}
                </p>
                {(point.mapsUrl || point.yangoUrl) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {point.mapsUrl && (
                      <a
                        href={point.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-semibold text-ink"
                      >
                        <Navigation size={11} strokeWidth={2.25} />
                        Maps
                      </a>
                    )}
                    {point.yangoUrl && (
                      <a
                        href={point.yangoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-full bg-surface-soft px-2.5 py-1 text-xs font-semibold text-ink"
                      >
                        <Car size={11} strokeWidth={2.25} />
                        Yango
                      </a>
                    )}
                  </div>
                )}
                {editingId === point.id ? (
                  <EditPointRelaisForm
                    point={point}
                    onDone={() => {
                      setEditingId(null);
                      load();
                    }}
                  />
                ) : (
                  <div className="mt-3 flex gap-1.5">
                    <IconActionButton
                      icon={Pencil}
                      label="Maps / Yango"
                      tone="brand"
                      showLabel
                      onClick={() => setEditingId(point.id)}
                    />
                    <IconActionButton
                      icon={Power}
                      label={point.isActive ? "Désactiver" : "Activer"}
                      tone={point.isActive ? "warning" : "success"}
                      onClick={() => toggleActive(point)}
                    />
                    <IconActionButton icon={Trash2} label="Supprimer" tone="danger" onClick={() => remove(point)} />
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
