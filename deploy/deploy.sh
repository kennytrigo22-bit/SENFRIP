#!/usr/bin/env bash
# Déploie (ou met à jour) KatiKati sur le VPS, depuis /home/kenny/katikati :
#   bash deploy/deploy.sh           mise à jour : git pull + rebuild + redémarrage
#   bash deploy/deploy.sh --first   premier déploiement : ajoute le seed
# Les migrations Prisma s'appliquent automatiquement au démarrage de l'API.
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)
CADDY_SITE=/etc/caddy/sites/katikati.caddy

[[ -f .env ]] || { echo "Fichier .env absent : cp .env.production.example .env"; exit 1; }
if grep -q "__A_REMPLIR__" .env; then
  echo "Le .env contient encore des valeurs __A_REMPLIR__ :"
  grep -n "__A_REMPLIR__" .env
  exit 1
fi

echo "==> Récupération du code"
git pull --ff-only

echo "==> Build des images (10 à 20 min la première fois)"
# Un build à la fois : web et api en parallèle saturent la RAM.
"${COMPOSE[@]}" build api
"${COMPOSE[@]}" build web

echo "==> Démarrage"
# --remove-orphans retire aussi l'ancien conteneur Caddy de KatiKati, remplacé
# par le Caddy commun du VPS.
"${COMPOSE[@]}" up -d --remove-orphans

echo "==> Attente de l'API (migrations Prisma)"
api_ok=0
for _ in $(seq 1 60); do
  if curl -fs -o /dev/null "http://127.0.0.1:${KATIKATI_API_PORT:-4100}/api/categories" 2>/dev/null \
    || "${COMPOSE[@]}" logs api 2>/dev/null | grep -q "API démarrée"; then
    api_ok=1; break
  fi
  sleep 3
done
if [[ $api_ok -eq 0 ]]; then
  echo "!! L'API n'a pas démarré. Dernières lignes de log :"
  "${COMPOSE[@]}" logs --tail 40 api
  exit 1
fi

if [[ "${1:-}" == "--first" ]]; then
  echo "==> Données de référence (seed)"
  # Rebuild explicite : `run` réutiliserait sinon une ancienne image du seed
  # (rapide, l'étape de build de l'API est déjà en cache).
  "${COMPOSE[@]}" --profile seed build seed
  "${COMPOSE[@]}" --profile seed run --rm seed
fi

echo "==> Nettoyage des anciennes images"
docker image prune -f >/dev/null

"${COMPOSE[@]}" ps

if ! cmp -s deploy/katikati.caddy "$CADDY_SITE" 2>/dev/null; then
  echo
  echo "!! La config Caddy du site a changé (ou n'est pas installée). Lance :"
  echo "   sudo cp deploy/katikati.caddy $CADDY_SITE && sudo systemctl reload caddy"
fi
echo
echo "Déployé. Logs : ${COMPOSE[*]} logs -f api web"
