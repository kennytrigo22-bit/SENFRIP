"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Mic, Square, Trash2, Loader2, Play, Pause } from "lucide-react";
import { apiProxy, ApiError } from "@/lib/api";

type Status = "idle" | "recording" | "uploading" | "ready";

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function VoiceRecorder({ onRecorded }: { onRecorded: (url: string | null) => void }) {
  const [status, setStatus] = useState<Status>("idle");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function startRecording() {
    setError(null);
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError("L'enregistrement audio n'est pas disponible sur ce navigateur.");
      return;
    }
    // Si le micro a déjà été bloqué pour ce site lors d'un essai précédent,
    // le navigateur ne réaffiche plus jamais la demande d'autorisation — il
    // faut le débloquer manuellement dans les réglages du site. On détecte
    // ce cas à l'avance pour donner un message clair au lieu de laisser
    // l'utilisateur croire que le clic n'a rien fait.
    if (navigator.permissions?.query) {
      try {
        const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
        if (status.state === "denied") {
          setError(
            "Le microphone est bloqué pour ce site. Cliquez sur l'icône de cadenas à côté de l'adresse du site, autorisez le microphone, puis réessayez.",
          );
          return;
        }
      } catch {
        // API Permissions non supportée pour "microphone" sur ce navigateur
        // (ex. Safari) — on tente directement getUserMedia ci-dessous.
      }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setPreviewUrl(URL.createObjectURL(blob));
        setStatus("uploading");
        try {
          const formData = new FormData();
          const extension = mimeType === "audio/webm" ? "webm" : "mp4";
          formData.append("file", blob, `voice-note.${extension}`);
          const result = await apiProxy("/uploads/voice-note", { method: "POST", body: formData });
          onRecorded(result.url);
          setStatus("ready");
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Échec de l'envoi de la note vocale.");
          setStatus("idle");
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setStatus("recording");
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError("Micro bloqué — autorisez l'accès au microphone dans les réglages de votre navigateur.");
      } else if (name === "NotFoundError") {
        setError("Aucun microphone détecté sur cet appareil.");
      } else {
        setError("Micro non accessible — vérifiez les autorisations de votre navigateur.");
      }
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
  }

  function discard() {
    setPreviewUrl(null);
    onRecorded(null);
    setStatus("idle");
    setPlaying(false);
  }

  function togglePlayback() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  }

  if (status === "ready" && previewUrl) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-soft px-4 py-3">
        <button
          type="button"
          onClick={togglePlayback}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-600 text-white"
        >
          {playing ? <Pause size={16} strokeWidth={2.25} /> : <Play size={16} strokeWidth={2.25} className="ml-0.5" />}
        </button>
        <audio
          ref={audioRef}
          src={previewUrl}
          className="hidden"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
        <div className="flex-1">
          <p className="text-sm font-semibold text-ink">Note vocale enregistrée</p>
          <p className="text-xs text-muted">{formatDuration(elapsed)}</p>
        </div>
        <button
          type="button"
          onClick={discard}
          aria-label="Supprimer la note vocale"
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-red-50 text-danger hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40"
        >
          <Trash2 size={15} strokeWidth={2.25} />
        </button>
      </div>
    );
  }

  return (
    <div>
      {status === "recording" ? (
        <button
          type="button"
          onClick={stopRecording}
          className="flex w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/40 dark:bg-red-900/20"
        >
          <span className="relative flex h-10 w-10 flex-shrink-0 items-center justify-center">
            <motion.span
              className="absolute inset-0 rounded-full bg-danger/30"
              animate={{ scale: [1, 1.6], opacity: [0.6, 0] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
            />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-danger text-white">
              <Square size={14} strokeWidth={2.5} fill="currentColor" />
            </span>
          </span>
          <span className="flex-1 text-left">
            <span className="block text-sm font-bold text-danger">Enregistrement en cours...</span>
            <span className="block text-xs text-danger/70">{formatDuration(elapsed)} — touchez pour arrêter</span>
          </span>
        </button>
      ) : status === "uploading" ? (
        <div className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface-soft px-4 py-3">
          <Loader2 size={20} className="flex-shrink-0 animate-spin text-brand-600" />
          <span className="text-sm font-semibold text-ink">Envoi de la note vocale...</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={startRecording}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-border px-4 py-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-900/10"
        >
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            <Mic size={18} strokeWidth={2.25} />
          </span>
          <span className="flex-1">
            <span className="block text-sm font-bold text-ink">Enregistrer un message vocal</span>
            <span className="block text-xs text-muted">Expliquez votre problème à l&apos;oral</span>
          </span>
        </button>
      )}
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
