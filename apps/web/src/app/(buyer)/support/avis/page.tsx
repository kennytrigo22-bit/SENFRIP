"use client";

import { FormEvent, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { FEEDBACK_CATEGORY_LABELS } from "@/lib/ticket-status";

const selectClass =
  "h-12 w-full rounded-2xl border border-neutral-200 bg-surface px-4 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function SiteFeedbackPage() {
  const [category, setCategory] = useState("");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!category) {
      setError("Choisissez une catégorie.");
      return;
    }
    setSubmitting(true);
    try {
      await apiProxy("/feedback", {
        method: "POST",
        body: JSON.stringify({
          category,
          rating: rating > 0 ? rating : undefined,
          message,
        }),
      });
      setSuccess(true);
      setCategory("");
      setRating(0);
      setMessage("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-6">
      <PageHeader title="Votre avis" backHref="/support" />
      <p className="mb-6 text-sm text-muted">
        Une suggestion, un avis sur le site, un problème rencontré ? Dites-nous tout.
      </p>

      {success && (
        <Alert variant="success" className="mb-4">
          Merci pour votre retour !
        </Alert>
      )}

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
            {Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label>Note du site (optionnel)</Label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(rating === n ? 0 : n)}
                aria-label={`${n} étoiles`}
                className="p-1"
              >
                <Star
                  size={26}
                  strokeWidth={1.75}
                  className={n <= rating ? "fill-amber-400 text-amber-400" : "text-neutral-300"}
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="message">Message</Label>
          <textarea
            id="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            rows={5}
            maxLength={1000}
            className="w-full rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <FieldError message={error ?? undefined} />

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Envoyer
        </Button>
      </form>
    </main>
  );
}
