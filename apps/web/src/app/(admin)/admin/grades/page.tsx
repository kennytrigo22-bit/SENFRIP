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

interface Grade {
  id: string;
  code: string;
  label: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  categoryId: string | null;
}

interface Category {
  id: string;
  parentId: string | null;
  name: string;
}

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function AdminGradesPage() {
  const [grades, setGrades] = useState<Grade[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/grades/all")
      .then(setGrades)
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
      await apiProxy("/grades", {
        method: "POST",
        body: JSON.stringify({ code, label, description, categoryId: categoryId || undefined }),
      });
      setCode("");
      setLabel("");
      setDescription("");
      setCategoryId("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(grade: Grade) {
    try {
      await apiProxy(`/grades/${grade.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !grade.isActive }) });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(grade: Grade) {
    try {
      await apiProxy(`/grades/${grade.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Grades d'état" backHref="/admin" />

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Ajouter un grade</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="code">Code (identifiant unique)</Label>
              <Input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
            </div>
            <div>
              <Label htmlFor="label">Libellé</Label>
              <Input id="label" value={label} onChange={(e) => setLabel(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Input id="description" value={description} onChange={(e) => setDescription(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="categoryId">Catégorie (laisser vide pour un grade universel)</Label>
              <select id="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={selectClass}>
                <option value="">— Toutes catégories —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? `— ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Ajouter
            </Button>
          </form>
        </Card>

        {grades === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {grades.map((g, index) => (
              <div
                key={g.id}
                className={`flex items-center gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-ink">{g.label}</span>{" "}
                  <span className="text-xs text-muted">({g.code})</span>{" "}
                  {!g.isActive && <Badge variant="neutral">inactif</Badge>}{" "}
                  <Badge variant={g.categoryId ? "brand" : "neutral"}>
                    {g.categoryId ? categories.find((c) => c.id === g.categoryId)?.name ?? "catégorie" : "toutes catégories"}
                  </Badge>
                  <p className="text-xs text-muted">{g.description}</p>
                </div>
                <div className="flex flex-shrink-0 gap-1.5">
                  <IconActionButton
                    icon={Power}
                    label={g.isActive ? "Désactiver" : "Activer"}
                    tone={g.isActive ? "warning" : "success"}
                    onClick={() => toggleActive(g)}
                  />
                  <IconActionButton icon={Trash2} label="Supprimer" tone="danger" onClick={() => remove(g)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
