#!/usr/bin/env bash
# Star Hunt native installer for Debian/Ubuntu (run as root, e.g. inside a Proxmox LXC).
# Re-running it updates the app and keeps your data.
set -euo pipefail

APP_DIR=/opt/star-hunt
DATA_DIR=/var/lib/star-hunt
PORT="${PORT:-3000}"
SRC="$(cd "$(dirname "$0")" && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "Please run as root."; exit 1; }

echo "Installing dependencies..."
apt-get update -qq
apt-get install -y -qq curl ca-certificates rsync

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo "Installing Node.js 22..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs
fi

id star-hunt &>/dev/null || useradd --system --home "$DATA_DIR" --shell /usr/sbin/nologin star-hunt
mkdir -p "$APP_DIR" "$DATA_DIR"
rsync -a --delete --exclude node_modules --exclude data --exclude .git "$SRC"/ "$APP_DIR"/

cd "$APP_DIR"
npm ci --omit=dev || { apt-get install -y -qq build-essential python3 && npm ci --omit=dev; }
chown -R star-hunt:star-hunt "$DATA_DIR"

cat > /etc/systemd/system/star-hunt.service <<UNIT
[Unit]
Description=Star Hunt family reward board
After=network.target

[Service]
User=star-hunt
WorkingDirectory=$APP_DIR
Environment=PORT=$PORT
Environment=DB_PATH=$DATA_DIR/stars.db
ExecStart=$(command -v node) server.js
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA_DIR

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now star-hunt
echo
echo "Star Hunt is running at http://$(hostname -I | awk '{print $1}'):$PORT"
echo "Open it and tap 'Parent mode' to choose your PIN."
