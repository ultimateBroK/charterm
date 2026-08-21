#!/usr/bin/env bash
#
# setup-deploy.sh — reproducible deployment script for the chat-test (Chart Lab)
# forex desk. Run on a fresh machine to deploy the server + systemd user service
# + 24/7 MT5/Telegram monitoring. The desktop app entry is installed by the user
# via the Chrome PWA ("Install Chart Lab" from http://localhost:3000).
#
# Mode (CHAT_TEST_MODE): "dev" (default) runs `next dev` with HMR so code edits
# reflect instantly; "prod" builds + runs `next start` (lighter, no hot reload).
#
# Usage:
#   bash scripts/setup-deploy.sh [PROJECT_DIR]          # dev mode (default)
#   CHAT_TEST_MODE=prod bash scripts/setup-deploy.sh     # production mode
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
MODE="${CHAT_TEST_MODE:-dev}"

echo "==> Project: $PROJECT  (mode: $MODE)"

# --- 0. Prerequisites -----------------------------------------------------
command -v "$BUN" >/dev/null 2>&1 || { echo "ERROR: bun not found (install: https://bun.sh)."; exit 1; }
command -v systemctl >/dev/null 2>&1 || { echo "ERROR: systemd not available (user services required)."; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "ERROR: curl not found."; exit 1; }

# --- 1. instrumentation.ts (24/7 MT5 worker bootstrap) ----------------------
if [ -f "$PROJECT/instrumentation.ts" ]; then
  echo "==> instrumentation.ts already present, keeping it"
else
  echo "==> Creating instrumentation.ts"
  cat > "$PROJECT/instrumentation.ts" <<'TS'
/**
 * instrumentation.ts — runs once when the Next.js server boots (Node.js runtime).
 * Starts the MT5 background worker (MCP polling + Telegram alerts) at server
 * start so monitoring runs 24/7 even before any browser opens the app. Config
 * comes from .data/mt5-server-config.json (single source of truth).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const [{ loadRuntimeMcpConfig }, { ensureMt5BackgroundWorkerStarted }] =
      await Promise.all([
        import("./lib/mt5/runtime-config"),
        import("./lib/mt5/background-worker"),
      ]);
    const cfg = loadRuntimeMcpConfig();
    const telegramConfigStr = cfg.telegramConfig
      ? JSON.stringify(cfg.telegramConfig)
      : "";
    await ensureMt5BackgroundWorkerStarted(cfg.endpoint, cfg.apiKey, telegramConfigStr);
    console.log("[instrumentation] MT5 background worker started (24/7 monitoring)");
  } catch (e) {
    console.error("[instrumentation] failed to start MT5 background worker:", e);
  }
}
TS
fi

# --- 2. systemd user service -----------------------------------------------
SERVICE_DIR="$HOME_DIR/.config/systemd/user"
mkdir -p "$SERVICE_DIR"
SERVICE="$SERVICE_DIR/chat-test.service"

if [ "$MODE" = "prod" ]; then
  EXEC="$BUN run start"
  NODE_ENV_LINE="Environment=NODE_ENV=production"
  DESC="Next.js production server (chat-test)"
else
  EXEC="$BUN run dev"
  NODE_ENV_LINE="# dev mode (HMR) — no NODE_ENV override; next dev sets development"
  DESC="Next.js dev server (chat-test, HMR)"
fi

cat > "$SERVICE" <<EOF
[Unit]
Description=Chart Lab forex desk — $DESC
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
  echo "==> Building production (bun run build)"
  (cd "$PROJECT" && "$BUN" run build)
fi

# --- 5. enable + start the service ------------------------------------------
echo "==> Enabling + starting chat-test.service"
systemctl --user daemon-reload
systemctl --user enable --now chat-test.service

echo
echo "==> DONE. (mode: $MODE)"
echo "    Server:  http://localhost:3000  (LAN: http://<this-ip>:3000)"
echo "    Install the app: open http://localhost:3000 in Chrome -> 'Install Chart Lab'"
echo "    MT5/Telegram config: $CONFIG"
echo "    View logs:  journalctl --user -u chat-test -f"
