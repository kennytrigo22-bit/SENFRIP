"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { apiProxy, ApiError } from "@/lib/api";

function formatRemaining(ms: number) {
  if (ms <= 0) return "Délai expiré — validation automatique en cours";
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min restantes` : `${minutes} min restantes`;
}

export function ValidateSubOrderButton({
  subOrderId,
  validationDeadlineAt,
}: {
  subOrderId: string;
  validationDeadlineAt: string;
}) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(() => new Date(validationDeadlineAt).getTime() - Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(new Date(validationDeadlineAt).getTime() - Date.now());
    }, 30_000);
    return () => clearInterval(interval);
  }, [validationDeadlineAt]);

  async function handleValidate() {
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy(`/sub-orders/${subOrderId}/validate`, { method: "POST" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-2 rounded-lg bg-warning-50 p-3">
      <p className="text-xs text-neutral-600">
        Signalez un problème dans les 2h suivant la réception, sans quoi l&apos;article est
        automatiquement considéré conforme. {formatRemaining(remaining)}.
      </p>
      <Button size="sm" className="mt-2" onClick={handleValidate} loading={submitting}>
        Confirmer la conformité
      </Button>
      {error && <Alert variant="danger" className="mt-2">{error}</Alert>}
    </div>
  );
}
