#!/usr/bin/env bash
# 《希尔达：黄昏的回声·归途 V5.0》一键构建、校验与 NAS 零备份纯替换部署脚本
# 规则：绝不创建 .backups / .prev / .rollback；优先内网 SSH，回退公网；上线后强校验 HTTP 200 与产物哈希。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"

LAN_HOST="192.168.2.200"
LAN_PORT="22"
WAN_HOST="hackerlife.fun"
WAN_PORT="222"
SSH_USER="root"

REMOTE_DIRS=(
  "/var/www/games/hilda"
  "/volume1/web/games/hilda"
)
PUBLIC_BASE_URL="https://games.hackerlife.fun:8443/hilda"

SKIP_CHECK=0
DRY_RUN=0
CUSTOM_HOST=""
CUSTOM_PORT=""

usage() {
  cat <<'EOF'
用法：
  /Users/jinliang/workspace/hilda-homeward/deploy.sh [选项]
  /Users/jinliang/workspace/hilda-homeward/tools/deploy-nas.sh [选项]

默认行为：
  1. 执行 npm run check（TypeScript 类型检查 + Vitest 单测 + Vite 生产构建）
  2. 探测 SSH 链路（优先内网 root@192.168.2.200:22，不可达时回退公网 root@hackerlife.fun:222）
  3. 清理远程旧版遗留文件（.backups/.prev/.rollback/hilda-homeward-v2.html）
  4. 通过 rsync -az --delete 零备份纯替换同步 dist/ 至 /var/www/games/hilda/ 与 /volume1/web/games/hilda/
  5. 通过 curl --fail 校验 https://games.hackerlife.fun:8443/hilda/ 首页与关键构建资源返回 HTTP 200 且内容哈希一致

选项：
  --skip-check      跳过 npm run check，直接复用现有 dist/ 产物进行部署
  --dry-run         仅执行构建校验（除非同时指定 --skip-check）、链路探测与 rsync 演练，不改动远程文件
  --host <host>     指定远程主机（跳过内网/公网自动探测）
  --port <port>     指定远程 SSH 端口（需配合 --host 或默认 22）
  -h, --help        显示本帮助信息
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-check)
      SKIP_CHECK=1
      shift
      ;;
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --host)
      [[ $# -ge 2 ]] || { echo "[错误] --host 缺少参数" >&2; exit 2; }
      CUSTOM_HOST="$2"
      shift 2
      ;;
    --port)
      [[ $# -ge 2 ]] || { echo "[错误] --port 缺少参数" >&2; exit 2; }
      CUSTOM_PORT="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "[错误] 未知参数：$1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

log() {
  printf '[deploy-nas] %s\n' "$*"
}

die() {
  printf '[deploy-nas][ERROR] %s\n' "$*" >&2
  exit 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "缺少必要命令：$1"
}

require_cmd node
require_cmd npm
require_cmd ssh
require_cmd tar
require_cmd curl
require_cmd shasum

cd "$ROOT_DIR"

VERSION="$(node -p "JSON.parse(require('fs').readFileSync('package.json','utf8')).version")"
log "项目版本：v${VERSION}（工作目录：${ROOT_DIR}）"

# 1. 本地校验与构建
if [[ "$SKIP_CHECK" -eq 0 ]]; then
  log "步骤 1/5：执行本地完整校验（npm run check）..."
  npm run check
else
  log "步骤 1/5：已指定 --skip-check，跳过 npm run check，校验现有 dist/ 产物..."
fi

[[ -f "${DIST_DIR}/index.html" ]] || die "未找到 ${DIST_DIR}/index.html，请先运行 npm run check 或 npm run build"
[[ -d "${DIST_DIR}/assets" ]] || die "未找到 ${DIST_DIR}/assets 目录，构建产物不完整"

LOCAL_INDEX_HASH="$(shasum -a 256 "${DIST_DIR}/index.html" | awk '{print $1}')"
log "本地 dist/index.html SHA-256：${LOCAL_INDEX_HASH}"

# 提取 dist/index.html 中引用的首个 JS 与 CSS 入口资源，用于上线后验活
ASSET_PATHS=()
while IFS= read -r rel_asset; do
  [[ -n "$rel_asset" ]] && ASSET_PATHS+=("$rel_asset")
done < <(
  node -e '
    const fs = require("fs");
    const html = fs.readFileSync(process.argv[1], "utf8");
    const matches = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map((m) => m[1]);
    for (const item of [...new Set(matches)]) console.log(item);
  ' "${DIST_DIR}/index.html"
)

if [[ -f "${DIST_DIR}/assets/ui/title-bg.webp" ]]; then
  ASSET_PATHS+=("assets/ui/title-bg.webp")
fi

# 2. 探测 SSH 链路（优先内网，回退公网）
if [[ -n "$CUSTOM_HOST" ]]; then
  HOST="$CUSTOM_HOST"
  PORT="${CUSTOM_PORT:-22}"
  log "步骤 2/5：使用指定主机 ${SSH_USER}@${HOST}:${PORT}"
else
  log "步骤 2/5：探测 SSH 链路（优先内网 ${LAN_HOST}:${LAN_PORT}，回退公网 ${WAN_HOST}:${WAN_PORT}）..."
  if ssh -p "$LAN_PORT" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=2 "${SSH_USER}@${LAN_HOST}" true 2>/dev/null; then
    HOST="$LAN_HOST"
    PORT="$LAN_PORT"
    log "已命中内网高速通道：${SSH_USER}@${HOST}:${PORT}"
  else
    HOST="$WAN_HOST"
    PORT="$WAN_PORT"
    log "内网不可达，自动回退公网通道：${SSH_USER}@${HOST}:${PORT}"
    ssh -p "$PORT" -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 "${SSH_USER}@${HOST}" true \
      || die "无法连接 ${SSH_USER}@${HOST}:${PORT}，请检查 SSH 密钥或网络状态"
  fi
fi

SSH_OPTS=(
  -p "$PORT"
  -o BatchMode=yes
  -o StrictHostKeyChecking=accept-new
  -o ConnectTimeout=10
)
SSH_CMD=(ssh "${SSH_OPTS[@]}" "${SSH_USER}@${HOST}")
RSYNC_RSH="ssh -p ${PORT} -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10"

# 3 & 4. 压缩打包上传并零备份纯替换至目标目录（兼容 macOS openrsync 与群晖 NAS）
if [[ "$DRY_RUN" -eq 1 ]]; then
  FILE_COUNT="$(find "${DIST_DIR}" -type f | wc -l | tr -d ' ')"
  log "步骤 3/5：[dry-run] 将压缩打包 dist/（共 ${FILE_COUNT} 个文件），上传后零备份纯替换 ${REMOTE_DIRS[*]}"
  log "步骤 4/5：[dry-run] 将彻底清理旧文件与 .backups/.prev/.rollback，写入最新构建产物"
else
  log "步骤 3/5：压缩打包 dist/ 并通过 SSH 流式上传（零备份纯替换）..."
  TMP_TAR="$(mktemp)"
  COPYFILE_DISABLE=1 tar --no-xattrs --no-mac-metadata -czf "$TMP_TAR" -C "${DIST_DIR}" . 2>/dev/null \
    || COPYFILE_DISABLE=1 tar -czf "$TMP_TAR" -C "${DIST_DIR}" .
  TAR_SIZE="$(du -h "$TMP_TAR" | awk '{print $1}')"
  TAR_HASH="$(shasum -a 256 "$TMP_TAR" | awk '{print $1}')"
  REMOTE_TAR="/tmp/hilda-v5-deploy-$$.tar.gz"
  log "步骤 4/5：上传压缩包（${TAR_SIZE}，SHA-256 ${TAR_HASH:0:12}...）并纯替换远程目录..."
  "${SSH_CMD[@]}" "cat > '${REMOTE_TAR}'" < "$TMP_TAR"
  rm -f "$TMP_TAR"
  "${SSH_CMD[@]}" sh -s -- "$REMOTE_TAR" "$TAR_HASH" "$LOCAL_INDEX_HASH" "${REMOTE_DIRS[@]}" <<'REMOTE'
set -eu
tmp_archive="$1"
expected_tar_hash="$2"
expected_index_hash="$3"
shift 3

trap 'rm -f "$tmp_archive"' EXIT

actual_tar_hash="$(sha256sum "$tmp_archive" | awk '{print $1}')"
[ "$actual_tar_hash" = "$expected_tar_hash" ] || {
  echo "上传压缩包哈希不匹配，中止替换（期望 $expected_tar_hash，实际 $actual_tar_hash）" >&2
  exit 1
}

for dir in "$@"; do
  mkdir -p "$dir"
  find "$dir" -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  tar -xzf "$tmp_archive" -C "$dir"
  chmod -R a+rX "$dir"
  actual_index_hash="$(sha256sum "$dir/index.html" | awk '{print $1}')"
  [ "$actual_index_hash" = "$expected_index_hash" ] || {
    echo "目标目录 $dir/index.html 校验失败" >&2
    exit 1
  }
  echo "  ✓ 已纯替换并校验：$dir"
done
REMOTE
fi

# 5. 线上验活（curl --fail）
if [[ "$DRY_RUN" -eq 1 ]]; then
  log "步骤 5/5：[dry-run] 跳过线上哈希比对，演练完成（未修改远程文件）。"
  exit 0
fi

log "步骤 5/5：执行线上验活（${PUBLIC_BASE_URL}/）..."
TMP_INDEX="$(mktemp)"
trap 'rm -f "$TMP_INDEX"' EXIT

CACHE_BUST="v=${VERSION}&t=$(date -u +%s)"
curl --fail --location --silent --show-error --connect-timeout 10 --max-time 30 \
  "${PUBLIC_BASE_URL}/?${CACHE_BUST}" -o "$TMP_INDEX"

SERVED_HASH="$(shasum -a 256 "$TMP_INDEX" | awk '{print $1}')"
if [[ "$SERVED_HASH" != "$LOCAL_INDEX_HASH" ]]; then
  die "线上首页内容哈希不一致（期望 ${LOCAL_INDEX_HASH}，实际 ${SERVED_HASH}）"
fi
log "首页校验通过（HTTP 200，SHA-256 精确匹配）"

for rel_asset in "${ASSET_PATHS[@]}"; do
  asset_url="${PUBLIC_BASE_URL}/${rel_asset}"
  if ! curl --fail --location --head --silent --show-error --connect-timeout 10 --max-time 20 "$asset_url" >/dev/null 2>&1; then
    curl --fail --location --silent --show-error --connect-timeout 10 --max-time 20 "$asset_url" -o /dev/null \
      || die "静态资源验活失败：${asset_url}"
  fi
  log "资源校验通过（HTTP 200）：${rel_asset}"
done

log "部署与线上验活全部完成！访问地址：${PUBLIC_BASE_URL}/"
