import type { BadgeProps } from "@/components/ui/badge";

type StatusLabel = { label: string; variant: BadgeProps["variant"] };

export const ORDER_STATUS_KEYS = [
  "EN_ATTENTE_PAIEMENT",
  "CONFIRMEE",
  "EN_COURS_CONSOLIDATION",
  "EN_COURS_LIVRAISON",
  "LIVREE_ATTENTE_VALIDATION",
  "CONFORME_VALIDEE",
  "LITIGE_SIGNALE",
  "LIVRAISON_REFUSEE",
  "ANNULEE",
];

function isPickupMode(receptionMode?: string) {
  return receptionMode === "POINT_RELAIS";
}

export function getOrderStatusLabel(status: string, receptionMode?: string): StatusLabel {
  const pickup = isPickupMode(receptionMode);
  const labels: Record<string, StatusLabel> = {
    EN_ATTENTE_PAIEMENT: { label: "En attente", variant: "neutral" },
    CONFIRMEE: { label: "Confirmée", variant: "brand" },
    EN_COURS_CONSOLIDATION: { label: "En consolidation", variant: "warning" },
    EN_COURS_LIVRAISON: {
      label: pickup ? "Prête pour retrait" : "En cours de livraison",
      variant: "warning",
    },
    LIVREE_ATTENTE_VALIDATION: {
      label: pickup ? "Récupérée — en attente de validation" : "Livrée — en attente de validation",
      variant: "warning",
    },
    CONFORME_VALIDEE: { label: "Conforme, validée", variant: "success" },
    LITIGE_SIGNALE: { label: "Litige signalé", variant: "danger" },
    LIVRAISON_REFUSEE: { label: pickup ? "Non-récupération" : "Livraison refusée", variant: "danger" },
    ANNULEE: { label: "Annulée", variant: "neutral" },
  };
  return labels[status] ?? { label: status, variant: "neutral" };
}

export function getSubOrderStatusLabel(status: string, receptionMode?: string): StatusLabel {
  const pickup = isPickupMode(receptionMode);
  const labels: Record<string, StatusLabel> = {
    EN_ATTENTE_DEPOT: { label: "En attente de dépôt", variant: "warning" },
    DEPOSE_AU_POINT_RELAIS: { label: "Déposé au point relais", variant: "brand" },
    EN_COURS_CONSOLIDATION: { label: "En consolidation", variant: "warning" },
    EN_COURS_LIVRAISON: {
      label: pickup ? "Prêt pour retrait" : "En cours de livraison",
      variant: "warning",
    },
    LIVRE_ATTENTE_VALIDATION: {
      label: pickup ? "Récupéré — en attente de validation" : "Livré — en attente de validation",
      variant: "warning",
    },
    CONFORME_VALIDE: { label: "Conforme, validé", variant: "success" },
    LITIGE_SIGNALE: { label: "Litige signalé", variant: "danger" },
    RETIRE_EN_POINT_RELAIS: { label: "Retiré en point relais", variant: "success" },
    LIVRAISON_REFUSEE: { label: pickup ? "Non-récupération" : "Livraison refusée", variant: "danger" },
    ANNULEE: { label: "Annulée", variant: "neutral" },
  };
  return labels[status] ?? { label: status, variant: "neutral" };
}
