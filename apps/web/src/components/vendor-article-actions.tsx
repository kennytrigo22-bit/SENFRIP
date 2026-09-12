"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { apiProxy, ApiError } from "@/lib/api";

const EDITABLE_STATUSES = ["BROUILLON", "EN_ATTENTE_MODERATION", "EN_LIGNE", "RETIRE", "REFUSE"];

export function VendorArticleActions({ articleId, status }: { articleId: string; status: string }) {
  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!EDITABLE_STATUSES.includes(status)) return null;

  async function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      await apiProxy(`/articles/${articleId}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
      setDeleting(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center gap-1.5">
        <Link href={`/vendeur/articles/${articleId}/modifier`}>
          <IconActionButton icon={Pencil} label="Modifier" tone="brand" showLabel />
        </Link>
        {status !== "RETIRE" && (
          <IconActionButton
            icon={Trash2}
            label={confirmingDelete ? "Confirmer ?" : "Supprimer"}
            tone="danger"
            showLabel
            onClick={handleDelete}
            loading={deleting}
          />
        )}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
