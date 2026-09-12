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

interface Brand {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/brands/all")
      .then(setBrands)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/brands", { method: "POST", body: JSON.stringify({ name }) });
      setName("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(brand: Brand) {
    try {
      await apiProxy(`/brands/${brand.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !brand.isActive }) });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(brand: Brand) {
    try {
      await apiProxy(`/brands/${brand.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Marques" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter une marque</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="name">Nom</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {brands === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {brands.map((b, index) => (
              <div
                key={b.id}
                className={`flex items-center gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-ink">{b.name}</span>{" "}
                  {!b.isActive && <Badge variant="neutral">inactif</Badge>}
                </div>
                <div className="flex flex-shrink-0 gap-1.5">
                  <IconActionButton
                    icon={Power}
                    label={b.isActive ? "Désactiver" : "Activer"}
                    tone={b.isActive ? "warning" : "success"}
                    onClick={() => toggleActive(b)}
                  />
                  <IconActionButton icon={Trash2} label="Supprimer" tone="danger" onClick={() => remove(b)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
