#!/usr/bin/env bash
# Sauvegarde quotidienne : dump PostgreSQL + copie des photos MinIO.
# La sauvegarde OVH ne garde que 24 h : ce script conserve 14 jours en local,
# et il faut copier régulièrement ~/backups hors du VPS (voir DEPLOIEMENT.md).
# Planifié par cron (crontab -e de l'utilisateur deploy) :
#   30 3 * * * bash /home/deploy/katikati/deploy/backup.sh >> /home/deploy/backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"

set -a; source .env; set +a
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
