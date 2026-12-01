#!/usr/bin/env bash
# Préparation d'un VPS Ubuntu (Hostinger) PARTAGÉ — à lancer en root :
#   sudo bash /home/kenny/katikati/deploy/setup-server.sh
# Idempotent : peut être relancé sans casse. Installe Docker et un Caddy
# COMMUN au VPS (seul programme sur les ports 80/443), auquel chaque
# utilisateur (kenny, steve...) branche ses sites via /etc/caddy/sites/*.caddy.
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-kenny}"
REPO_URL="${REPO_URL:-https://github.com/kennytrigo22-bit/SENFRIP.git}"
APP_DIR="/home/${DEPLOY_USER}/katikati"

[[ $EUID -eq 0 ]] || { echo "À lancer en root (sudo bash $0)"; exit 1; }

echo "==> Mises à jour système"
export DEBIAN_FRONTEND=noninteractive
# Évite le blocage dû à une archive Monarx corrompue sur le dépôt de l'hébergeur.
apt-mark hold monarx-protect monarx-protect-autodetect 2>/dev/null || true
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl git gnupg ufw fail2ban unattended-upgrades \
  debian-keyring debian-archive-keyring apt-transport-https
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Swap 2 Go (le build Next.js dépasse vite la RAM sinon)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=10 >/dev/null
grep -q 'vm.swappiness' /etc/sysctl.conf || echo 'vm.swappiness=10' >> /etc/sysctl.conf

echo "==> Docker (dépôt officiel)"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
# Limite la taille des logs Docker (sinon ils remplissent le disque).
if [[ ! -f /etc/docker/daemon.json ]]; then
  cat > /etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "20m", "max-file": "5" }
}
JSON
  systemctl restart docker
fi
systemctl enable --now docker

echo "==> Utilisateur ${DEPLOY_USER}"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"
# Copie les clés SSH de ubuntu/root UNIQUEMENT si l'utilisateur n'en a pas encore.
if [[ ! -s "/home/${DEPLOY_USER}/.ssh/authorized_keys" ]]; then
  for src in /home/ubuntu/.ssh/authorized_keys /root/.ssh/authorized_keys; do
    if [[ -s "$src" ]]; then
      install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/${DEPLOY_USER}/.ssh"
      install -m 600 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$src" "/home/${DEPLOY_USER}/.ssh/authorized_keys"
      break
    fi
  done
fi

echo "==> Caddy commun (HTTPS automatique pour tous les sites du VPS)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi
install -d -m 755 /etc/caddy/sites
# Caddyfile principal : n'importe QUE les fichiers de sites. Chacun ajoute le
# sien (/etc/caddy/sites/<nom>.caddy) sans toucher à ceux des autres.
if ! grep -q 'import /etc/caddy/sites/\*.caddy' /etc/caddy/Caddyfile 2>/dev/null; then
  [[ -f /etc/caddy/Caddyfile ]] && cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak.$(date +%s)"
  cat > /etc/caddy/Caddyfile <<'CADDY'
# Caddy commun du VPS. Un fichier par site dans /etc/caddy/sites/, puis :
#   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
import /etc/caddy/sites/*.caddy
CADDY
fi
systemctl enable caddy
# Démarre Caddy seulement si les ports 80/443 sont libres (un ancien conteneur
# Caddy de KatiKati peut encore les occuper : voir DEPLOIEMENT.md, étape 2).
if ss -ltn '( sport = :80 or sport = :443 )' | grep -q LISTEN && ! systemctl is-active -q caddy; then
  echo "!! Les ports 80/443 sont occupés par autre chose que Caddy :"
  ss -ltnp '( sport = :80 or sport = :443 )' || true
  echo "!! Libère-les puis lance : sudo systemctl start caddy"
else
  systemctl restart caddy
fi

echo "==> Pare-feu (SSH, HTTP, HTTPS uniquement)"
# Autorise le port SSH RÉELLEMENT utilisé (sinon, s'il n'est pas 22, activer
# ufw couperait l'accès au serveur).
SSH_PORT="$(sshd -T 2>/dev/null | awk '/^port /{print $2; exit}')"
SSH_PORT="${SSH_PORT:-22}"
ufw default deny incoming
ufw default allow outgoing
ufw allow "${SSH_PORT}/tcp"
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
# Docker contourne ufw pour les ports publiés : c'est pourquoi les conteneurs
# KatiKati ne publient que sur 127.0.0.1 (docker-compose.prod.yml).

echo "==> fail2ban (bannit les IP qui tentent de forcer SSH)"
systemctl enable --now fail2ban

echo "==> Code de l'application dans ${APP_DIR}"
if [[ ! -d "$APP_DIR/.git" ]]; then
  sudo -u "$DEPLOY_USER" git clone "$REPO_URL" "$APP_DIR"
fi

echo
echo "Serveur prêt (SSH autorisé sur le port ${SSH_PORT})."
echo "Suite : docs/DEPLOIEMENT.md, étape 4."
