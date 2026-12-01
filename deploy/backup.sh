#!/usr/bin/env bash
# Sauvegarde quotidienne : dump PostgreSQL + copie des photos MinIO.
# Ce script conserve 14 jours en local,
# et il faut copier régulièrement ~/backups hors du VPS (voir DEPLOIEMENT.md).
# Planifié par cron (crontab -e de l'utilisateur kenny) :
#   30 3 * * * bash /home/kenny/katikati/deploy/backup.sh >> /home/kenny/backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"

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
mkdir -p "$BACKUP_DIR"

echo "[$STAMP] Dump PostgreSQL"
"${COMPOSE[@]}" exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
  > "$BACKUP_DIR/db_$STAMP.dump"

echo "[$STAMP] Archive des photos"
# Conteneur alpine jetable : l'image MinIO n'embarque pas tar. Le volume est
# préfixé par le nom du projet compose (name: katikati).
docker run --rm -v katikati_minio-data:/data:ro alpine tar -C /data -czf - . \
  > "$BACKUP_DIR/photos_$STAMP.tar.gz"

find "$BACKUP_DIR" -name 'db_*.dump' -mtime +"$KEEP_DAYS" -delete
find "$BACKUP_DIR" -name 'photos_*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "[$STAMP] OK ($(du -sh "$BACKUP_DIR" | cut -f1) au total)"
