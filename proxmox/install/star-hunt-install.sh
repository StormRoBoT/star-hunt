#!/usr/bin/env bash

# Copyright (c) 2021-2026 community-scripts ORG
# Author: Ajwad (StormRoBoT)
# License: MIT | https://github.com/community-scripts/ProxmoxVE/raw/main/LICENSE
# Source: https://github.com/StormRoBoT/star-hunt

source /dev/stdin <<<"$FUNCTIONS_FILE_PATH"
color
verb_ip6
catch_errors
setting_up_container
network_check
update_os

NODE_VERSION="22" setup_nodejs
fetch_and_deploy_gh_release "star-hunt" "StormRoBoT/star-hunt" "tarball"

msg_info "Installing Star Hunt"
cd /opt/star-hunt
# better-sqlite3 ships prebuilt binaries; only install build tools if they are not usable
$STD npm ci --omit=dev || {
  $STD apt install -y build-essential python3
  $STD npm ci --omit=dev
}
mkdir -p /opt/star-hunt_data
msg_ok "Installed Star Hunt"

msg_info "Creating Service"
cat <<EOF2 >/etc/systemd/system/star-hunt.service
[Unit]
Description=Star Hunt family reward board
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/star-hunt
Environment=PORT=3000
Environment=DB_PATH=/opt/star-hunt_data/stars.db
ExecStart=/usr/bin/node server.js
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF2
systemctl enable -q --now star-hunt
msg_ok "Created Service"

motd_ssh
customize
cleanup_lxc
