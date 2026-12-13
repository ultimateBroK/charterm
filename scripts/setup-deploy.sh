#!/usr/bin/env bash
#
# setup-deploy.sh — reproducible deployment script for Charterm
# forex desk. Run on a fresh machine to deploy the server + systemd user service
# + 24/7 MT5/Telegram monitoring. The desktop app entry is installed by the user
# via the Chrome PWA ("Install Charterm" from http://localhost:3000).
#
# Mode (CHARTERM_MODE): "dev" (default) runs `bun run dev` (`charterm_server :3001` + `rsbuild dev`
# HMR :3000); "prod" builds + runs `bun run start` (`./target/release/charterm_server`).
#
# Usage:
#   bash scripts/setup-deploy.sh [PROJECT_DIR]          # dev mode (default)
#   CHARTERM_MODE=prod bash scripts/setup-deploy.sh     # production mode
#
# Safe & idempotent: re-running overwrites the generated config with identical
# content and is a no-op for already-running pieces. It never touches git state
# and never deletes anything.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="${1:-$(dirname "$SCRIPT_DIR")}"
PROJECT="$(cd "$PROJECT" && pwd)"
HOME_DIR="$HOME"
BUN="${BUN:-/usr/bin/bun}"
MODE="${CHARTERM_MODE:-${CHAT_TEST_MODE:-dev}}"

echo "==> Project: $PROJECT  (mode: $MODE)"

# --- 0. Prerequisites -----------------------------------------------------
command -v "$BUN" >/dev/null 2>&1 || { echo "ERROR: bun not found (install: https://bun.sh)."; exit 1; }
command -v systemctl >/dev/null 2>&1 || { echo "ERROR: systemd not available (user services required)."; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "ERROR: curl not found."; exit 1; }

# --- 1. Single-Rust backend note (charterm_server starts MT5 worker natively) ---
echo "==> Using pure-Rust charterm_server (native MT5/Telegram worker)"

# --- 2. systemd user service -----------------------------------------------
SERVICE_DIR="$HOME_DIR/.config/systemd/user"
mkdir -p "$SERVICE_DIR"
SERVICE="$SERVICE_DIR/charterm.service"

if [ "$MODE" = "prod" ]; then
  EXEC="$BUN run start"
  NODE_ENV_LINE="Environment=NODE_ENV=production"
  DESC="Charterm pure-Rust production server"
else
  EXEC="$BUN run dev"
  NODE_ENV_LINE="# dev mode (HMR) — scripts/dev.ts runs charterm_server :3001 + rsbuild dev :3000"
  DESC="Charterm dev server (charterm_server + rsbuild HMR)"
fi

cat > "$SERVICE" <<EOF
[Unit]
Description=Charterm forex desk — $DESC
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$PROJECT
Environment=HOME=$HOME_DIR
Environment=PATH=/usr/local/bin:/usr/bin:/bin:$HOME_DIR/.bun/bin
Environment=HOSTNAME=0.0.0.0
Environment=PORT=3000
$NODE_ENV_LINE
ExecStart=$EXEC
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF
echo "==> Wrote $SERVICE"

# --- 3. .data runtime config template ---------------------------------------
DATADIR="$PROJECT/.data"
mkdir -p "$DATADIR"
CONFIG="$DATADIR/mt5-server-config.json"
if [ -f "$CONFIG" ]; then
  echo "==> $CONFIG exists, keeping it (add per-port keys to portKeys if needed)"
else
  cat > "$CONFIG" <<'JSON'
{
  "mcpEndpoint": "http://127.0.0.1:22345/mcp",
  "apiKey": "",
  "leverage": 400,
  "portKeys": { "22345": "" },
  "telegramConfig": {
    "botToken": "",
    "chatId": "",
    "enabled": false,
    "language": "vi",
    "notifyTradeOpening": true,
    "notifyTradeClosing": true,
    "notifyTpModifications": true,
    "notifySlModifications": true,
    "showPositionChart": true
  }
}
JSON
  echo "==> Created $CONFIG (TEMPLATE — fill in apiKey/portKeys/telegramConfig!)"
fi

# --- 4. install deps (+ production build in prod mode) ----------------------
if [ ! -d "$PROJECT/node_modules" ]; then
  echo "==> Running bun install"
  (cd "$PROJECT" && "$BUN" install)
fi
if [ "$MODE" = "prod" ]; then
  echo "==> Building production (bun run build:prod)"
  (cd "$PROJECT" && "$BUN" run build:prod)
fi

# --- 5. enable + start the service ------------------------------------------
echo "==> Enabling + starting charterm.service"
systemctl --user daemon-reload
systemctl --user enable --now charterm.service

echo
echo "==> DONE. (mode: $MODE)"
echo "    Server:  http://localhost:3000  (LAN: http://<this-ip>:3000)"
echo "    Install the app: open http://localhost:3000 in Chrome -> 'Install Charterm'"
echo "    MT5/Telegram config: $CONFIG"
echo "    View logs:  journalctl --user -u charterm -f"
