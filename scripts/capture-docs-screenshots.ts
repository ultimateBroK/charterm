#!/usr/bin/env bun
/**
 * Capture live HiDPI screenshots of Charterm across all 5 hubs for docs showcase.
 * Pure-Bun Chromium CDP + sharp (zero Python/Pixi dependencies).
 *
 * Run:
 *   bun run scripts/capture-docs-screenshots.ts
 *   DOCS_BASE_URL=http://localhost:3000 bun run scripts/capture-docs-screenshots.ts
 */

import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dir, "..");
const RAW_DIR = path.join(ROOT, "docs", "assets", "raw");
const BASE_URL = (process.env.DOCS_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const CHROMIUM_BIN = process.env.CHROMIUM_BIN ?? "/usr/bin/chromium";
const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 2 };
const MOBILE_VIEWPORT = { width: 390, height: 844, deviceScaleFactor: 2 };
const IS_LOOPBACK = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(BASE_URL);
if (IS_LOOPBACK) {
  const existing = process.env.NO_PROXY ?? process.env.no_proxy ?? "";
  const merged = existing ? `${existing},127.0.0.1,localhost` : "127.0.0.1,localhost";
  process.env.NO_PROXY = merged;
  process.env.no_proxy = merged;
}

export const ERROR_MARKERS = [
  "Internal Server Error",
  "Application error",
  "500 Internal Server Error",
  "This page could not be found",
  "Nothing lives at this address",
  "Không tìm thấy trang này",
  "Mã lỗi 404",
  "Error 404",
] as const;

export async function assertServerReachable(baseUrl: string = BASE_URL): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const resp = await fetch(`${baseUrl}/api/desk/session`, { signal: controller.signal });
    if (resp.status >= 400) {
      throw new Error(`Server returned HTTP ${resp.status}`);
    }
    const payload = (await resp.json()) as unknown;
    if (!payload || typeof payload !== "object") {
      throw new Error("Unexpected empty/non-JSON response from /api/desk/session");
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(
      `[capture-docs] ERROR: Charterm server unreachable at ${baseUrl} (${msg}).\n` +
        "Start it first with `bun dev` or `bun run start:rust` in another terminal.",
    );
    process.exit(1);
  } finally {
    clearTimeout(timer);
  }
}

export async function assertNonBlankPng(
  filePath: string,
  opts: { minStddev?: number; chartOnly?: boolean } = {},
): Promise<void> {
  const minStddev = opts.minStddev ?? 8.0;
  const chartOnly = opts.chartOnly ?? false;

  const { data, info } = await sharp(filePath)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const x0 = Math.floor(w * (chartOnly ? 0.08 : 0.15));
  const x1 = Math.floor(w * (chartOnly ? 0.68 : 0.85));
  const y0 = Math.floor(h * (chartOnly ? 0.18 : 0.2));
  const y1 = Math.floor(h * (chartOnly ? 0.56 : 0.8));
  const label = chartOnly ? "chart plot" : "center";

  let count = 0;
  let sum = 0;
  let sumSq = 0;
  for (let y = y0; y < y1; y++) {
    const rowOff = y * w * 3;
    for (let x = x0; x < x1; x++) {
      const idx = rowOff + x * 3;
      for (let c = 0; c < 3; c++) {
        const v = data[idx + c]!;
        sum += v;
        sumSq += v * v;
        count += 1;
      }
    }
  }
  const mean = count > 0 ? sum / count : 0;
  const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0;
  const stddev = Math.sqrt(variance);

  if (stddev < minStddev) {
    throw new Error(
      `Screenshot ${path.basename(filePath)} appears blank (${label} RGB stddev=${stddev.toFixed(2)} < ${minStddev})`,
    );
  }
}

type CdpPending = {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};

class CdpClient {
  private ws: WebSocket;
  private seq = 0;
  private pending = new Map<number, CdpPending>();
  private eventListeners = new Map<string, Set<(params: Record<string, unknown> | undefined) => void>>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : new TextDecoder().decode(ev.data)) as {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: unknown;
        error?: { message?: string };
      };
      if (typeof msg.id === "number") {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) entry.reject(new Error(msg.error.message ?? "CDP error"));
          else entry.resolve(msg.result);
        }
      } else if (msg.method) {
        const set = this.eventListeners.get(msg.method);
        if (set) {
          for (const fn of set) fn(msg.params);
        }
      }
    });
  }

  static async connect(wsUrl: string): Promise<CdpClient> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error(`CDP WebSocket failed: ${wsUrl}`)), { once: true });
    });
    return new CdpClient(ws);
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, 25_000);
      this.pending.set(id, { resolve: (v) => resolve(v as T), reject, timer });
      const payload: Record<string, unknown> = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(method: string, fn: (params: Record<string, unknown> | undefined) => void): () => void {
    let set = this.eventListeners.get(method);
    if (!set) {
      set = new Set();
      this.eventListeners.set(method, set);
    }
    set.add(fn);
    return () => set!.delete(fn);
  }

  close(): void {
    this.ws.close();
  }
}

async function waitForWsEndpoint(proc: ReturnType<typeof Bun.spawn>): Promise<string> {
  const stderr = proc.stderr as ReadableStream<Uint8Array>;
  const reader = stderr.getReader();
  const dec = new TextDecoder();
  let buf = "";
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const match = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
    if (match?.[1]) {
      reader.releaseLock();
      return match[1];
    }
  }
  throw new Error(`Chromium did not emit DevTools WS URL. Output: ${buf.slice(0, 400)}`);
}

async function resolveFightingProprAccountId(baseUrl: string = BASE_URL): Promise<string | null> {
  try {
    const resp = await fetch(`${baseUrl}/api/propr/account`);
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      accounts?: Array<{ accountId?: string; label?: string }>;
      selectedAccountId?: string;
    };
    const accounts = Array.isArray(data.accounts) ? data.accounts : [];
    const fighting = accounts.find(
      (a) => typeof a.label === "string" && /fighting/i.test(a.label),
    );
    return fighting?.accountId ?? data.selectedAccountId ?? accounts[0]?.accountId ?? null;
  } catch {
    return null;
  }
}

async function createPageTarget(
  cdp: CdpClient,
  colorScheme: "dark" | "light",
  opts: { mobile?: boolean; proprAccountId?: string | null } = {},
): Promise<{ sessionId: string; targetId: string; contextId: string }> {
  const mobile = opts.mobile ?? false;
  const vp = mobile ? MOBILE_VIEWPORT : VIEWPORT;
  const proprAccountId = opts.proprAccountId ?? null;
  const { browserContextId } = await cdp.send<{ browserContextId: string }>("Target.createBrowserContext");
  const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", {
    url: "about:blank",
    browserContextId,
  });
  const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Network.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send(
    "Emulation.setDeviceMetricsOverride",
    {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: vp.deviceScaleFactor,
      mobile,
    },
    sessionId,
  );
  if (mobile) {
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true }, sessionId);
  }
  await cdp.send(
    "Emulation.setEmulatedMedia",
    {
      features: [
        { name: "prefers-color-scheme", value: colorScheme },
        { name: "prefers-reduced-motion", value: "reduce" },
      ],
    },
    sessionId,
  );
  const seededSettings = JSON.stringify({
    dataSource: "propr",
    trackingAccount: {
      mode: "propr",
      proprAccountId,
    },
  });
  await cdp.send(
    "Page.addScriptToEvaluateOnNewDocument",
    {
      source: `
        localStorage.setItem('charterm-theme', '${colorScheme}');
        if (${JSON.stringify(Boolean(proprAccountId))}) {
          localStorage.setItem('charterm:settings', ${JSON.stringify(seededSettings)});
        }
      `,
    },
    sessionId,
  );
  return { sessionId, targetId, contextId: browserContextId };
}

async function evaluate<T>(cdp: CdpClient, sessionId: string, expression: string): Promise<T> {
  const res = await cdp.send<{ result?: { value?: T }; exceptionDetails?: { text?: string } }>(
    "Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  );
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.text ?? "Runtime.evaluate exception");
  }
  return res.result?.value as T;
}

async function setTheme(cdp: CdpClient, sessionId: string, theme: "dark" | "light"): Promise<void> {
  await evaluate(
    cdp,
    sessionId,
    `(() => {
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add('${theme}');
      root.style.colorScheme = '${theme}';
      try {
        localStorage.setItem('charterm-theme', '${theme}');
        localStorage.setItem('theme', '${theme}');
      } catch {}
    })()`,
  );
  await Bun.sleep(400);
}

async function capturePage(
  cdp: CdpClient,
  sessionId: string,
  route: string,
  filename: string,
  opts: {
    theme?: "dark" | "light";
    settleMs?: number;
    chartOnly?: boolean;
    waitForText?: string;
    forbidText?: string[];
  } = {},
): Promise<string> {
  const theme = opts.theme ?? "dark";
  const settleMs = opts.settleMs ?? 2400;
  const chartOnly = opts.chartOnly ?? false;
  const waitForText = opts.waitForText;
  const forbidText = opts.forbidText ?? [];
  const url = `${BASE_URL}${route}`;
  console.log(`[capture-docs] -> ${filename} (${url}, theme=${theme})`);

  let docStatus: number | null = null;
  const offResp = cdp.on("Network.responseReceived", (p) => {
    const resp = p?.response;
    if (
      p?.type === "Document" &&
      typeof resp === "object" &&
      resp !== null &&
      "status" in resp &&
      typeof resp.status === "number"
    ) {
      docStatus = resp.status;
    }
  });

  let domLoaded = false;
  const offLoad = cdp.on("Page.domContentEventFired", () => {
    domLoaded = true;
  });

  try {
    await cdp.send("Page.navigate", { url }, sessionId);
    const deadline = Date.now() + 25_000;
    while (!domLoaded && Date.now() < deadline) {
      await Bun.sleep(50);
    }
    if (!domLoaded) throw new Error(`Timed out waiting for DOMContentLoaded on ${url}`);
  } finally {
    offResp();
    offLoad();
  }

  if (docStatus === null || docStatus >= 400) {
    throw new Error(`Navigation failed for ${url}: HTTP ${docStatus ?? "no response"}`);
  }

  await evaluate(cdp, sessionId, "document.fonts ? document.fonts.ready : Promise.resolve()");
  await Bun.sleep(settleMs);

  let bodyText = "";
  const lazyDeadline = Date.now() + 18_000;
  while (Date.now() < lazyDeadline) {
    bodyText = await evaluate<string>(cdp, sessionId, "document.body ? document.body.innerText : ''");
    const stillLoading =
      bodyText.includes("Loading data...") ||
      bodyText.includes("Đang tải dữ liệu...") ||
      bodyText.includes("Loading chats...");
    const missingRequired = Boolean(waitForText && !bodyText.includes(waitForText));
    if (!stillLoading && !missingRequired) {
      break;
    }
    await Bun.sleep(250);
  }
  await Bun.sleep(500);
  bodyText = await evaluate<string>(cdp, sessionId, "document.body ? document.body.innerText : ''");

  for (const marker of ERROR_MARKERS) {
    if (bodyText.includes(marker)) {
      throw new Error(`Captured error shell containing ${JSON.stringify(marker)} at ${url}`);
    }
  }
  if (waitForText && !bodyText.includes(waitForText)) {
    throw new Error(`Timed out waiting for ${JSON.stringify(waitForText)} at ${url}`);
  }
  for (const bad of forbidText) {
    if (bodyText.includes(bad)) {
      throw new Error(`Captured forbidden text ${JSON.stringify(bad)} at ${url}`);
    }
  }

  if (chartOnly) {
    const hasWebgl2 = await evaluate<boolean>(
      cdp,
      sessionId,
      'Boolean(document.createElement("canvas").getContext("webgl2"))',
    );
    if (!hasWebgl2) {
      throw new Error(`WebGL2 context unavailable in headless Chromium for ${filename}`);
    }
  }

  await setTheme(cdp, sessionId, theme);
  const { data } = await cdp.send<{ data: string }>("Page.captureScreenshot", { format: "png" }, sessionId);
  const out = path.join(RAW_DIR, filename);
  writeFileSync(out, Buffer.from(data, "base64"));
  await assertNonBlankPng(out, { chartOnly });
  console.log(`[capture-docs]    saved ${filename} (${Math.round(statSync(out).size / 1024)} KB)`);
  return out;
}

async function main(): Promise<void> {
  const onlyTargets = new Set(process.argv.slice(2));
  const want = (name: string) => onlyTargets.size === 0 || onlyTargets.has(name);

  if (!existsSync(CHROMIUM_BIN)) {
    throw new Error(`Chromium binary not found at ${CHROMIUM_BIN}`);
  }
  await assertServerReachable(BASE_URL);
  mkdirSync(RAW_DIR, { recursive: true });

  const userDataDir = path.join(os.tmpdir(), `charterm-docs-cdp-${process.pid}`);
  const proc = Bun.spawn(
    [
      CHROMIUM_BIN,
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
      "--no-sandbox",
      ...(IS_LOOPBACK ? ["--no-proxy-server"] : []),
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" },
  );

  let cdp: CdpClient | null = null;
  try {
    const wsUrl = await waitForWsEndpoint(proc);
    cdp = await CdpClient.connect(wsUrl);

    const fightingAccountId = await resolveFightingProprAccountId(BASE_URL);
    if (!fightingAccountId) {
      throw new Error(`Could not resolve Propr "Fighting" account from ${BASE_URL}/api/propr/account`);
    }
    console.log(`[capture-docs] Using Propr Fighting account: ${fightingAccountId}`);

    const dark = await createPageTarget(cdp, "dark", { proprAccountId: fightingAccountId });

    if (want("terminal-dark") || want("terminal-command-palette")) {
      await capturePage(cdp, dark.sessionId, "/?symbol=XAUUSD&tf=m15", "terminal-dark.png", {
        theme: "dark",
        settleMs: 3200,
        chartOnly: true,
      });
    }

    if (want("terminal-command-palette")) {
      console.log("[capture-docs] -> terminal-command-palette.png (Ctrl+K overlay)");
      await cdp.send(
        "Input.dispatchKeyEvent",
        { type: "keyDown", modifiers: 2, key: "k", code: "KeyK", windowsVirtualKeyCode: 75 },
        dark.sessionId,
      );
      await cdp.send(
        "Input.dispatchKeyEvent",
        { type: "keyUp", modifiers: 2, key: "k", code: "KeyK", windowsVirtualKeyCode: 75 },
        dark.sessionId,
      );
      await Bun.sleep(500);
      const { data } = await cdp.send<{ data: string }>(
        "Page.captureScreenshot",
        { format: "png" },
        dark.sessionId,
      );
      const cmdOut = path.join(RAW_DIR, "terminal-command-palette.png");
      writeFileSync(cmdOut, Buffer.from(data, "base64"));
      await assertNonBlankPng(cmdOut);
      console.log(`[capture-docs]    saved terminal-command-palette.png (${Math.round(statSync(cmdOut).size / 1024)} KB)`);
      await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, dark.sessionId);
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, dark.sessionId);
      await Bun.sleep(300);
    }

    if (want("terminal-light")) {
      const light = await createPageTarget(cdp, "light", { proprAccountId: fightingAccountId });
      await capturePage(cdp, light.sessionId, "/?symbol=XAUUSD&tf=m15", "terminal-light.png", {
        theme: "light",
        settleMs: 3000,
        chartOnly: true,
      });
      await cdp.send("Target.disposeBrowserContext", { browserContextId: light.contextId });
    }

    if (want("macro")) await capturePage(cdp, dark.sessionId, "/macro", "macro.png", { settleMs: 2200 });
    if (want("portfolio")) {
      await capturePage(cdp, dark.sessionId, "/portfolio", "portfolio.png", {
        settleMs: 3200,
        waitForText: "Fighting",
        forbidText: ["No live MT5 detected", "MT5 · DEMO"],
      });
    }
    if (want("shadow-audit")) {
      await capturePage(cdp, dark.sessionId, "/portfolio?tab=shadow", "shadow-audit.png", {
        settleMs: 3600,
        waitForText: "Live Propr",
        forbidText: ["Live MT5", "#881004"],
      });
    }
    if (want("copilot")) await capturePage(cdp, dark.sessionId, "/chat", "copilot.png", { settleMs: 2600 });
    if (want("gate-finance")) await capturePage(cdp, dark.sessionId, "/portfolio?tab=gate", "gate-finance.png", { settleMs: 2200 });

    const wantAnyMobile =
      want("mobile-terminal") ||
      want("mobile-macro") ||
      want("mobile-portfolio") ||
      want("mobile-shadow-audit");
    if (wantAnyMobile) {
      const mobile = await createPageTarget(cdp, "dark", {
        mobile: true,
        proprAccountId: fightingAccountId,
      });
      if (want("mobile-terminal")) {
        await capturePage(cdp, mobile.sessionId, "/?symbol=XAUUSD&tf=m15", "mobile-terminal.png", {
          theme: "dark",
          settleMs: 3600,
          chartOnly: true,
        });
      }
      if (want("mobile-macro")) {
        await capturePage(cdp, mobile.sessionId, "/macro", "mobile-macro.png", { settleMs: 2400 });
      }
      if (want("mobile-portfolio")) {
        await capturePage(cdp, mobile.sessionId, "/portfolio", "mobile-portfolio.png", {
          settleMs: 3400,
          waitForText: "Fighting",
          forbidText: ["No live MT5 detected", "MT5 · DEMO"],
        });
      }
      if (want("mobile-shadow-audit")) {
        await capturePage(cdp, mobile.sessionId, "/portfolio?tab=shadow", "mobile-shadow-audit.png", {
          settleMs: 3800,
          waitForText: "Live Propr",
          forbidText: ["Live MT5", "#881004"],
        });
      }
      await cdp.send("Target.disposeBrowserContext", { browserContextId: mobile.contextId });
    }

    console.log(`[capture-docs] Done! Captured live views into ${RAW_DIR}`);
  } finally {
    cdp?.close();
    proc.kill();
    const { rmSync } = await import("node:fs");
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("[capture-docs] FAILED:", err);
    process.exit(1);
  });
}
