/**
 * instrumentation.ts — runs once when the Next.js server boots (Node.js runtime).
 *
 * Why: the MT5 background worker (MCP polling + Telegram trade alerts) is normally
 * started lazily by /api/mt5/account — i.e. only once a browser opens the app.
 * For 24/7 monitoring we start it here at server start, using the gitignored
 * runtime config (.data/mt5-server-config.json) as the single source of truth,
 * so Telegram alerts flow even when no app window is ever opened.
 *
 * All node:* modules are imported lazily inside register() so the file stays
 * clean for the Edge Runtime bundle (it only ever executes in Node.js).
 */
export async function register() {
  // Only run in the Node.js server runtime — never on the edge, never in build.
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

    // Load the nested telegramConfig from the same gitignored config file.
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
