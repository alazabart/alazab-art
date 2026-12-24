#!/usr/bin/env bash
# ==============================================================================
# ALAZAB ART — Unified One-Command Build, Security Check & Zero-Downtime Deploy
# Server Path: /var/www/core/alazab-art
# Port:        127.0.0.1:4100 (overridable via PORT in .env)
# Domains:     https://alazab.art & https://www.alazab.art
#
# Usage:
#   ./deploy/deploy.sh                    # Pull main, verify, build Node server, deploy, test
#   ./deploy/deploy.sh main               # Deploy a specific branch or tag
#   ./deploy/deploy.sh --first-time       # Also prepare logs, logrotate, Nginx config & SSL check
#   ./deploy/deploy.sh --skip-pull        # Build & deploy current working tree without git pull
#   ./deploy/deploy.sh --with-nginx       # Re-install Nginx config and reload safely
#   ./deploy/deploy.sh --update-lockfile  # Run pnpm install --no-frozen-lockfile once after upgrades
#   ./deploy/deploy.sh --rollback         # Instant rollback to .output.prev
# ==============================================================================
set -euo pipefail

APP_DIR="/var/www/core/alazab-art"
APP_NAME="alazab-core"
LOG_DIR="/var/log/alazab-core"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}"
BRANCH="main"
FIRST_TIME=0
SKIP_PULL=0
WITH_NGINX=0
UPDATE_LOCKFILE=0
DO_ROLLBACK=0

for arg in "$@"; do
  case "$arg" in
    --first-time)
      FIRST_TIME=1
      WITH_NGINX=1
      ;;
    --skip-pull)
      SKIP_PULL=1
      ;;
    --with-nginx)
      WITH_NGINX=1
      ;;
    --update-lockfile)
      UPDATE_LOCKFILE=1
      ;;
    --rollback)
      DO_ROLLBACK=1
      ;;
    -h|--help)
      sed -n '2,15p' "$0"
      exit 0
      ;;
    *)
      BRANCH="$arg"
      ;;
  esac
done

cd "$APP_DIR"

load_env_and_urls() {
  if [ -f "$APP_DIR/.env" ]; then
    local perms
    perms="$(stat -c '%a' "$APP_DIR/.env" 2>/dev/null || echo '')"
    if [ -n "$perms" ] && [ "$perms" != "600" ] && [ "$perms" != "400" ]; then
      echo "==> Hardening .env file permissions ($perms -> 600)..."
      chmod 600 "$APP_DIR/.env"
    fi
    set -a
    # shellcheck disable=SC1091
    source "$APP_DIR/.env"
    set +a
  fi
  APP_PORT="${PORT:-4100}"
  HEALTH_URL="http://127.0.0.1:${APP_PORT}/api/health"
  HOME_URL="http://127.0.0.1:${APP_PORT}/"
  PORTFOLIO_URL="http://127.0.0.1:${APP_PORT}/portfolio"
  ESTIMATE_URL="http://127.0.0.1:${APP_PORT}/estimate"
  BRAND_URL="http://127.0.0.1:${APP_PORT}/brand/wordmark-dark.png"
}

check_required_env() {
  local missing=()
  for key in SUPABASE_URL VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY SUPABASE_SERVICE_ROLE_KEY; do
    if [ -z "${!key:-}" ]; then
      missing+=("$key")
    fi
  done
  if [ "${#missing[@]}" -gt 0 ]; then
    echo "[ERROR] Missing required environment variable(s) in $APP_DIR/.env: ${missing[*]}"
    exit 1
  fi
}

install_nginx_and_logrotate() {
  echo "==> Preparing log directory, logrotate, and Nginx config..."
  sudo mkdir -p "$LOG_DIR" /var/www/certbot
  if [ -f "$APP_DIR/deploy/logrotate-alazab-core" ]; then
    sudo cp "$APP_DIR/deploy/logrotate-alazab-core" /etc/logrotate.d/alazab-core
  fi
  sudo cp "$APP_DIR/deploy/nginx/alazab.art.conf" /etc/nginx/sites-available/alazab.art
  sudo ln -sf /etc/nginx/sites-available/alazab.art /etc/nginx/sites-enabled/alazab.art
  if [ -f /etc/letsencrypt/live/alazab.art/fullchain.pem ]; then
    sudo nginx -t
    sudo systemctl reload nginx
  else
    echo "[WARN] SSL cert not found at /etc/letsencrypt/live/alazab.art/fullchain.pem."
    echo "       Run: sudo certbot certonly --webroot -w /var/www/certbot -d alazab.art -d www.alazab.art"
  fi
}

reload_service() {
  if command -v pm2 >/dev/null 2>&1; then
    sudo mkdir -p "$LOG_DIR"
    if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
      pm2 reload "$APP_NAME" --update-env
    else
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
  local retries=20
  for _ in $(seq 1 "$retries"); do
    if curl -fsS --max-time 3 "$HEALTH_URL" | grep -q '"status":"ok"'; then
      local home_code portfolio_code estimate_code brand_code
      home_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$HOME_URL")
      portfolio_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$PORTFOLIO_URL")
      estimate_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$ESTIMATE_URL")
      brand_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$BRAND_URL")
      if [ "$home_code" = "200" ] && [ "$portfolio_code" = "200" ] && [ "$estimate_code" = "200" ] && [ "$brand_code" = "200" ]; then
        echo "[OK] Smoke test passed: /api/health=200, /=200, /portfolio=200, /estimate=200, /brand=200 (port ${APP_PORT})"
        return 0
      fi
    fi
    sleep 1
  done
  return 1
}

# ---- Rollback path ----
if [ "$DO_ROLLBACK" -eq 1 ]; then
  if [ ! -d "$APP_DIR/.output.prev" ]; then
    echo "[ERROR] No previous build backup (.output.prev) found to roll back."
    exit 1
  fi
  load_env_and_urls
  echo "[ROLLBACK] Restoring previous build..."
  rm -rf "$APP_DIR/.output.failed"
  [ -d "$APP_DIR/.output" ] && mv "$APP_DIR/.output" "$APP_DIR/.output.failed"
  mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
  reload_service
  verify_health
  echo "[OK] Rollback completed cleanly."
  exit 0
fi

# ---- Pre-flight checks ----
if [ ! -f "$APP_DIR/.env" ]; then
  echo "[ERROR] Missing $APP_DIR/.env — copy .env.example to .env and fill secrets first."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js is not installed."
  exit 1
fi

load_env_and_urls
check_required_env

if [ "$FIRST_TIME" -eq 1 ]; then
  sudo mkdir -p "$LOG_DIR"
fi

# ---- Step 1: Pull latest source ----
if [ "$SKIP_PULL" -eq 0 ]; then
  echo "==> [1/6] Pulling latest code ($BRANCH) in $APP_DIR..."
  git fetch origin "$BRANCH" --tags
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
else
  echo "==> [1/6] Skipping git pull (--skip-pull)"
fi

# ---- Step 2: Install dependencies ----
echo "==> [2/6] Installing dependencies with pnpm..."
if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    corepack enable pnpm
  else
    echo "[ERROR] pnpm is not installed. Run 'corepack enable pnpm' or 'npm i -g pnpm'."
    exit 1
  fi
fi
if [ "$UPDATE_LOCKFILE" -eq 1 ]; then
  echo "==> Syncing pnpm-lock.yaml (--update-lockfile)..."
  pnpm install --no-frozen-lockfile
else
  if ! pnpm install --frozen-lockfile; then
    echo "[ERROR] pnpm-lock.yaml is out of sync with package.json."
    echo "        Re-run once with: ./deploy/deploy.sh --update-lockfile"
    exit 1
  fi
fi

# ---- Step 3: Clean stale artifacts, backup & build Node production bundle ----
echo "==> [3/6] Cleaning stale artifacts & compiling Node production bundle..."
rm -rf "$APP_DIR/.wrangler"
if [ -d "$APP_DIR/.output" ] && [ -f "$APP_DIR/.output/server/index.mjs" ]; then
  rm -rf "$APP_DIR/.output.prev"
  cp -a "$APP_DIR/.output" "$APP_DIR/.output.prev"
fi
rm -rf "$APP_DIR/.output"

# Always build using Node.js server preset (regenerates src/routeTree.gen.ts too)
pnpm run build:server

if [ ! -f "$APP_DIR/.output/server/index.mjs" ]; then
  echo "[ERROR] Build did not produce .output/server/index.mjs — aborting deploy."
  if [ -d "$APP_DIR/.output.prev" ]; then
    rm -rf "$APP_DIR/.output"
    mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
  fi
  exit 1
fi

if [ ! -f "$APP_DIR/.output/public/brand/wordmark-dark.png" ]; then
  echo "[ERROR] Missing brand asset .output/public/brand/wordmark-dark.png — aborting deploy."
  if [ -d "$APP_DIR/.output.prev" ]; then
    rm -rf "$APP_DIR/.output"
    mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
  fi
  exit 1
fi

# ---- Step 4: TypeScript check (after routeTree.gen.ts is freshly generated) ----
echo "==> [4/6] Running TypeScript check (NODE_OPTIONS=$NODE_OPTIONS)..."
if ! pnpm run typecheck; then
  echo "[ERROR] TypeScript check failed — restoring previous build."
  if [ -d "$APP_DIR/.output.prev" ]; then
    rm -rf "$APP_DIR/.output"
    mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
  fi
  exit 1
fi

# ---- Step 5: Reload service & optional Nginx/logrotate sync ----
echo "==> [5/6] Reloading $APP_NAME on 127.0.0.1:${APP_PORT}..."
reload_service

if [ "$WITH_NGINX" -eq 1 ]; then
  install_nginx_and_logrotate
fi

# ---- Step 6: Smoke test with automatic rollback ----
echo "==> [6/6] Running automated post-deploy smoke test..."
if ! verify_health; then
  echo "[CRITICAL] Healthcheck failed after deploy! Auto-rolling back..."
  if [ -d "$APP_DIR/.output.prev" ]; then
    rm -rf "$APP_DIR/.output.failed"
    mv "$APP_DIR/.output" "$APP_DIR/.output.failed"
    mv "$APP_DIR/.output.prev" "$APP_DIR/.output"
    reload_service
  fi
  exit 1
fi

COMMIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo 'local')"
echo "==> ALAZAB ART deployed cleanly to https://alazab.art (port ${APP_PORT}, commit: ${COMMIT_SHA})"
