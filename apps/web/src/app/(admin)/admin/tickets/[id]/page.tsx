"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Camera, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { VoiceRecorder } from "@/components/voice-recorder";
import { apiProxy, ApiError } from "@/lib/api";
import { TICKET_STATUS_LABELS, TICKET_CATEGORY_LABELS } from "@/lib/ticket-status";

const STATUS_OPTIONS = ["OUVERT", "EN_COURS", "RESOLU", "FERME"] as const;

interface Message {
  id: string;
  authorId: string;
  isAdminReply: boolean;
  text: string | null;
  photoUrls: string[];
  voiceNoteUrl: string | null;
  createdAt: string;
  author: { firstName: string | null; lastName: string | null };
}

interface TicketDetail {
  id: string;
  ticketNumber: string;
  subject: string;
  category: string;
  status: string;
  user: { firstName: string | null; lastName: string | null; phone: string | null; email: string | null };
  messages: Message[];
}

export default function AdminTicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const bottomRef = useRef<HTMLDivElement>(null);

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);

  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<{ url: string; previewUrl: string; uploading: boolean }[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  function load() {
    apiProxy(`/tickets/${id}`)
      .then(setTicket)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [id]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [ticket?.messages.length]);

  async function changeStatus(status: string) {
    setStatusBusy(true);
    try {
      await apiProxy(`/admin/tickets/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setStatusBusy(false);
    }
  }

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

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const photoUrls = photos.filter((p) => p.url).map((p) => p.url);
    if (!text.trim() && photoUrls.length === 0 && !voiceNoteUrl) {
      setError("Ajoutez du texte, une photo ou une note vocale.");
      return;
    }

    setSending(true);
    try {
      await apiProxy(`/tickets/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({
          text: text.trim() || undefined,
          photoUrls: photoUrls.length ? photoUrls : undefined,
          voiceNoteUrl: voiceNoteUrl ?? undefined,
        }),
      });
      setText("");
      setPhotos([]);
      setVoiceNoteUrl(null);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSending(false);
    }
  }

  if (!ticket) {
    return (
      <main className="mx-auto w-full max-w-2xl px-5 py-6">
        <PageHeader title="Ticket" backHref="/admin/tickets" />
        {error ? <p className="text-sm text-danger">{error}</p> : <p className="text-sm text-muted">Chargement...</p>}
      </main>
    );
  }

  const status = TICKET_STATUS_LABELS[ticket.status] ?? { label: ticket.status, variant: "neutral" as const };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col px-5 py-6" style={{ minHeight: "calc(100dvh - 2rem)" }}>
      <PageHeader
        title={ticket.ticketNumber}
        backHref="/admin/tickets"
        action={<Badge variant={status.variant}>{status.label}</Badge>}
      />

      <div className="mb-4">
        <p className="text-sm font-semibold text-ink">{ticket.subject}</p>
        <p className="text-xs text-muted">
          {TICKET_CATEGORY_LABELS[ticket.category] ?? ticket.category} · {ticket.user.firstName}{" "}
          {ticket.user.lastName} ({ticket.user.phone ?? ticket.user.email})
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s}
            onClick={() => changeStatus(s)}
            disabled={statusBusy || ticket.status === s}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-100 ${
              ticket.status === s ? "bg-ink text-bg" : "bg-surface-soft text-ink"
            }`}
          >
            {TICKET_STATUS_LABELS[s].label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3">
        {ticket.messages.map((m) => (
          <div key={m.id} className={`flex ${m.isAdminReply ? "justify-end" : "justify-start"}`}>
            <Card
              className={`max-w-[85%] space-y-2 ${m.isAdminReply ? "border-transparent bg-brand-600" : "bg-surface-soft"}`}
            >
              <p className={`text-[11px] font-semibold ${m.isAdminReply ? "text-white/70" : "text-muted"}`}>
                {m.isAdminReply ? "KatiKati" : `${m.author.firstName ?? "Client"}`} ·{" "}
                {new Date(m.createdAt).toLocaleString("fr-FR")}
              </p>
              {m.text && <p className={`text-sm ${m.isAdminReply ? "text-white" : "text-ink"}`}>{m.text}</p>}
              {m.photoUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {m.photoUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  ))}
                </div>
              )}
              {m.voiceNoteUrl && <audio src={m.voiceNoteUrl} controls className="h-9 w-full max-w-[220px]" />}
            </Card>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="mt-4 space-y-2 border-t border-border pt-4">
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {photos.map((p, i) =>
              p.uploading ? (
                <div
                  key={`uploading-${i}`}
                  className="flex h-14 w-14 items-center justify-center rounded-xl bg-surface-soft text-xs text-muted"
                >
                  ...
                </div>
              ) : (
                <div key={p.url} className="relative h-14 w-14 overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(p.url)}
                    aria-label="Retirer la photo"
                    className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/60 text-white"
                  >
                    <X size={10} strokeWidth={2.5} />
                  </button>
                </div>
              ),
            )}
          </div>
        )}
        <FieldError message={uploadError ?? undefined} />

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Votre réponse..."
          rows={2}
          maxLength={2000}
          className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />

        <div className="flex items-center gap-2">
          <label className="flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-ink text-ink">
            <Camera size={16} strokeWidth={2} />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
          <VoiceRecorder onRecorded={setVoiceNoteUrl} />
          <Button type="submit" className="ml-auto" loading={sending}>
            Répondre
          </Button>
        </div>

        <FieldError message={error ?? undefined} />
      </form>
    </main>
  );
}
