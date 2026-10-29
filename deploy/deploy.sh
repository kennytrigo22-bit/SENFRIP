#!/usr/bin/env bash
# Déploie (ou met à jour) KatiKati sur le VPS, depuis le dossier du dépôt :
#   bash deploy/deploy.sh           mise à jour : git pull + rebuild + redémarrage
#   bash deploy/deploy.sh --first   premier déploiement : ajoute le seed
# Les migrations Prisma s'appliquent automatiquement au démarrage de l'API.
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)

[[ -f .env ]] || { echo "Fichier .env absent : cp .env.production.example .env"; exit 1; }
if grep -q "__A_REMPLIR__" .env; then
  echo "Le .env contient encore des valeurs __A_REMPLIR__ :"
  grep -n "__A_REMPLIR__" .env
  exit 1
fi

echo "==> Récupération du code"
git pull --ff-only

echo "==> Build des images (5 à 15 min sur un VPS-1)"
# Un build à la fois : web et api en parallèle saturent les 4 Go de RAM.
"${COMPOSE[@]}" build api
"${COMPOSE[@]}" build web

echo "==> Démarrage"
"${COMPOSE[@]}" up -d --remove-orphans

if [[ "${1:-}" == "--first" ]]; then
  echo "==> Données de référence (seed)"
  # Attend que l'API ait appliqué les migrations avant de seeder.
  for _ in $(seq 1 60); do
    "${COMPOSE[@]}" logs api 2>/dev/null | grep -q "API démarrée" && break
    sleep 3
  done
  "${COMPOSE[@]}" --profile seed run --rm seed
fi

echo "==> Nettoyage des anciennes images"
docker image prune -f >/dev/null

"${COMPOSE[@]}" ps
echo
echo "Déployé. Logs : ${COMPOSE[*]} logs -f api web caddy"
