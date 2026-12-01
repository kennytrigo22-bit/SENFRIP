// Clés de la table `system_parameters` (§7.8 du cahier des charges).
// Aucune valeur ici — uniquement les identifiants de clé, pour éviter les
// chaînes magiques dupliquées entre les modules qui lisent ces paramètres.
// Les valeurs de démarrage sont posées par le seed (apps/api/prisma/seed.ts)
// et modifiables ensuite uniquement via le back-office admin.

export const SystemParameterKey = {
  COMMISSION_RATE_PERCENT: "commission_rate_percent",
  VENDOR_SHARE_PERCENT: "vendor_share_percent",
  DELAI_DEPOT_VENDEUR_HEURES: "delai_depot_vendeur_heures",
  DELAI_SIGNALEMENT_RETOUR_HEURES: "delai_signalement_retour_heures",
  DELAI_RECUPERATION_LITIGE_HEURES: "delai_recuperation_litige_heures",
  DELAI_REMBOURSEMENT_HEURES: "delai_remboursement_heures",
  REGLEMENT_VENDEUR_MIN_HEURES: "reglement_vendeur_min_heures",
  REGLEMENT_VENDEUR_MAX_HEURES: "reglement_vendeur_max_heures",
  SANCTION_SUSPENSION_INCIDENT_SEUIL: "sanction_suspension_incident_seuil",
  SANCTION_SUSPENSION_DUREE_JOURS: "sanction_suspension_duree_jours",
  SANCTION_BANNISSEMENT_INCIDENT_SEUIL: "sanction_bannissement_incident_seuil",
  SANCTION_FENETRE_GLISSANTE_MOIS: "sanction_fenetre_glissante_mois",
  LIVRAISON_PRIX_PLANCHER_FCFA: "livraison_prix_plancher_fcfa",
  MODERATION_A_PRIORI_ACTIVE: "moderation_a_priori_active",
  BOOST_PRICING_TIERS: "boost_pricing_tiers",
  BOOST_PAYMENT_WAVE_NUMBER: "boost_payment_wave_number",
  BUMP_INTERVAL_DAYS: "bump_interval_days",
  PHONE_AUTH_ENABLED: "phone_auth_enabled",
  GOOGLE_SIGNUP_MAX_ACCOUNTS: "google_signup_max_accounts",
} as const;

export type SystemParameterKey =
  (typeof SystemParameterKey)[keyof typeof SystemParameterKey];
