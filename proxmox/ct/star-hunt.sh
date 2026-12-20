#!/usr/bin/env bash
# Test origin: tells the engine where to fetch install/star-hunt-install.sh from (remove before submitting to ProxmoxVED)
_CS_DEFAULT_URL="https://raw.githubusercontent.com/StormRoBoT/star-hunt/main/proxmox"
_cs_boot="${COMMUNITY_SCRIPTS_CORE_DIR:-$(dirname "${BASH_SOURCE[0]}")/../../core}/core/build.func"
source "$_cs_boot" 2>/dev/null || source <(curl -fsSL "${COMMUNITY_SCRIPTS_CORE_URL:-https://raw.githubusercontent.com/community-scripts/core/main}/core/build.func")
# Copyright (c) 2021-2026 community-scripts ORG
# Author: Ajwad (StormRoBoT)
# License: MIT | https://github.com/community-scripts/ProxmoxVE/raw/main/LICENSE
# Source: https://github.com/StormRoBoT/star-hunt

APP="Star Hunt"
var_tags="${var_tags:-family;kids;rewards}"
var_cpu="${var_cpu:-1}"
var_ram="${var_ram:-512}"
var_disk="${var_disk:-3}"
var_os="${var_os:-debian}"
var_version="${var_version:-13}"
var_unprivileged="${var_unprivileged:-1}"

header_info "$APP"
variables
NSAPP="star-hunt"
var_install="${NSAPP}-install"
color
catch_errors

function update_script() {
  header_info
  check_container_storage
  check_container_resources

  if [[ ! -d /opt/star-hunt ]]; then
    msg_error "No ${APP} Installation Found!"
    exit
  fi

  NODE_VERSION="22" setup_nodejs

  if check_for_gh_release "star-hunt" "StormRoBoT/star-hunt"; then
    msg_info "Stopping Service"
    systemctl stop star-hunt
    msg_ok "Stopped Service"

    # The database lives in /opt/star-hunt_data, outside the app directory
    CLEAN_INSTALL=1 fetch_and_deploy_gh_release "star-hunt" "StormRoBoT/star-hunt" "tarball"

    msg_info "Updating Star Hunt"
    cd /opt/star-hunt
    $STD npm ci --omit=dev
    msg_ok "Updated Star Hunt"

    msg_info "Starting Service"
    systemctl start star-hunt
    msg_ok "Started Service"
    msg_ok "Updated successfully!"
  fi
  exit
}

start
build_container
description

msg_ok "Completed successfully!\n"
echo -e "${CREATING}${GN}${APP} setup has been successfully initialized!${CL}"
echo -e "${INFO}${YW}Open it and tap Parent mode to choose your PIN:${CL}"
echo -e "${GATEWAY}${BGN}http://${IP}:3000${CL}"
