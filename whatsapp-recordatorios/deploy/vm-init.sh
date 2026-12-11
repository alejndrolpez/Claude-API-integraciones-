#!/usr/bin/env bash
# Script de arranque de la máquina: instala Node y wa-recordatorios y programa la ejecución diaria.
# Es idempotente: se ejecuta en cada arranque. No contiene credenciales.
set -euo pipefail
exec >>/var/log/wa-init.log 2>&1
echo "=== $(date) ==="

timedatectl set-timezone Europe/Madrid || true

# 1 GB de swap: la e2-micro solo tiene 1 GB de RAM.
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; then
  apt-get update
  apt-get install -y ca-certificates curl gnupg git cron
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
apt-get install -y git cron >/dev/null

id wa >/dev/null 2>&1 || useradd -m -s /bin/bash wa
APP=/home/wa/app
if [ ! -d "$APP/.git" ]; then
  sudo -u wa git clone https://github.com/alejndrolpez/Claude-API-integraciones-.git "$APP"
else
  sudo -u wa git -C "$APP" pull --ff-only || true
fi
sudo -u wa bash -c "cd $APP/whatsapp-recordatorios && npm ci --omit=dev --no-audit --no-fund"

# Fichero de entorno (la clave la añade el usuario a mano).
ENVF=/home/wa/.wa-env
if [ ! -f "$ENVF" ]; then
  echo '# export ANTHROPIC_API_KEY="..."' > "$ENVF"
  chown wa:wa "$ENVF"; chmod 600 "$ENVF"
fi

# Ejecución diaria a las 8:00 y 20:00 (hora de Madrid).
CRON="0 8,20 * * * . $ENVF; cd $APP/whatsapp-recordatorios && node --disable-warning=ExperimentalWarning src/cli.js todo --auto >> /home/wa/wa.log 2>&1 < /dev/null"
( crontab -u wa -l 2>/dev/null | grep -v 'cli.js todo' || true; echo "$CRON" ) | crontab -u wa -
systemctl enable --now cron
echo "Instalación completada."
