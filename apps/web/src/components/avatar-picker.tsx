"use client";

import { ChangeEvent, useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { apiProxy, ApiError } from "@/lib/api";

export function AvatarPicker({
  initialUrl,
  initials,
  onUpdated,
}: {
  initialUrl: string | null;
  initials: string;
  onUpdated?: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { url } = await apiProxy("/uploads/avatar", { method: "POST", body: formData });
      await apiProxy("/users/me", { method: "PATCH", body: JSON.stringify({ avatarUrl: url }) });
      setAvatarUrl(url);
      onUpdated?.(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Échec de l'envoi de la photo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="group relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-heading text-lg font-extrabold text-brand-700"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          initials || "?"
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
          {uploading ? (
            <Loader2 size={18} className="animate-spin text-white" />
          ) : (
            <Camera size={18} className="text-white" />
          )}
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white ring-2 ring-surface">
          <Camera size={12} strokeWidth={2.5} />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        className="hidden"
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
