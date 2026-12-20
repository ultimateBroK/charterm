import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface, type Interface } from "node:readline";

export type NeuralTtsEngine = "kokoro";
export type ResolvedNeuralBackend = "kokoro" | "piper";

export interface NeuralTtsRequest {
  text: string;
  engine?: NeuralTtsEngine;
  lang: "en" | "vi";
  voice?: string;
  speed?: number;
}

export interface NeuralTtsResult {
  buffer: Buffer;
  mime: string;
  engineUsed: ResolvedNeuralBackend;
  cached: boolean;
}

interface WorkerResponse {
  id: string;
  ok: boolean;
  mime?: string;
  audioBase64?: string;
  engineUsed?: ResolvedNeuralBackend;
  warmed?: string | { en: boolean; vi: boolean };
  error?: string;
}

interface PendingJob {
  resolve: (resp: WorkerResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface TtsServerState {
  proc: ChildProcessWithoutNullStreams | null;
  rl: Interface | null;
  workerEngine: "rust" | "python" | null;
  rustDisabled: boolean;
  seq: number;
  pending: Map<string, PendingJob>;
  cache: Map<string, { buffer: Buffer; mime: string; engineUsed: ResolvedNeuralBackend }>;
  idleTimer: ReturnType<typeof setTimeout> | null;
  exitHookRegistered: boolean;
}

const MAX_CACHE_ENTRIES = 128;
const WORKER_TIMEOUT_MS = 30_000;
const IDLE_SHUTDOWN_MS = 15 * 60 * 1000; // Auto-sleep after 15 min idle to reclaim RAM

declare global {
  var __charterm_tts_server: TtsServerState | undefined;
}

function getState(): TtsServerState {
  if (!globalThis.__charterm_tts_server) {
    globalThis.__charterm_tts_server = {
      proc: null,
      rl: null,
      workerEngine: null,
      rustDisabled: false,
      seq: 0,
      pending: new Map(),
      cache: new Map(),
      idleTimer: null,
      exitHookRegistered: false,
    };
  }
  return globalThis.__charterm_tts_server;
}

export interface TtsWorkerCommand {
  cmd: string;
  args: string[];
  engine: "rust";
}

export function resolveTtsWorkerCommands(
  _env: Record<string, string | undefined> = process.env,
  root: string = process.cwd(),
  platform: NodeJS.Platform = process.platform,
): TtsWorkerCommand[] {
  const out: TtsWorkerCommand[] = [];
  const binName = platform === "win32" ? "charterm_tts.exe" : "charterm_tts";
  const rustBin = join(root, "target", "release", binName);
  if (existsSync(rustBin)) {
    out.push({ cmd: rustBin, args: [], engine: "rust" });
  } else {
    const debugBin = join(root, "target", "debug", binName);
    if (existsSync(debugBin)) {
      out.push({ cmd: debugBin, args: [], engine: "rust" });
    }
  }
  return out;
}

function failAllPending(state: TtsServerState, reason: string): void {
  for (const [id, job] of state.pending.entries()) {
    clearTimeout(job.timer);
    job.reject(new Error(reason));
    state.pending.delete(id);
  }
}

export function shutdownNeuralTtsWorker(): void {
  const state = getState();
  if (state.idleTimer) {
    clearTimeout(state.idleTimer);
    state.idleTimer = null;
  }
  const proc = state.proc;
  state.proc = null;
  state.workerEngine = null;
  if (state.rl) {
    state.rl.close();
    state.rl = null;
  }
  if (proc && !proc.killed && proc.exitCode === null) {
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
}

function resetIdleTimer(state: TtsServerState): void {
  if (state.idleTimer) {
    clearTimeout(state.idleTimer);
  }
  state.idleTimer = setTimeout(() => {
    if (state.pending.size === 0) {
      shutdownNeuralTtsWorker();
    } else {
      resetIdleTimer(state);
    }
  }, IDLE_SHUTDOWN_MS);
  if (typeof state.idleTimer.unref === "function") {
    state.idleTimer.unref();
  }
}

function ensureWorker(state: TtsServerState): ChildProcessWithoutNullStreams {
  if (state.proc && !state.proc.killed && state.proc.exitCode === null) {
    resetIdleTimer(state);
    return state.proc;
  }

  if (!state.exitHookRegistered) {
    state.exitHookRegistered = true;
    process.once("exit", () => shutdownNeuralTtsWorker());
    if (process.platform !== "win32") {
      process.once("SIGTERM", () => shutdownNeuralTtsWorker());
    }
  }

  const cmds = resolveTtsWorkerCommands();
  const primary = state.rustDisabled ? undefined : cmds[0];
  if (!primary) {
    throw new Error("No TTS worker binary (target/release/charterm_tts) available");
  }
  state.workerEngine = primary.engine;
  const proc = spawn(primary.cmd, primary.args, {
    cwd: process.cwd(),
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      PYTHONUNBUFFERED: "1",
      ONNXRUNTIME_LOG_SEVERITY_LEVEL: "3",
    },
  });

  const rl = createInterface({ input: proc.stdout });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const resp = JSON.parse(trimmed) as WorkerResponse;
      const job = state.pending.get(resp.id);
      if (job) {
        clearTimeout(job.timer);
        state.pending.delete(resp.id);
        job.resolve(resp);
      }
    } catch {
      // ignore non-JSON stdout noise
    }
  });

  proc.stderr.on("data", (chunk: Buffer) => {
    const msg = chunk.toString("utf8").trim();
    if (msg && !msg.includes("UserWarning")) {
      console.warn("[TTS Worker]", msg.slice(0, 240));
    }
  });

  proc.on("exit", (code) => {
    rl.close();
    if (state.proc === proc) {
      state.proc = null;
      state.rl = null;
      state.workerEngine = null;
    }
    failAllPending(state, `TTS worker exited (code ${code ?? "null"})`);
  });

  proc.on("error", (err) => {
    rl.close();
    if (state.proc === proc) {
      state.proc = null;
      state.rl = null;
      state.workerEngine = null;
    }
    failAllPending(state, `TTS worker spawn error: ${err.message}`);
  });

  state.proc = proc;
  state.rl = rl;
  resetIdleTimer(state);
  return proc;
}

async function sendWorkerRequest(
  payload: Record<string, unknown>,
  timeoutMs = WORKER_TIMEOUT_MS,
): Promise<WorkerResponse> {
  return sendWorkerRequestOnce(payload, timeoutMs);
}

function sendWorkerRequestOnce(
  payload: Record<string, unknown>,
  timeoutMs: number,
): Promise<WorkerResponse> {
  const state = getState();
  const proc = ensureWorker(state);
  state.seq += 1;
  const id = String(state.seq);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      state.pending.delete(id);
      reject(new Error("TTS synthesis timed out"));
    }, timeoutMs);

    state.pending.set(id, { resolve, reject, timer });
    try {
      proc.stdin.write(`${JSON.stringify({ ...payload, id })}\n`);
    } catch (err) {
      clearTimeout(timer);
      state.pending.delete(id);
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

function getCacheKey(req: NeuralTtsRequest): string {
  const speed = Number((req.speed ?? 1.05).toFixed(2));
  return `${req.lang}|${req.voice || ""}|${speed}|${req.text}`;
}

/** Preloads Kokoro (EN) or Piper (VI) ONNX weights into the persistent worker RAM. */
export async function warmNeuralTts(lang: "en" | "vi"): Promise<{ ok: boolean; warmed: "en" | "vi" }> {
  const targetLang: "en" | "vi" = lang === "vi" ? "vi" : "en";
  const resp = await sendWorkerRequest({ op: "warm", lang: targetLang }, 45_000);
  if (!resp.ok) {
    throw new Error(resp.error || "TTS warmup failed");
  }
  return { ok: true, warmed: targetLang };
}

export async function synthesizeNeuralSpeech(
  req: NeuralTtsRequest,
): Promise<NeuralTtsResult> {
  const cleanText = req.text.trim().slice(0, 240);
  if (!cleanText) {
    throw new Error("Text is required for TTS synthesis");
  }

  const normalized: NeuralTtsRequest = {
    text: cleanText,
    engine: "kokoro",
    lang: req.lang === "vi" ? "vi" : "en",
    voice: req.voice?.trim() || undefined,
    speed:
      typeof req.speed === "number" && Number.isFinite(req.speed)
        ? Math.max(0.85, Math.min(1.3, Number(req.speed.toFixed(2))))
        : 1.05,
  };

  const state = getState();
  const key = getCacheKey(normalized);
  const cached = state.cache.get(key);
  if (cached) {
    state.cache.delete(key);
    state.cache.set(key, cached);
    if (state.proc) resetIdleTimer(state);
    return { ...cached, cached: true };
  }

  const resp = await sendWorkerRequest({
    op: "speak",
    text: normalized.text,
    lang: normalized.lang,
    voice: normalized.voice || "",
    speed: normalized.speed,
  });

  if (!resp.ok || !resp.audioBase64) {
    throw new Error(resp.error || "Neural TTS synthesis failed");
  }

  const buffer = Buffer.from(resp.audioBase64, "base64");
  const entry = {
    buffer,
    mime: resp.mime || "audio/wav",
    engineUsed: resp.engineUsed || (normalized.lang === "vi" ? "piper" : "kokoro"),
  };

  state.cache.set(key, entry);
  if (state.cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = state.cache.keys().next().value;
    if (oldestKey !== undefined) state.cache.delete(oldestKey);
  }

  return { ...entry, cached: false };
}

export async function getNeuralTtsStatus(): Promise<{
  ok: boolean;
  kokoroModelPresent: boolean;
  piperViModelPresent: boolean;
  workerWarm: boolean;
}> {
  const kokoroDir = join(process.cwd(), ".cache", "tts", "kokoro");
  const piperDir = join(process.cwd(), ".cache", "tts", "piper");
  const kokoroModelPresent =
    (existsSync(join(kokoroDir, "kokoro-v1.0.onnx")) ||
      existsSync(join(kokoroDir, "kokoro-v1.0.int8.onnx"))) &&
    existsSync(join(kokoroDir, "voices-v1.0.bin"));
  const piperViModelPresent =
    existsSync(join(piperDir, "vi_VN-vais1000-medium.onnx")) &&
    existsSync(join(piperDir, "vi_VN-vais1000-medium.onnx.json"));
  const state = getState();
  return {
    ok: true,
    kokoroModelPresent,
    piperViModelPresent,
    workerWarm: Boolean(state.proc && !state.proc.killed && state.proc.exitCode === null),
  };
}
