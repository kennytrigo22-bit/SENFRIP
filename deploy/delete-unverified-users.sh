#!/usr/bin/env bash
# Supprime les comptes jamais activés (e-mail ou téléphone renseigné non
# vérifié), par exemple ceux créés pendant que l'envoi des codes était en
# panne. Depuis /home/kenny/katikati :
#   bash deploy/delete-unverified-users.sh                       tous les comptes non vérifiés
#   bash deploy/delete-unverified-users.sh ton@email.com         un seul compte (e-mail)
#   bash deploy/delete-unverified-users.sh +221771234567         un seul compte (téléphone)
# Affiche la liste et demande confirmation avant de supprimer. Ne touche
# jamais à un compte vérifié ni à un compte administrateur. Les codes de
# vérification et acceptations des CGU liés sont supprimés avec le compte.
set -euo pipefail

cd "$(dirname "$0")/.."
# Lit seulement les variables utiles, sans exécuter le .env avec bash : une
# valeur contenant un espace (ex. DEXCHANGE_SIGNATURE=DSMS SN) y serait prise
# pour une commande. Guillemets éventuels retirés.
env_get() {
  local v
  v="$(grep -E "^$1=" .env | tail -1 | cut -d= -f2- | tr -d '\r')"
  v="${v#\"}"; v="${v%\"}"; v="${v#\'}"; v="${v%\'}"
  printf '%s' "$v"
}
POSTGRES_USER="$(env_get POSTGRES_USER)"
POSTGRES_DB="$(env_get POSTGRES_DB)"
COMPOSE=(docker compose -f docker-compose.prod.yml)

FILTER="(\"emailVerifiedAt\" IS NULL OR (phone IS NOT NULL AND \"phoneVerifiedAt\" IS NULL)) AND \"isAdmin\" = false AND \"googleId\" IS NULL"
if [[ -n "${1:-}" ]]; then
  # Échappe les apostrophes pour l'insérer sans risque dans la requête SQL.
  ident="${1//\'/\'\'}"
  FILTER="$FILTER AND (email = '$ident' OR phone = '$ident')"
fi

psql_run() {
  "${COMPOSE[@]}" exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 "$@"
}

echo "Comptes non vérifiés concernés :"
psql_run -c "SELECT email, phone, \"firstName\", \"lastName\", to_char(\"createdAt\", 'YYYY-MM-DD HH24:MI') AS cree_le FROM \"User\" WHERE $FILTER ORDER BY \"createdAt\";"

count="$(psql_run -tAc "SELECT count(*) FROM \"User\" WHERE $FILTER;")"
if [[ "$count" == "0" ]]; then
  echo "Aucun compte à supprimer."
  exit 0
fi

read -r -p "Supprimer définitivement ces $count compte(s) ? Tapez « oui » pour confirmer : " answer
if [[ "$answer" != "oui" ]]; then
  echo "Annulé, rien n'a été supprimé."
  exit 0
fi

# Un par un : un compte qui a déjà de l'activité (commande, litige...) ne
# peut pas être supprimé sans casser l'historique ; il est conservé et signalé.
psql_run <<SQL
DO \$\$
DECLARE r record;
BEGIN
  FOR r IN SELECT id, coalesce(email, phone) AS ident FROM "User" WHERE $FILTER LOOP
    BEGIN
      DELETE FROM "User" WHERE id = r.id;
      RAISE NOTICE 'supprimé : %', r.ident;
    EXCEPTION WHEN foreign_key_violation THEN
      RAISE NOTICE 'CONSERVÉ (a déjà des commandes ou litiges) : %', r.ident;
    END;
  END LOOP;
END
\$\$;
SQL
echo "Terminé : les personnes supprimées peuvent se réinscrire avec le même e-mail et le même numéro."
