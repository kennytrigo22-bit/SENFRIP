"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Power, Trash2, Search, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { apiProxy, apiPublic, ApiError } from "@/lib/api";

interface SavedSearch {
  id: string;
  label: string | null;
  categoryId: string | null;
  q: string | null;
  brand: string | null;
  size: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  gradeId: string | null;
  isActive: boolean;
  createdAt: string;
}

interface Category {
  id: string;
  name: string;
}
interface Grade {
  id: string;
  label: string;
}

function searchToHref(search: SavedSearch) {
  const params = new URLSearchParams();
  if (search.q) params.set("q", search.q);
  if (search.categoryId) params.set("categoryId", search.categoryId);
  if (search.gradeId) params.set("gradeId", search.gradeId);
  if (search.minPrice != null) params.set("minPrice", String(search.minPrice));
  if (search.maxPrice != null) params.set("maxPrice", String(search.maxPrice));
  return `/?${params.toString()}`;
}

export default function SavedSearchesPage() {
  const router = useRouter();
  const [searches, setSearches] = useState<SavedSearch[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    apiProxy("/saved-searches/mine")
      .then(setSearches)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.push("/connexion");
          return;
        }
        setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
  }

  useEffect(() => {
    load();
    apiPublic("/categories").then(setCategories).catch(() => setCategories([]));
    apiPublic("/grades").then(setGrades).catch(() => setGrades([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function describe(search: SavedSearch) {
    const parts: string[] = [];
    if (search.q) parts.push(`"${search.q}"`);
    if (search.categoryId) {
      parts.push(categories.find((c) => c.id === search.categoryId)?.name ?? "Catégorie");
    }
    if (search.gradeId) {
      parts.push(grades.find((g) => g.id === search.gradeId)?.label ?? "État");
    }
    if (search.brand) parts.push(`Marque : ${search.brand}`);
    if (search.size) parts.push(`Taille : ${search.size}`);
    if (search.minPrice != null || search.maxPrice != null) {
      parts.push(`${search.minPrice ?? 0}–${search.maxPrice ?? "∞"} FCFA`);
    }
    return parts.length > 0 ? parts.join(" · ") : "Tous les articles";
  }

  async function toggleActive(search: SavedSearch) {
    setBusyId(search.id);
    try {
      await apiProxy(`/saved-searches/${search.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !search.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(search: SavedSearch) {
    setBusyId(search.id);
    try {
      await apiProxy(`/saved-searches/${search.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6 lg:max-w-2xl lg:px-8">
      <PageHeader title="Recherches enregistrées" backHref="/dashboard" />
      <p className="mb-4 text-sm text-muted">
        Vous êtes alerté dès qu&apos;un nouvel article correspond à l&apos;une de vos recherches actives.
      </p>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {searches === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : searches.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Aucune recherche enregistrée"
          description="Depuis le catalogue, filtrez comme vous le souhaitez puis appuyez sur « Enregistrer cette recherche »."
        />
      ) : (
        <div className="space-y-3">
          {searches.map((search) => (
            <Card key={search.id}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading font-bold text-ink">{search.label || "Recherche"}</span>
                <Badge variant={search.isActive ? "success" : "neutral"}>
                  {search.isActive ? "active" : "inactive"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted">{describe(search)}</p>
              <div className="mt-3 flex items-center gap-1.5">
                <IconActionButton
                  icon={Power}
                  label={search.isActive ? "Désactiver" : "Activer"}
                  tone={search.isActive ? "warning" : "success"}
                  showLabel
                  loading={busyId === search.id}
                  onClick={() => toggleActive(search)}
                />
                <IconActionButton
                  icon={Trash2}
                  label="Supprimer"
                  tone="danger"
                  showLabel
                  loading={busyId === search.id}
                  onClick={() => remove(search)}
                />
                <Link href={searchToHref(search)} className="ml-auto">
                  <IconActionButton
                    icon={ExternalLink}
                    label="Voir les résultats"
                    tone="neutral"
                    onClick={() => {}}
                  />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
