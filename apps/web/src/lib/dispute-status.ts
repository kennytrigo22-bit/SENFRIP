import type { BadgeProps } from "@/components/ui/badge";

export const DISPUTE_STATUS_LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  SIGNALE: { label: "Signalé", variant: "warning" },
  EN_EXAMEN: { label: "En cours d'examen", variant: "warning" },
  REJETE: { label: "Rejeté (non fondé)", variant: "neutral" },
  FONDE_ATTENTE_RECUPERATION: { label: "Fondé — retour à déposer", variant: "brand" },
  ARTICLE_RECUPERE: { label: "Retour confirmé — remboursement à venir", variant: "brand" },
  REMBOURSE: { label: "Remboursé", variant: "success" },
};
