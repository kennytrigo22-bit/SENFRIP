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

interface Category {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  requiresSize: boolean;
  requiresBrand: boolean;
  isActive: boolean;
}

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [requiresSize, setRequiresSize] = useState(false);
  const [requiresBrand, setRequiresBrand] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/categories/all")
      .then(setCategories)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/categories", {
        method: "POST",
        body: JSON.stringify({ name, parentId: parentId || undefined, requiresSize, requiresBrand }),
      });
      setName("");
      setParentId("");
      setRequiresSize(false);
      setRequiresBrand(false);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(category: Category) {
    try {
      await apiProxy(`/categories/${category.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(category: Category) {
    try {
      await apiProxy(`/categories/${category.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  const parents = categories?.filter((c) => !c.parentId) ?? [];

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Catégories" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter une catégorie</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="name">Nom</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="parentId">Catégorie parente (laisser vide pour une catégorie racine)</Label>
              <select id="parentId" value={parentId} onChange={(e) => setParentId(e.target.value)} className={selectClass}>
                <option value="">— Aucune (racine) —</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={requiresSize}
                  onChange={(e) => setRequiresSize(e.target.checked)}
                />
                Taille obligatoire
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={requiresBrand}
                  onChange={(e) => setRequiresBrand(e.target.checked)}
                />
                Marque obligatoire
              </label>
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {categories === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {categories.map((c, index) => (
              <div
                key={c.id}
                className={`flex items-center gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <span className={c.parentId ? "ml-4 text-sm text-ink" : "font-semibold text-ink"}>{c.name}</span>{" "}
                  {!c.isActive && <Badge variant="neutral">inactif</Badge>}
                  {c.requiresSize && (
                    <Badge variant="brand" className="ml-1">
                      taille
                    </Badge>
                  )}
                  {c.requiresBrand && (
                    <Badge variant="brand" className="ml-1">
                      marque
                    </Badge>
                  )}
                </div>
                <div className="flex flex-shrink-0 gap-1.5">
                  <IconActionButton
                    icon={Power}
                    label={c.isActive ? "Désactiver" : "Activer"}
                    tone={c.isActive ? "warning" : "success"}
                    onClick={() => toggleActive(c)}
                  />
                  <IconActionButton icon={Trash2} label="Supprimer" tone="danger" onClick={() => remove(c)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
