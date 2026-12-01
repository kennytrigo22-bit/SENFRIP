#!/usr/bin/env bash
# Sauvegarde quotidienne : dump PostgreSQL + copie des photos MinIO.
# Ce script conserve 3 jours en local, et peut envoyer une copie hors du VPS
# (Google Drive via rclone, voir DEPLOIEMENT.md).
# Planifié par cron (crontab -e de l'utilisateur kenny) :
#   30 2 * * * bash /home/kenny/katikati/deploy/backup.sh >> /home/kenny/backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-3}"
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

# En minutes : -mtime arrondit à la journée et garderait un jour de trop.
find "$BACKUP_DIR" -name 'db_*.dump' -mmin +$((KEEP_DAYS * 24 * 60)) -delete
find "$BACKUP_DIR" -name 'photos_*.tar.gz' -mmin +$((KEEP_DAYS * 24 * 60)) -delete
echo "[$STAMP] Sauvegarde locale OK ($(du -sh "$BACKUP_DIR" | cut -f1) au total)"

# Copie hors du VPS (facultative) avec rclone, par ex. vers Google Drive :
# BACKUP_RCLONE_REMOTE dans le .env (ex. katikati-chiffre: ou gdrive:KatiKati).
# Voir DEPLOIEMENT.md, « Sauvegardes sur Google Drive ».
REMOTE="$(env_get BACKUP_RCLONE_REMOTE)"
if [[ -n "$REMOTE" ]]; then
  REMOTE_KEEP_DAYS="$(env_get BACKUP_REMOTE_KEEP_DAYS)"
  REMOTE_KEEP_DAYS="${REMOTE_KEEP_DAYS:-3}"
  if ! command -v rclone >/dev/null; then
    echo "[$STAMP] ERREUR : BACKUP_RCLONE_REMOTE est défini mais rclone n'est pas installé."
    exit 1
  fi
  echo "[$STAMP] Envoi vers $REMOTE"
  rclone copy "$BACKUP_DIR/db_$STAMP.dump" "$REMOTE" --retries 5
  rclone copy "$BACKUP_DIR/photos_$STAMP.tar.gz" "$REMOTE" --retries 5
  # Rotation distante : ne garde que les REMOTE_KEEP_DAYS derniers jours.
  rclone delete "$REMOTE" --min-age "${REMOTE_KEEP_DAYS}d" --include 'db_*.dump' --include 'photos_*.tar.gz'
  echo "[$STAMP] Copie distante OK (conservation : $REMOTE_KEEP_DAYS jours)"
fi
