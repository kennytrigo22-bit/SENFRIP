"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/input";
import { apiProxy, ApiError } from "@/lib/api";

interface ExistingReview {
  rating: number;
  comment: string | null;
}

export function ReviewForm({ subOrderId }: { subOrderId: string }) {
  const [existing, setExisting] = useState<ExistingReview | null | undefined>(undefined);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiProxy(`/reviews/sub-order/${subOrderId}`)
      .then((r) => setExisting(r))
      .catch(() => setExisting(null));
  }, [subOrderId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const review = await apiProxy("/reviews", {
        method: "POST",
        body: JSON.stringify({ subOrderId, rating, comment: comment || undefined }),
      });
      setExisting(review);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  if (existing === undefined) return null;

  if (existing) {
    return (
      <Alert variant="success" className="mt-2">
        Vous avez laissé {"⭐".repeat(existing.rating)} {existing.comment && `— "${existing.comment}"`}
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 rounded-lg bg-neutral-50 p-3">
      <p className="mb-2 text-sm font-medium">Laisser un avis sur le vendeur</p>
      <div className="mb-2 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            className={`text-2xl ${n <= rating ? "opacity-100" : "opacity-30"}`}
            aria-label={`${n} étoiles`}
          >
            ⭐
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Commentaire (optionnel)"
        rows={2}
        className="w-full rounded-lg border border-neutral-300 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      <FieldError message={error ?? undefined} />
      <Button type="submit" size="sm" className="mt-2" loading={submitting}>
        Publier l&apos;avis
      </Button>
    </form>
  );
}
