"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserX, ShieldOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface BlockedUser {
  id: string;
  blocked: { id: string; firstName: string | null; lastName: string | null; avatarUrl: string | null };
}

export default function BlockagesPage() {
  const router = useRouter();
  const [blocks, setBlocks] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    apiProxy("/blocks/mine")
      .then(setBlocks)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.push("/connexion");
          return;
        }
        setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
  }

  useEffect(load, []);

  async function unblock(userId: string) {
    setBusyId(userId);
    try {
      await apiProxy(`/blocks/${userId}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6 lg:max-w-2xl lg:px-8">
      <PageHeader title="Utilisateurs bloqués" backHref="/dashboard" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {blocks === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : blocks.length === 0 ? (
        <EmptyState
          icon={ShieldOff}
          title="Aucun utilisateur bloqué"
          description="Les personnes que vous bloquez depuis un fil de discussion ou une boutique apparaîtront ici."
        />
      ) : (
        <div className="space-y-2">
          {blocks.map((b) => (
            <Card key={b.id} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-ink">
                {b.blocked.firstName} {b.blocked.lastName}
              </span>
              <IconActionButton
                icon={UserX}
                label="Débloquer"
                tone="neutral"
                showLabel
                loading={busyId === b.blocked.id}
                onClick={() => unblock(b.blocked.id)}
              />
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
