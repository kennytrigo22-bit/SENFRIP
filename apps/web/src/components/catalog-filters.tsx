"use client";

import { FormEvent, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, ChevronDown, BellPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiPublic, apiProxy, ApiError } from "@/lib/api";

interface Category {
  id: string;
  parentId: string | null;
  name: string;
}
interface Grade {
  id: string;
  label: string;
}

const SORT_LABELS: Record<string, string> = {
  recent: "Plus récent",
  price_asc: "Prix croissant",
  price_desc: "Prix décroissant",
};

export function CatalogFilters({ resultsCount }: { resultsCount?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [categoryId, setCategoryId] = useState(searchParams.get("categoryId") ?? "");
  const [gradeId, setGradeId] = useState(searchParams.get("gradeId") ?? "");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "recent");

  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveLabel, setSaveLabel] = useState("");
  const [savingSearch, setSavingSearch] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ text: string; error: boolean } | null>(null);

  useEffect(() => {
    apiPublic("/categories").then(setCategories).catch(() => setCategories([]));
    apiPublic("/grades").then(setGrades).catch(() => setGrades([]));
  }, []);

  function applyFilters(e?: FormEvent) {
    e?.preventDefault();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categoryId) params.set("categoryId", categoryId);
    if (gradeId) params.set("gradeId", gradeId);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (sort && sort !== "recent") params.set("sort", sort);
    router.push(`${pathname}?${params.toString()}`);
    setOpen(false);
  }

  function reset() {
    setQ("");
    setCategoryId("");
    setGradeId("");
    setMinPrice("");
    setMaxPrice("");
    setSort("recent");
    router.push(pathname);
    setOpen(false);
  }

  function setSortAndApply(next: string) {
    setSort(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "recent") params.delete("sort");
    else params.set("sort", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  const hasActiveFilters = Boolean(categoryId || gradeId || minPrice || maxPrice || sort !== "recent");
  const canSaveSearch = Boolean(q || categoryId || gradeId || minPrice || maxPrice);

  async function saveSearch() {
    setSavingSearch(true);
    setSaveMessage(null);
    try {
      await apiProxy("/saved-searches", {
        method: "POST",
        body: JSON.stringify({
          label: saveLabel.trim() || undefined,
          q: searchParams.get("q") || undefined,
          categoryId: searchParams.get("categoryId") || undefined,
          gradeId: searchParams.get("gradeId") || undefined,
          minPrice: searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined,
          maxPrice: searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined,
        }),
      });
      setSaveMessage({
        text: "Recherche enregistrée — vous serez alerté des nouvelles annonces correspondantes.",
        error: false,
      });
      setShowSaveForm(false);
      setSaveLabel("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
      setSaveMessage({
        text: err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement.",
        error: true,
      });
    } finally {
      setSavingSearch(false);
    }
  }

  return (
    <div className="mb-4">
      <form onSubmit={applyFilters} className="relative mb-3">
        <Search size={18} strokeWidth={2} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher des articles, marques..."
          className="h-12 w-full rounded-full border border-border bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600"
        />
      </form>

      <div className="scrollbar-none -mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "relative flex h-11 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors",
            open || hasActiveFilters
              ? "border-brand-600 bg-brand-600 text-white"
              : "border-border bg-surface text-muted hover:bg-surface-soft",
          )}
        >
          <SlidersHorizontal size={16} strokeWidth={2.25} />
          Filtres
          {hasActiveFilters && !open && (
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-accent-500" />
          )}
        </button>
        <span className="h-6 w-px flex-shrink-0 bg-border" />
        {["Prix", "Taille", "État", "Catégorie"].map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => setOpen(true)}
            className="h-11 flex-shrink-0 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-sm font-semibold text-muted transition-colors hover:bg-surface-soft"
          >
            {label}
          </button>
        ))}
      </div>

      {open && (
        <div className="mt-3 space-y-4 rounded-card bg-surface-soft p-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink">Catégorie</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-ink"
            >
              <option value="">Toutes</option>
              {categories
                .filter((c) => !c.parentId)
                .map((parent) => (
                  <optgroup key={parent.id} label={parent.name}>
                    <option value={parent.id}>Toute la catégorie</option>
                    {categories
                      .filter((c) => c.parentId === parent.id)
                      .map((child) => (
                        <option key={child.id} value={child.id}>
                          {child.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-ink">Grade d&apos;état</label>
            <select
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-ink"
            >
              <option value="">Tous</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="Prix min"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted"
            />
            <input
              type="number"
              placeholder="Prix max"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="button" onClick={() => applyFilters()} className="flex-1">
              Appliquer
            </Button>
            <Button type="button" variant="outline" onClick={reset}>
              Réinitialiser
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm text-muted">
          {resultsCount !== undefined ? `${resultsCount} résultat${resultsCount > 1 ? "s" : ""}` : ""}
        </span>
        <div className="relative">
          <select
            value={sort}
            onChange={(e) => setSortAndApply(e.target.value)}
            className="appearance-none bg-transparent pr-5 text-sm font-semibold text-brand-600 focus:outline-none"
          >
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                Trier par : {label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-brand-600" />
        </div>
      </div>

      {canSaveSearch && (
        <div className="mt-2">
          {!showSaveForm ? (
            <button
              type="button"
              onClick={() => setShowSaveForm(true)}
              className="flex items-center gap-1 text-xs font-semibold text-brand-600"
            >
              <BellPlus size={14} strokeWidth={2.25} />
              Enregistrer cette recherche
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                value={saveLabel}
                onChange={(e) => setSaveLabel(e.target.value)}
                placeholder="Nom (optionnel)"
                className="h-10 flex-1 rounded-full border border-border bg-surface px-3 text-xs text-ink placeholder:text-muted"
              />
              <Button type="button" size="sm" onClick={saveSearch} loading={savingSearch}>
                Enregistrer
              </Button>
            </div>
          )}
          {saveMessage && (
            <p className={cn("mt-1.5 text-xs", saveMessage.error ? "text-danger" : "text-success")}>
              {saveMessage.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
