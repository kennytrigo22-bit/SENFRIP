"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { VoiceRecorder } from "@/components/voice-recorder";
import { apiProxy, ApiError } from "@/lib/api";
import { TICKET_CATEGORY_LABELS } from "@/lib/ticket-status";

const selectClass =
  "h-12 w-full rounded-2xl border border-neutral-200 bg-surface px-4 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function NewTicketPage() {
  const router = useRouter();
  const [category, setCategory] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<{ url: string; previewUrl: string; uploading: boolean }[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);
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
      const result = await apiProxy("/uploads/ticket-photos", { method: "POST", body: formData });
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

    if (!category) {
      setError("Choisissez une catégorie.");
      return;
    }

    if (!text.trim() && !voiceNoteUrl) {
      setError("Décrivez votre problème par écrit ou par note vocale.");
      return;
    }

    setSubmitting(true);
    try {
      const ticket = await apiProxy("/tickets", {
        method: "POST",
        body: JSON.stringify({
          category,
          subject,
          text,
          photoUrls: photos.filter((p) => p.url).map((p) => p.url),
          voiceNoteUrl: voiceNoteUrl ?? undefined,
        }),
      });
      router.push(`/support/${ticket.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Nouveau ticket" backHref="/support" />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="category">Catégorie</Label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
            className={selectClass}
          >
            <option value="">—</option>
            {Object.entries(TICKET_CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="subject">Sujet</Label>
          <Input
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            minLength={3}
            maxLength={150}
            required
          />
        </div>

        <div>
          <Label>Comment souhaitez-vous nous expliquer votre problème ?</Label>
          <p className="-mt-1 mb-2 text-xs text-muted">Par écrit, à l&apos;oral, ou les deux — comme vous préférez.</p>
          <VoiceRecorder onRecorded={setVoiceNoteUrl} />
        </div>

        <div>
          <Label htmlFor="text">Message écrit {voiceNoteUrl && <span className="font-normal text-muted">(optionnel)</span>}</Label>
          <textarea
            id="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={2000}
            className="w-full rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <div>
          <Label>Photos (optionnel, 5 max)</Label>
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
                  <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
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
            {photos.filter((p) => p.url).length < 5 && (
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

        <FieldError message={error ?? undefined} />

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Envoyer le ticket
        </Button>
      </form>
    </main>
  );
}
