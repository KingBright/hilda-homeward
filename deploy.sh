#!/usr/bin/env bash
set -euo pipefail

# 《希尔达：黄昏的回声·归途 V5.0》一键构建校验与 NAS 零备份纯替换部署入口
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec bash "${SCRIPT_DIR}/tools/deploy-nas.sh" "$@"
