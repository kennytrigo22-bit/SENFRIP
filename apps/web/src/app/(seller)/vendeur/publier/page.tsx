"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiPublic, apiProxy, ApiError } from "@/lib/api";

const selectClass =
  "h-12 w-full rounded-2xl border border-neutral-200 bg-surface px-4 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

interface Category {
  id: string;
  parentId: string | null;
  name: string;
  requiresSize: boolean;
  requiresBrand: boolean;
}

interface Grade {
  id: string;
  label: string;
  description: string;
}

interface Brand {
  id: string;
  name: string;
}

interface SizeOption {
  id: string;
  value: string;
}

export default function PublishArticlePage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [sizeOptions, setSizeOptions] = useState<SizeOption[]>([]);
  const [needsCgvAcceptance, setNeedsCgvAcceptance] = useState(false);

  const [parentCategoryId, setParentCategoryId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [brand, setBrand] = useState("");
  const [sizeOptionId, setSizeOptionId] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [sizeMode, setSizeMode] = useState<"list" | "other">("list");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [acceptCgv, setAcceptCgv] = useState(false);

  const [rates, setRates] = useState<{ commissionRatePercent: number; vendorSharePercent: number } | null>(null);

  const [photos, setPhotos] = useState<{ url: string; uploading: boolean }[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiPublic("/categories").then(setCategories).catch(() => setCategories([]));
    apiPublic("/brands").then(setBrands).catch(() => setBrands([]));
    apiPublic("/articles/pricing?price=1000").then(setRates).catch(() => undefined);
    apiProxy("/agreements/accepted/CGV_VENDEUR")
      .then((r) => setNeedsCgvAcceptance(!r.accepted))
      .catch(() => setNeedsCgvAcceptance(true));
  }, []);

  // Les tailles proposées dépendent de la catégorie — quand la liste est
  // vide (catégorie sans tailles configurées), on retombe sur la saisie
  // libre existante.
  useEffect(() => {
    setSizeMode("list");
    setCustomSize("");
    if (!categoryId) {
      setSizeOptions([]);
      setSizeOptionId("");
      return;
    }
    apiPublic(`/size-options?categoryId=${categoryId}`)
      .then((result: SizeOption[]) => {
        setSizeOptions(result);
        setSizeOptionId((current) => (result.some((s) => s.id === current) ? current : ""));
      })
      .catch(() => setSizeOptions([]));
  }, [categoryId]);

  // Les grades applicables dépendent de la catégorie choisie (un grade peut
  // être scopé, ex. "Fonctionnel, testé" pour l'électronique) — on recharge
  // à chaque changement et on réinitialise la sélection si elle n'est plus
  // valable pour la nouvelle catégorie.
  useEffect(() => {
    if (!categoryId) {
      setGrades([]);
      setGradeId("");
      return;
    }
    apiPublic(`/grades?categoryId=${categoryId}`)
      .then((result: Grade[]) => {
        setGrades(result);
        setGradeId((current) => (result.some((g) => g.id === current) ? current : ""));
      })
      .catch(() => setGrades([]));
  }, [categoryId]);

  const parentCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);
  const subCategories = useMemo(
    () => categories.filter((c) => c.parentId === parentCategoryId),
    [categories, parentCategoryId],
  );
  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId),
    [categories, categoryId],
  );

  const priceNumber = parseInt(price, 10) || 0;
  const commissionAmount =
    rates && priceNumber > 0 ? Math.round((priceNumber * rates.commissionRatePercent) / 100) : 0;
  const sellerNetAmount = priceNumber > 0 ? priceNumber - commissionAmount : 0;

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadError(null);

    const placeholders = files.map(() => ({ url: "", uploading: true }));
    setPhotos((prev) => [...prev, ...placeholders]);

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));

    try {
      const result = await apiProxy("/uploads/article-photos", { method: "POST", body: formData });
      setPhotos((prev) => {
        const withoutPlaceholders = prev.filter((p) => !p.uploading || p.url);
        return [...withoutPlaceholders, ...result.urls.map((url: string) => ({ url, uploading: false }))];
      });
    } catch (err) {
      setPhotos((prev) => prev.filter((p) => p.url));
      setUploadError(err instanceof ApiError ? err.message : "Échec de l'envoi des photos.");
    } finally {
      e.target.value = "";
    }
  }

  function removePhoto(url: string) {
    setPhotos((prev) => prev.filter((p) => p.url !== url));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const photoUrls = photos.filter((p) => p.url).map((p) => p.url);
    if (photoUrls.length === 0) {
      setError("Ajoutez au moins une photo.");
      return;
    }
    if (!categoryId) {
      setError("Choisissez une catégorie et une sous-catégorie.");
      return;
    }

    setSubmitting(true);
    try {
      await apiProxy("/articles", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          gradeId,
          title,
          description,
          brand: brand || undefined,
          size: sizeOptionId ? undefined : customSize || undefined,
          sizeOptionId: sizeOptionId || undefined,
          price: priceNumber,
          photoUrls,
          quantity: parseInt(quantity, 10) || 1,
          acceptCgv: needsCgvAcceptance ? acceptCgv : undefined,
        }),
      });
      router.push("/vendeur/articles?publie=1");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Publier un article" backHref="/vendeur" />
      <p className="mb-6 text-sm text-neutral-500">
        Quelques informations suffisent — publication en moins de 2 minutes.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4 lg:rounded-card lg:border lg:border-border lg:bg-surface lg:p-8 lg:shadow-soft">
        <div>
          <Label>Photos ({photos.filter((p) => p.url).length}/8, 1 minimum, 3 à 5 recommandées)</Label>
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) =>
              p.uploading ? (
                <div
                  key={`uploading-${i}`}
                  className="flex h-20 w-20 items-center justify-center rounded-2xl bg-neutral-100 text-xs text-neutral-400"
                >
                  ...
                </div>
              ) : (
                <div key={p.url} className="relative h-20 w-20 overflow-hidden rounded-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(p.url)}
                    aria-label="Retirer la photo"
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white"
                  >
                    <X size={12} strokeWidth={2.5} />
                  </button>
                </div>
              ),
            )}
            {photos.filter((p) => p.url).length < 8 && (
              <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-neutral-200 text-neutral-400">
                <Camera size={20} strokeWidth={2} />
                <span className="text-[10px] font-semibold">Ajouter</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
          <FieldError message={uploadError ?? undefined} />
        </div>

        <div>
          <Label htmlFor="title">Titre</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div>
          <Label htmlFor="description">Description</Label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={3}
            className="w-full rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="category">Catégorie</Label>
            <select
              id="category"
              value={parentCategoryId}
              onChange={(e) => {
                const nextParentId = e.target.value;
                setParentCategoryId(nextParentId);
                // Une catégorie racine sans sous-catégorie (ex. "Meubles")
                // est directement sélectionnable — pas de deuxième niveau
                // à imposer dans ce cas.
                const hasChildren = categories.some((c) => c.parentId === nextParentId);
                setCategoryId(hasChildren ? "" : nextParentId);
              }}
              required
              className={selectClass}
            >
              <option value="">—</option>
              {parentCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {subCategories.length > 0 && (
            <div>
              <Label htmlFor="subcategory">Sous-catégorie</Label>
              <select
                id="subcategory"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
                className={selectClass}
              >
                <option value="">—</option>
                {subCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {selectedCategory?.requiresSize && (
            <div>
              <Label htmlFor="size">Taille</Label>
              {sizeOptions.length > 0 ? (
                <>
                  <select
                    id="size"
                    value={sizeMode === "other" ? "OTHER" : sizeOptionId}
                    onChange={(e) => {
                      if (e.target.value === "OTHER") {
                        setSizeMode("other");
                        setSizeOptionId("");
                      } else {
                        setSizeMode("list");
                        setSizeOptionId(e.target.value);
                        setCustomSize("");
                      }
                    }}
                    required
                    className={selectClass}
                  >
                    <option value="">—</option>
                    {sizeOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.value}
                      </option>
                    ))}
                    <option value="OTHER">Autre (préciser)</option>
                  </select>
                  {sizeMode === "other" && (
                    <Input
                      className="mt-2"
                      value={customSize}
                      onChange={(e) => setCustomSize(e.target.value)}
                      placeholder="Précisez la taille"
                      required
                    />
                  )}
                </>
              ) : (
                <Input id="size" value={customSize} onChange={(e) => setCustomSize(e.target.value)} required />
              )}
            </div>
          )}
          <div className={selectedCategory?.requiresSize ? "" : "col-span-2"}>
            <Label htmlFor="brand">Marque {selectedCategory?.requiresBrand ? "" : "(optionnel)"}</Label>
            <Input
              id="brand"
              list="brand-suggestions"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              required={selectedCategory?.requiresBrand}
            />
            <datalist id="brand-suggestions">
              {brands.map((b) => (
                <option key={b.id} value={b.name} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <Label htmlFor="grade">Grade d&apos;état</Label>
          <select
            id="grade"
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
            required
            className={selectClass}
          >
            <option value="">—</option>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="price">Prix de vente (FCFA)</Label>
            <Input
              id="price"
              type="number"
              min={1}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="quantity">Quantité disponible</Label>
            <Input
              id="quantity"
              type="number"
              min={1}
              max={500}
              inputMode="numeric"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </div>
        </div>
        {parseInt(quantity, 10) > 1 && (
          <p className="-mt-2 text-xs text-neutral-500">
            Lot de {quantity} exemplaires identiques — chacun sera vendu séparément.
          </p>
        )}

        {priceNumber > 0 && rates && (
          <Alert variant="neutral">
            Vous recevrez <strong>{sellerNetAmount.toLocaleString("fr-FR")} FCFA</strong> (commission
            KatiKati {rates.commissionRatePercent}% = {commissionAmount.toLocaleString("fr-FR")} FCFA)
          </Alert>
        )}

        {needsCgvAcceptance && (
          <label className="flex items-start gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-brand-600"
              checked={acceptCgv}
              onChange={(e) => setAcceptCgv(e.target.checked)}
            />
            <span>J&apos;accepte les Conditions Générales de Vente vendeur</span>
          </label>
        )}

        <FieldError message={error ?? undefined} />

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Publier l&apos;article
        </Button>
      </form>
    </main>
  );
}
