#!/usr/bin/env bash
# Préparation initiale d'un VPS Ubuntu — à lancer en root (ou via sudo) :
#   curl -fsSL https://raw.githubusercontent.com/kennytrigo22-bit/SENFRIP/main/deploy/setup-server.sh -o setup.sh
#   sudo bash setup.sh
# Idempotent : peut être relancé sans casse.
set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-kenny}"
REPO_URL="${REPO_URL:-https://github.com/kennytrigo22-bit/SENFRIP.git}"
APP_DIR="/home/${DEPLOY_USER}/katikati"

[[ $EUID -eq 0 ]] || { echo "À lancer en root (sudo bash $0)"; exit 1; }

echo "==> Mises à jour système"
export DEBIAN_FRONTEND=noninteractive
# Évite le blocage dû à l'archive Monarx 5.2.88 corrompue sur le dépôt OVH
apt-mark hold monarx-protect monarx-protect-autodetect 2>/dev/null || true
apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl git ufw fail2ban unattended-upgrades
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Swap 2 Go (le build Next.js dépasse vite 4 Go de RAM sinon)"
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

# Copie les clés SSH de ubuntu/root UNIQUEMENT si l'utilisateur n'en a pas encore
if [[ ! -s "/home/${DEPLOY_USER}/.ssh/authorized_keys" ]]; then
  for src in /home/ubuntu/.ssh/authorized_keys /root/.ssh/authorized_keys; do
    if [[ -s "$src" ]]; then
      install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/${DEPLOY_USER}/.ssh"
      install -m 600 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$src" "/home/${DEPLOY_USER}/.ssh/authorized_keys"
      break
    fi
  done
fi

echo "==> Pare-feu (SSH, HTTP, HTTPS uniquement)"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "==> fail2ban (bannit les IP qui tentent de forcer SSH)"
systemctl enable --now fail2ban

echo "==> Code de l'application dans ${APP_DIR}"
if [[ ! -d "$APP_DIR/.git" ]]; then
  sudo -u "$DEPLOY_USER" git clone "$REPO_URL" "$APP_DIR"
fi

echo
echo "Serveur prêt. Étapes suivantes :"
echo "  cd ${APP_DIR} && cp .env.production.example .env && nano .env"
echo "  bash deploy/deploy.sh --first"