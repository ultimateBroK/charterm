#!/usr/bin/env bash
#
# setup-deploy.sh — reproducible deployment script for the chat-test (Chart Lab)
# forex desk. Run on a fresh machine to deploy the production server + systemd
# user service + 24/7 MT5/Telegram monitoring. The desktop app entry is installed
# by the user via the Chrome PWA ("Install Chart Lab" from http://localhost:3000).
#
# Usage:
#   bash scripts/setup-deploy.sh [PROJECT_DIR]     # default: project root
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

echo "==> Project: $PROJECT"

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
 * node:* modules are imported lazily so the file stays clean for the edge bundle.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const [{ loadRuntimeMcpConfig }, { ensureMt5BackgroundWorkerStarted }, nodeFs, nodePath] =
      await Promise.all([
        import("./lib/mt5/runtime-config"),
        import("./lib/mt5/background-worker"),
        import("node:fs"),
        import("node:path"),
      ]);
    const { existsSync, readFileSync } = nodeFs;
    const path = (nodePath as any).default ?? nodePath;
    const cfg = loadRuntimeMcpConfig();

    let telegramConfigStr = "";
    try {
      const cfgPath = path.join(process.cwd(), ".data", "mt5-server-config.json");
      if (existsSync(cfgPath)) {
        const raw = JSON.parse(readFileSync(cfgPath, "utf-8"));
        if (raw.telegramConfig) telegramConfigStr = JSON.stringify(raw.telegramConfig);
      }
    } catch (e) {
      console.error("[instrumentation] failed to read telegram config:", e);
    }

    await ensureMt5BackgroundWorkerStarted(cfg.endpoint, cfg.apiKey, telegramConfigStr);
    console.log("[instrumentation] MT5 background worker started (24/7 monitoring)");
  } catch (e) {
    console.error("[instrumentation] failed to start MT5 background worker:", e);
  }
}
TS
fi

# --- 2. systemd user service (production) ----------------------------------
SERVICE_DIR="$HOME_DIR/.config/systemd/user"
mkdir -p "$SERVICE_DIR"
SERVICE="$SERVICE_DIR/chat-test.service"
cat > "$SERVICE" <<EOF
[Unit]
Description=Chart Lab forex desk — Next.js production server (chat-test)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$PROJECT
Environment=HOME=$HOME_DIR
Environment=PATH=/usr/local/bin:/usr/bin:/bin:$HOME_DIR/.bun/bin
Environment=HOSTNAME=0.0.0.0
Environment=PORT=3000
Environment=NODE_ENV=production
ExecStart=$BUN run start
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

# --- 4. install deps + production build -------------------------------------
if [ ! -d "$PROJECT/node_modules" ]; then
  echo "==> Running bun install"
  (cd "$PROJECT" && "$BUN" install)
fi
echo "==> Building production (bun run build)"
(cd "$PROJECT" && "$BUN" run build)

# --- 5. enable + start the service ------------------------------------------
echo "==> Enabling + starting chat-test.service"
systemctl --user daemon-reload
systemctl --user enable --now chat-test.service

echo
echo "==> DONE."
echo "    Server:  http://localhost:3000  (LAN: http://<this-ip>:3000)"
echo "    Install the app: open http://localhost:3000 in Chrome -> 'Install Chart Lab'"
echo "    MT5/Telegram config: $CONFIG"
echo "    View logs:  journalctl --user -u chat-test -f"
