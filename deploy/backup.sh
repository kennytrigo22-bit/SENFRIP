#!/usr/bin/env bash
# Sauvegarde quotidienne : dump PostgreSQL + copie des photos MinIO.
# Ce script conserve 3 jours en local, et peut envoyer une copie hors du VPS
# (Google Drive via rclone, voir DEPLOIEMENT.md). Il prévient par e-mail et
# Telegram : sauvegarde réussie (avec l'espace occupé), anciennes sauvegardes
# supprimées, échec de la copie sur le Drive, et échec complet.
# Planifié par cron (crontab -e de l'utilisateur kenny) :
#   30 2 * * * bash /home/kenny/katikati/deploy/backup.sh >> /home/kenny/backups/backup.log 2>&1
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-3}"
STAMP="$(date +%Y-%m-%d_%H%M)"
HOST="$(hostname)"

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
NOTIFY_EMAIL="$(env_get BACKUP_NOTIFY_EMAIL)"
TELEGRAM_SCRIPT="$(env_get BACKUP_TELEGRAM_SCRIPT)"
TELEGRAM_SCRIPT="${TELEGRAM_SCRIPT:-/usr/local/bin/telegram-alert.sh}"
mkdir -p "$BACKUP_DIR"

# Octets -> « 1,23 Go » (ou Mo en dessous de 1 Go).
human_size() {
  awk -v b="$1" 'BEGIN { if (b >= 1073741824) printf "%.2f Go", b/1073741824; else printf "%.1f Mo", b/1048576 }' \
    | tr '.' ','
}
dir_bytes() { du -sb "$1" | cut -f1; }

# Envoie un message par Telegram (script telegram-alert.sh du serveur) et par
# e-mail (commande `mail`). $1 = titre, lignes suivantes = détail. Un échec
# d'envoi ne doit jamais faire échouer la sauvegarde elle-même.
notify() {
  local title="$1"; shift
  local lines=("$@")
  if [[ -x "$TELEGRAM_SCRIPT" ]]; then
    # telegram-alert.sh envoie le texte tel quel (HTML) : %0A = retour à la
    # ligne, et « & » couperait le message, on le remplace.
    local msg="<b>${title}</b>%0A📅 $(date '+%Y-%m-%d %H:%M') — ${HOST}%0A"
    local line
    for line in "${lines[@]}"; do msg+="%0A${line//&/et}"; done
    "$TELEGRAM_SCRIPT" "$msg" >/dev/null 2>&1 || echo "[$STAMP] (avertissement) envoi Telegram impossible"
  fi
  if [[ -n "$NOTIFY_EMAIL" ]] && command -v mail >/dev/null; then
    {
      echo "$title"
      echo "Date : $(date '+%Y-%m-%d %H:%M') — serveur $HOST"
      echo
      printf '%s\n' "${lines[@]}" | sed -E 's/<\/?b>//g'
    } | mail -s "[KatiKati] $title" "$NOTIFY_EMAIL" || echo "[$STAMP] (avertissement) envoi de l'e-mail impossible"
  fi
}

# Échec d'une étape de la sauvegarde locale : alerte avec l'étape en cause.
STEP="préparation"
on_error() {
  notify "❌ Sauvegarde KatiKati ÉCHOUÉE" \
    "Étape en échec : <b>$STEP</b> (ligne $1 de backup.sh)." \
    "Détail : tail -50 $BACKUP_DIR/backup.log"
}
trap 'on_error $LINENO' ERR

STEP="sauvegarde de la base de données"
echo "[$STAMP] Dump PostgreSQL"
"${COMPOSE[@]}" exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
  > "$BACKUP_DIR/db_$STAMP.dump"

STEP="archive des photos"
echo "[$STAMP] Archive des photos"
# Conteneur alpine jetable : l'image MinIO n'embarque pas tar. Le volume est
# préfixé par le nom du projet compose (name: katikati).
docker run --rm -v katikati_minio-data:/data:ro alpine tar -C /data -czf - . \
  > "$BACKUP_DIR/photos_$STAMP.tar.gz"

STEP="suppression des anciennes sauvegardes du VPS"
# Rotation locale. En minutes : -mtime arrondit à la journée et garderait un
# jour de trop. -print liste ce qui est supprimé, pour la notification.
LOCAL_DELETED="$(find "$BACKUP_DIR" \( -name 'db_*.dump' -o -name 'photos_*.tar.gz' \) \
  -mmin +$((KEEP_DAYS * 24 * 60)) -print -delete | xargs -r -n1 basename)"
LOCAL_TOTAL="$(human_size "$(dir_bytes "$BACKUP_DIR")")"
echo "[$STAMP] Sauvegarde locale OK ($LOCAL_TOTAL au total)"

# La sauvegarde locale est faite : à partir d'ici, un problème avec le Drive
# fait l'objet d'une alerte dédiée, sans annoncer un échec complet.
trap - ERR

# Copie hors du VPS (facultative) avec rclone, par ex. vers Google Drive :
# BACKUP_RCLONE_REMOTE dans le .env (ex. katikati-chiffre: ou gdrive:KatiKati).
# Voir DEPLOIEMENT.md, « Copie sur Google Drive ».
REMOTE="$(env_get BACKUP_RCLONE_REMOTE)"
REMOTE_DELETED=""
REMOTE_TOTAL=""
REMOTE_ERROR=""
REMOTE_WARNING=""
RCLONE_LOG="$(mktemp)"
run_rclone() { rclone "$@" 2>>"$RCLONE_LOG"; }

if [[ -n "$REMOTE" ]]; then
  REMOTE_KEEP_DAYS="$(env_get BACKUP_REMOTE_KEEP_DAYS)"
  REMOTE_KEEP_DAYS="${REMOTE_KEEP_DAYS:-3}"
  FILTERS=(--min-age "${REMOTE_KEEP_DAYS}d" --include 'db_*.dump' --include 'photos_*.tar.gz')
  echo "[$STAMP] Envoi vers $REMOTE"
  if ! command -v rclone >/dev/null; then
    REMOTE_ERROR="rclone n'est pas installé sur le serveur."
  elif ! run_rclone copy "$BACKUP_DIR/db_$STAMP.dump" "$REMOTE" --retries 5 \
    || ! run_rclone copy "$BACKUP_DIR/photos_$STAMP.tar.gz" "$REMOTE" --retries 5; then
    REMOTE_ERROR="l'envoi des fichiers du jour a échoué."
  elif ! REMOTE_DELETED="$(run_rclone lsf "$REMOTE" "${FILTERS[@]}")"; then
    REMOTE_DELETED=""
    REMOTE_ERROR="les fichiers du jour sont envoyés, mais impossible de lister les anciennes sauvegardes."
  elif [[ -n "$REMOTE_DELETED" ]] && ! run_rclone delete "$REMOTE" "${FILTERS[@]}"; then
    REMOTE_DELETED=""
    REMOTE_ERROR="les fichiers du jour sont envoyés, mais la suppression des anciennes sauvegardes a échoué."
  elif REMOTE_JSON="$(run_rclone size "$REMOTE" --json)"; then
    REMOTE_TOTAL="$(human_size "$(sed -E 's/.*"bytes":([0-9]+).*/\1/' <<< "$REMOTE_JSON")")"
  fi

  # rclone prévient quand l'identifiant Google partagé arrive en fin de vie.
  if grep -q "being retired" "$RCLONE_LOG"; then
    REMOTE_WARNING="⚠️ rclone : l'identifiant Google partagé va être retiré. Crée ton propre client_id (DEPLOIEMENT.md, § 8 bis)."
  fi

  if [[ -n "$REMOTE_ERROR" ]]; then
    echo "[$STAMP] ERREUR Drive : $REMOTE_ERROR"
    cat "$RCLONE_LOG"
    # Dernières erreurs de rclone, sans < > qui casseraient le HTML de Telegram.
    DETAIL="$(grep -E "ERROR|Failed|error|denied|token" "$RCLONE_LOG" | tail -3 | sed 's/</‹/g; s/>/›/g' || true)"
    ALERT_LINES=(
      "La sauvegarde sur le VPS est faite, mais pas la copie sur $REMOTE :"
      "<b>$REMOTE_ERROR</b>"
    )
    if [[ -n "$DETAIL" ]]; then
      ALERT_LINES+=("Détail :")
      while IFS= read -r line; do ALERT_LINES+=("   $line"); done <<< "$DETAIL"
    fi
    ALERT_LINES+=("Test sur le serveur : rclone lsd ${REMOTE%%:*}:")
    notify "☁️ Échec de la copie KatiKati sur Google Drive" "${ALERT_LINES[@]}"
  else
    echo "[$STAMP] Copie distante OK ($REMOTE_TOTAL sur $REMOTE, conservation : $REMOTE_KEEP_DAYS jours)"
  fi
fi
rm -f "$RCLONE_LOG"

# Notification de réussite, avec l'espace occupé.
SUCCESS_LINES=(
  "🗄 Base de données : <b>$(human_size "$(stat -c %s "$BACKUP_DIR/db_$STAMP.dump")")</b>"
  "🖼 Photos : <b>$(human_size "$(stat -c %s "$BACKUP_DIR/photos_$STAMP.tar.gz")")</b>"
  "💾 Total sauvegardes sur le VPS : <b>$LOCAL_TOTAL</b>"
)
if [[ -n "$REMOTE_TOTAL" ]]; then SUCCESS_LINES+=("☁️ Total sur le Drive : <b>$REMOTE_TOTAL</b>"); fi
if [[ -n "$REMOTE_ERROR" ]]; then SUCCESS_LINES+=("☁️ Drive : <b>copie en échec</b> (voir l'alerte dédiée)"); fi
if [[ -n "$REMOTE_WARNING" ]]; then SUCCESS_LINES+=("$REMOTE_WARNING"); fi
SUCCESS_LINES+=("📦 Disque du VPS : $(df -h --output=used,size,pcent / | awk 'NR==2 {print $1 " utilisés sur " $2 " (" $3 ")"}')")
if [[ -n "$REMOTE_ERROR" ]]; then
  notify "✅ Sauvegarde KatiKati réussie sur le VPS (Drive en échec)" "${SUCCESS_LINES[@]}"
else
  notify "✅ Sauvegarde KatiKati réussie" "${SUCCESS_LINES[@]}"
fi

# Notification de suppression des anciennes sauvegardes (seulement s'il y en a).
if [[ -n "$LOCAL_DELETED" || -n "$REMOTE_DELETED" ]]; then
  DELETE_LINES=("Sauvegardes de plus de $KEEP_DAYS jours supprimées :")
  # Ajoute « libellé : N fichier(s) » puis un nom de fichier par ligne.
  add_deleted() {
    local label="$1" files=()
    mapfile -t files <<< "$2"
    DELETE_LINES+=("$label : ${#files[@]} fichier(s)")
    local f
    for f in "${files[@]}"; do DELETE_LINES+=("   • $f"); done
  }
  if [[ -n "$LOCAL_DELETED" ]]; then add_deleted "💻 VPS" "$LOCAL_DELETED"; fi
  if [[ -n "$REMOTE_DELETED" ]]; then add_deleted "☁️ Drive" "$REMOTE_DELETED"; fi
  notify "🧹 Anciennes sauvegardes KatiKati supprimées" "${DELETE_LINES[@]}"
fi

# Code de sortie non nul si le Drive a échoué : visible par les outils qui
# surveillent les tâches cron.
if [[ -n "$REMOTE_ERROR" ]]; then exit 1; fi
