import type { BadgeProps } from "@/components/ui/badge";

export const TICKET_STATUS_LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  OUVERT: { label: "Ouvert", variant: "warning" },
  EN_COURS: { label: "En cours", variant: "brand" },
  RESOLU: { label: "Résolu", variant: "success" },
  FERME: { label: "Fermé", variant: "neutral" },
};

export const TICKET_CATEGORY_LABELS: Record<string, string> = {
  LIVRAISON: "Livraison",
  PAIEMENT: "Paiement",
  ARTICLE: "Article",
  COMPTE: "Compte",
  AUTRE: "Autre",
};

export const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  SUGGESTION: "Suggestion",
  AVIS_SITE: "Avis sur le site",
  PROBLEME: "Problème rencontré",
  AUTRE: "Autre",
};
