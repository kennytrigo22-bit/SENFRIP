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

interface SizeOption {
  id: string;
  categoryId: string;
  value: string;
  isActive: boolean;
  category: { name: string; parentId: string | null };
}

interface Category {
  id: string;
  parentId: string | null;
  name: string;
}

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function AdminSizeOptionsPage() {
  const [sizeOptions, setSizeOptions] = useState<SizeOption[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [categoryId, setCategoryId] = useState("");
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/size-options/all")
      .then(setSizeOptions)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);
  useEffect(() => {
    apiProxy("/categories/all")
      .then(setCategories)
      .catch(() => undefined);
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/size-options", { method: "POST", body: JSON.stringify({ categoryId, value }) });
      setValue("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(sizeOption: SizeOption) {
    try {
      await apiProxy(`/size-options/${sizeOption.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !sizeOption.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(sizeOption: SizeOption) {
    try {
      await apiProxy(`/size-options/${sizeOption.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Tailles" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter une taille</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="categoryId">Catégorie</Label>
              <select
                id="categoryId"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
                className={selectClass}
              >
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? `— ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="value">Taille</Label>
              <Input id="value" value={value} onChange={(e) => setValue(e.target.value)} required placeholder="ex. M, 42, 120x60cm" />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {sizeOptions === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {sizeOptions.map((s, index) => (
              <div
                key={s.id}
                className={`flex items-center gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-ink">{s.value}</span>{" "}
                  {!s.isActive && <Badge variant="neutral">inactif</Badge>}{" "}
                  <Badge variant="brand">{s.category.name}</Badge>
                </div>
                <div className="flex flex-shrink-0 gap-1.5">
                  <IconActionButton
                    icon={Power}
                    label={s.isActive ? "Désactiver" : "Activer"}
                    tone={s.isActive ? "warning" : "success"}
                    onClick={() => toggleActive(s)}
                  />
                  <IconActionButton icon={Trash2} label="Supprimer" tone="danger" onClick={() => remove(s)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
