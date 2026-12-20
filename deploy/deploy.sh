#!/usr/bin/env bash
# ==============================================================================
# ALAZAB ART — Continuous Zero-Downtime Deployment & Rollback Script
# Target Server Path: /var/www/core/alazab-art
# Target Domains:     https://alazab.art & https://www.alazab.art
#
# Usage:
#   ./deploy/deploy.sh              # Deploy current branch (default: main)
#   ./deploy/deploy.sh main         # Deploy specific branch or git tag
#   ./deploy/deploy.sh --rollback   # Instant rollback to previous build
# ==============================================================================
set -euo pipefail

APP_DIR="/var/www/core/alazab-art"
APP_NAME="alazab-core"
APP_PORT="${PORT:-4100}"
HEALTH_URL="http://127.0.0.1:${APP_PORT}/api/health"
HOME_URL="http://127.0.0.1:${APP_PORT}/"
PORTFOLIO_URL="http://127.0.0.1:${APP_PORT}/portfolio"

cd "$APP_DIR"

reload_service() {
  if command -v pm2 >/dev/null 2>&1; then
    if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
      pm2 reload "$APP_NAME" --update-env
    else
      sudo mkdir -p /var/log/alazab-core
      pm2 start "$APP_DIR/deploy/ecosystem.config.cjs" --env production
    fi
    pm2 save
  elif systemctl is-active --quiet "$APP_NAME" 2>/dev/null; then
    sudo systemctl restart "$APP_NAME"
  else
    echo "[ERROR] Neither PM2 nor systemd service '$APP_NAME' was found."
    exit 1
  fi
}

verify_health() {
  local retries=15
  for i in $(seq 1 "$retries"); do
    if curl -fsS --max-time 3 "$HEALTH_URL" | grep -q '"status":"ok"'; then
      local home_code portfolio_code
      home_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$HOME_URL")
      portfolio_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$PORTFOLIO_URL")
      if [ "$home_code" = "200" ] && [ "$portfolio_code" = "200" ]; then
        echo "[OK] Smoke test passed: /api/health=200, /=200, /portfolio=200"
        return 0
      fi
    fi
    sleep 1
  done
  return 1
}

if [ "${1:-}" = "--rollback" ]; then
  if [ ! -d "$APP_DIR/.output.prev" ]; then
    echo "[ERROR] No previous build backup (.output.prev) found to roll back."
    exit 1
  fi
  if [ -f "$APP_DIR/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    source "$APP_DIR/.env"
    set +a
  fi
  APP_PORT="${PORT:-4100}"
  HEALTH_URL="http://127.0.0.1:${APP_PORT}/api/health"
  HOME_URL="http://127.0.0.1:${APP_PORT}/"
  PORTFOLIO_URL="http://127.0.0.1:${APP_PORT}/portfolio"
  echo "[ROLLBACK] Restoring previous build..."
  rm -rf "$APP_DIR/.output.failed"
  [ -d "$APP_DIR/.output" ] && mv "$APP_DIR/.output" "$APP_DIR/.output.failed"
  mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
  reload_service
  verify_health
  echo "[OK] Rollback completed cleanly."
  exit 0
fi

BRANCH="${1:-main}"

if [ ! -f "$APP_DIR/.env" ]; then
  echo "[ERROR] Missing $APP_DIR/.env — copy .env.example to .env and fill secrets first."
  exit 1
fi

echo "==> [1/5] Pulling latest code ($BRANCH) in $APP_DIR..."
git fetch origin "$BRANCH" --tags
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

echo "==> [2/5] Installing dependencies with pnpm..."
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    corepack enable pnpm
  else
    echo "[ERROR] pnpm is not installed. Run 'corepack enable pnpm' or 'npm i -g pnpm'."
    exit 1
  fi
fi
pnpm install --frozen-lockfile

echo "==> [3/5] Backing up previous build & compiling Node production bundle..."
if [ -d "$APP_DIR/.output" ]; then
  rm -rf "$APP_DIR/.output.prev"
  cp -a "$APP_DIR/.output" "$APP_DIR/.output.prev"
fi

# Export build-time VITE_* and runtime PORT variables from .env safely
set -a
# shellcheck disable=SC1091
source "$APP_DIR/.env"
set +a

APP_PORT="${PORT:-4100}"
HEALTH_URL="http://127.0.0.1:${APP_PORT}/api/health"
HOME_URL="http://127.0.0.1:${APP_PORT}/"
PORTFOLIO_URL="http://127.0.0.1:${APP_PORT}/portfolio"

pnpm run build:server

echo "==> [4/5] Reloading $APP_NAME with zero downtime..."
reload_service

echo "==> [5/5] Running automated post-deploy smoke test..."
if ! verify_health; then
  echo "[CRITICAL] Healthcheck failed after deploy! Auto-rolling back..."
  if [ -d "$APP_DIR/.output.prev" ]; then
    rm -rf "$APP_DIR/.output"
    mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
    reload_service
  fi
  exit 1
fi

echo "==> ALAZAB ART deployed successfully to https://alazab.art (commit: $(git rev-parse --short HEAD))"
