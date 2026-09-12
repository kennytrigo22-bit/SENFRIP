// Fait correspondre le "template" (identifiant technique côté notification)
// à la page pertinente vers laquelle rediriger au clic. Certains templates
// sont utilisés à la fois côté admin et côté utilisateur (ex. ticket_reply) —
// isAdmin permet de choisir la bonne destination dans ces cas-là.
const TEMPLATE_TO_PATH: Record<string, string> = {
  account_status_changed: "/dashboard",
  admin_broadcast: "/dashboard",
  article_submitted: "/admin/moderation",
  vendor_new_listing: "/",
  account_verified: "/dashboard",
  dispute_filed: "/vendeur/litiges",
  dispute_confirmation: "/litiges",
  dispute_rejected: "/litiges",
  dispute_rejected_seller: "/vendeur/litiges",
  dispute_upheld_seller: "/vendeur/litiges",
  dispute_upheld_buyer: "/litiges",
  dispute_recovered: "/litiges",
  dispute_recovery_expired: "/vendeur/litiges",
  dispute_refunded: "/litiges",
  sub_order_deposited: "/commandes",
  sub_order_deposit_expired: "/commandes",
  sub_order_deposit_expired_seller: "/vendeur/ventes",
  order_consolidating: "/commandes",
  order_ready_for_delivery: "/commandes",
  order_delivered: "/commandes",
  sub_order_delivered: "/vendeur/ventes",
  order_refused: "/commandes",
  sub_order_refused: "/vendeur/ventes",
  sub_order_validated: "/vendeur/ventes",
  order_completed: "/commandes",
  order_confirmed: "/commandes",
  sub_order_to_deposit: "/vendeur/ventes",
  ticket_created: "/admin/tickets",
  vendor_suspended: "/vendeur",
  vendor_warning: "/vendeur",
  vendor_banned: "/vendeur",
  vendor_suspension_lifted: "/vendeur",
  settlement_scheduled: "/vendeur/reglements",
  settlement_paid: "/vendeur/reglements",
};

// Envoyés aux deux rôles avec le même template — la destination dépend de
// qui consulte la notification.
const ROLE_AWARE_TEMPLATES = new Set(["ticket_reply", "ticket_status_changed"]);

export function getNotificationHref(template: string, isAdmin: boolean): string | null {
  if (ROLE_AWARE_TEMPLATES.has(template)) {
    return isAdmin ? "/admin/tickets" : "/support";
  }
  return TEMPLATE_TO_PATH[template] ?? null;
}
