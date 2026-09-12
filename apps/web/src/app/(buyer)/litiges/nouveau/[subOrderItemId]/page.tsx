"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

export default function NewDisputePage() {
  const router = useRouter();
  const params = useParams<{ subOrderItemId: string }>();

  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<{ url: string; previewUrl: string; uploading: boolean }[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadError(null);

    const placeholders = files.map(() => ({ url: "", previewUrl: "", uploading: true }));
    setPhotos((prev) => [...prev, ...placeholders]);

    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));

    try {
      const result = await apiProxy("/uploads/dispute-photos", { method: "POST", body: formData });
      setPhotos((prev) => {
        const withoutPlaceholders = prev.filter((p) => !p.uploading || p.url);
        return [
          ...withoutPlaceholders,
          ...result.urls.map((url: string, i: number) => ({ url, previewUrl: result.previewUrls[i], uploading: false })),
        ];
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
      setError("Ajoutez au moins une photo à l'appui de votre signalement.");
      return;
    }

    setSubmitting(true);
    try {
      const dispute = await apiProxy("/disputes", {
        method: "POST",
        body: JSON.stringify({
          subOrderItemId: params.subOrderItemId,
          reason,
          description,
          photoUrls,
        }),
      });
      router.push(`/litiges/${dispute.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Signaler un problème" backHref="/commandes" />
      <p className="mb-6 text-sm text-muted">
        Vous disposez de 2h après réception pour signaler un défaut. Décrivez le problème et
        joignez des photos.
      </p>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="reason">Motif</Label>
            <Input
              id="reason"
              placeholder="Ex. Article différent de la description"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="description">Description détaillée</Label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={4}
              className="w-full rounded-lg border border-neutral-300 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <Label>Photos ({photos.filter((p) => p.url).length}/8, au moins 1 requise)</Label>
            <div className="mb-2 flex flex-wrap gap-2">
              {photos.map((p, i) =>
                p.uploading ? (
                  <div
                    key={`uploading-${i}`}
                    className="flex h-20 w-20 items-center justify-center rounded-lg bg-neutral-100 text-xs text-neutral-400"
                  >
                    ...
                  </div>
                ) : (
                  <div key={p.url} className="relative h-20 w-20 overflow-hidden rounded-lg border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(p.url)}
                      className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-bl bg-black/60 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                ),
              )}
            </div>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handlePhotoChange} />
            <FieldError message={uploadError ?? undefined} />
          </div>

          <FieldError message={error ?? undefined} />

          <Button type="submit" variant="danger" className="w-full" size="lg" loading={submitting}>
            Envoyer le signalement
          </Button>
        </form>
      </Card>
    </main>
  );
}
