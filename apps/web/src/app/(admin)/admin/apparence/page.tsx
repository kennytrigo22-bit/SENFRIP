"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageUp, Pencil, Power, RotateCcw, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface SiteImageRow {
  key: string;
  label: string;
  url: string;
  defaultUrl: string;
  isCustom: boolean;
}

interface Slide {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  isActive: boolean;
}

type SlideForm = Omit<Slide, "id" | "isActive">;

const EMPTY_FORM: SlideForm = { imageUrl: "", title: "", subtitle: "", ctaLabel: "", ctaHref: "/" };

const errorMessage = (err: unknown) => (err instanceof ApiError ? err.message : "Une erreur est survenue.");

// Envoie l'image choisie sur le stockage du site et renvoie son URL.
async function uploadSiteImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const { url } = await apiProxy("/uploads/site-image", { method: "POST", body });
  return url;
}

export default function AdminAppearancePage() {
  const [images, setImages] = useState<SiteImageRow[] | null>(null);
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [form, setForm] = useState<SlideForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingSlideImage, setUploadingSlideImage] = useState(false);
  const [savingSlide, setSavingSlide] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  function load() {
    apiProxy("/site-content/admin/images").then(setImages).catch((err) => setError(errorMessage(err)));
    apiProxy("/site-content/admin/slides").then(setSlides).catch((err) => setError(errorMessage(err)));
  }

  useEffect(load, []);

  async function replaceImage(key: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusyKey(key);
    try {
      const url = await uploadSiteImage(file);
      setImages(await apiProxy(`/site-content/admin/images/${key}`, { method: "PUT", body: JSON.stringify({ url }) }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyKey(null);
    }
  }

  async function resetImage(key: string) {
    setError(null);
    setBusyKey(key);
    try {
      setImages(await apiProxy(`/site-content/admin/images/${key}`, { method: "DELETE" }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyKey(null);
    }
  }

  async function pickSlideImage(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploadingSlideImage(true);
    try {
      const url = await uploadSiteImage(file);
      setForm((f) => ({ ...f, imageUrl: url }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploadingSlideImage(false);
    }
  }

  function startEdit(slide: Slide) {
    setEditingId(slide.id);
    setForm({
      imageUrl: slide.imageUrl,
      title: slide.title,
      subtitle: slide.subtitle,
      ctaLabel: slide.ctaLabel,
      ctaHref: slide.ctaHref,
    });
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function saveSlide(e: FormEvent) {
    e.preventDefault();
    if (!form.imageUrl) {
      setError("Choisissez une image pour la diapositive.");
      return;
    }
    setError(null);
    setSavingSlide(true);
    try {
      await apiProxy(editingId ? `/site-content/admin/slides/${editingId}` : "/site-content/admin/slides", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      cancelEdit();
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSavingSlide(false);
    }
  }

  async function slideAction(path: string, method: string, body?: object) {
    setError(null);
    try {
      const result = await apiProxy(path, { method, body: body ? JSON.stringify(body) : undefined });
      if (Array.isArray(result)) setSlides(result);
      else load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Apparence du site" backHref="/admin" />
      <p className="-mt-2 mb-6 text-sm text-muted">
        Les changements apparaissent sur le site en moins d&apos;une minute. Formats acceptés : JPEG, PNG ou WebP,
        8 Mo maximum.
      </p>
      <FieldError message={error ?? undefined} />

      <section className="mb-10">
        <h2 className="mb-3 font-heading text-lg font-bold text-ink">Images du site</h2>
        {images === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((image) => (
              <Card key={image.key}>
                <div className="mb-3 flex h-40 items-center justify-center overflow-hidden rounded-xl bg-surface-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt="" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{image.label}</span>
                  {image.isCustom && <Badge variant="neutral">personnalisée</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={busyKey === image.key}
                      onChange={(e) => {
                        replaceImage(image.key, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent-50 px-3 text-xs font-semibold text-accent-600 hover:bg-accent-100 dark:bg-accent-500/15 dark:text-accent-400">
                      <ImageUp size={15} />
                      {busyKey === image.key ? "Envoi..." : "Remplacer"}
                    </span>
                  </label>
                  {image.isCustom && (
                    <IconActionButton
                      icon={RotateCcw}
                      label="Rétablir l'image d'origine"
                      showLabel
                      disabled={busyKey === image.key}
                      onClick={() => resetImage(image.key)}
                    />
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-heading text-lg font-bold text-ink">Carrousel de la page d&apos;accueil</h2>
        <div className="lg:grid lg:grid-cols-[380px_1fr] lg:items-start lg:gap-6">
          <div ref={formRef}>
            <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
              <h3 className="mb-3 font-heading font-bold text-ink">
                {editingId ? "Modifier la diapositive" : "Ajouter une diapositive"}
              </h3>
              <form onSubmit={saveSlide} className="space-y-3">
                <div>
                  <Label>Image (format paysage conseillé, 1600 px de large)</Label>
                  <label className="mt-1 flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-surface-soft text-sm text-muted hover:border-brand-400">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        pickSlideImage(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    {uploadingSlideImage ? (
                      "Envoi de l'image..."
                    ) : form.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex items-center gap-2">
                        <ImageUp size={18} /> Choisir une image
                      </span>
                    )}
                  </label>
                </div>
                <div>
                  <Label htmlFor="title">Titre</Label>
                  <Input id="title" maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="subtitle">Sous-titre</Label>
                  <Input id="subtitle" maxLength={160} value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="ctaLabel">Texte du bouton</Label>
                    <Input id="ctaLabel" maxLength={40} value={form.ctaLabel} onChange={(e) => setForm({ ...form, ctaLabel: e.target.value })} required />
                  </div>
                  <div>
                    <Label htmlFor="ctaHref">Lien du bouton</Label>
                    <Input id="ctaHref" placeholder="/catalogue" value={form.ctaHref} onChange={(e) => setForm({ ...form, ctaHref: e.target.value })} required />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" loading={savingSlide} disabled={uploadingSlideImage}>
                    {editingId ? "Enregistrer" : "Ajouter"}
                  </Button>
                  {editingId && (
                    <Button type="button" variant="ghost" onClick={cancelEdit}>
                      Annuler
                    </Button>
                  )}
                </div>
              </form>
            </Card>
          </div>

          {slides === null ? (
            <p className="text-sm text-muted">Chargement...</p>
          ) : slides.length === 0 ? (
            <p className="text-sm text-muted">Aucune diapositive : le carrousel est masqué sur la page d&apos;accueil.</p>
          ) : (
            <div className="space-y-3">
              {slides.map((slide, i) => (
                <Card key={slide.id} className="flex flex-col gap-3 sm:flex-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={slide.imageUrl} alt="" className="h-28 w-full flex-shrink-0 rounded-xl object-cover sm:w-44" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {i + 1}. {slide.title}
                      </span>
                      {!slide.isActive && <Badge variant="neutral">masquée</Badge>}
                    </div>
                    <p className="mt-0.5 text-sm text-muted">{slide.subtitle}</p>
                    <p className="mt-1 text-xs text-muted">
                      Bouton « {slide.ctaLabel} » → {slide.ctaHref}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <IconActionButton icon={Pencil} label="Modifier" tone="brand" showLabel onClick={() => startEdit(slide)} />
                      <IconActionButton
                        icon={Power}
                        label={slide.isActive ? "Masquer" : "Afficher"}
                        tone={slide.isActive ? "warning" : "success"}
                        showLabel
                        onClick={() => slideAction(`/site-content/admin/slides/${slide.id}`, "PATCH", { isActive: !slide.isActive })}
                      />
                      <IconActionButton
                        icon={ArrowUp}
                        label="Monter"
                        disabled={i === 0}
                        onClick={() => slideAction(`/site-content/admin/slides/${slide.id}/move/up`, "POST")}
                      />
                      <IconActionButton
                        icon={ArrowDown}
                        label="Descendre"
                        disabled={i === slides.length - 1}
                        onClick={() => slideAction(`/site-content/admin/slides/${slide.id}/move/down`, "POST")}
                      />
                      <IconActionButton
                        icon={Trash2}
                        label="Supprimer"
                        tone="danger"
                        onClick={() => {
                          if (window.confirm(`Supprimer la diapositive « ${slide.title} » ?`)) {
                            slideAction(`/site-content/admin/slides/${slide.id}`, "DELETE");
                          }
                        }}
                      />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
