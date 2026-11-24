import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface, type Interface } from "node:readline";

export type NeuralTtsEngine = "kokoro" | "edge";

export interface NeuralTtsRequest {
  text: string;
  engine: NeuralTtsEngine;
  lang: "en" | "vi";
  voice?: string;
  speed?: number;
}

export interface NeuralTtsResult {
  buffer: Buffer;
  mime: string;
  engineUsed: NeuralTtsEngine;
  cached: boolean;
}

interface WorkerResponse {
  id: string;
  ok: boolean;
  mime?: string;
  audioBase64?: string;
  engineUsed?: NeuralTtsEngine;
  error?: string;
  kokoroModelPresent?: boolean;
  kokoroLoaded?: boolean;
}

interface PendingJob {
  resolve: (resp: WorkerResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface TtsServerState {
  proc: ChildProcessWithoutNullStreams | null;
  rl: Interface | null;
  seq: number;
  pending: Map<string, PendingJob>;
  cache: Map<string, { buffer: Buffer; mime: string; engineUsed: NeuralTtsEngine }>;
}

const MAX_CACHE_ENTRIES = 128;
const WORKER_TIMEOUT_MS = 30_000;

declare global {
  var __charterm_tts_server: TtsServerState | undefined;
}

function getState(): TtsServerState {
  if (!globalThis.__charterm_tts_server) {
    globalThis.__charterm_tts_server = {
      proc: null,
      rl: null,
      seq: 0,
      pending: new Map(),
      cache: new Map(),
    };
  }
  return globalThis.__charterm_tts_server;
}

function resolvePythonBin(): { cmd: string; args: string[] } {
  const root = process.cwd();
  const scriptPath = join(root, "scripts", "tts_worker.py");
  const pixiPython = join(root, ".pixi", "envs", "default", "bin", "python");
  if (existsSync(pixiPython)) {
    return { cmd: pixiPython, args: [scriptPath] };
  }
  return { cmd: "pixi", args: ["run", "python", scriptPath] };
}

function failAllPending(state: TtsServerState, reason: string): void {
  for (const [id, job] of state.pending.entries()) {
    clearTimeout(job.timer);
    job.reject(new Error(reason));
    state.pending.delete(id);
  }
}

function ensureWorker(state: TtsServerState): ChildProcessWithoutNullStreams {
  if (state.proc && !state.proc.killed && state.proc.exitCode === null) {
    return state.proc;
  }

  const { cmd, args } = resolvePythonBin();
  const proc = spawn(cmd, args, {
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
    }
    failAllPending(state, `TTS worker exited (code ${code ?? "null"})`);
  });

  proc.on("error", (err) => {
    rl.close();
    if (state.proc === proc) {
      state.proc = null;
      state.rl = null;
    }
    failAllPending(state, `TTS worker spawn error: ${err.message}`);
  });

  state.proc = proc;
  state.rl = rl;
  return proc;
}

function sendWorkerRequest(
  payload: Record<string, unknown>,
  timeoutMs = WORKER_TIMEOUT_MS,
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
  return `${req.engine}|${req.lang}|${req.voice || ""}|${speed}|${req.text}`;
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
    engine: req.engine === "edge" ? "edge" : "kokoro",
    lang: req.lang === "vi" ? "vi" : "en",
    voice: req.voice?.trim() || undefined,
    speed: typeof req.speed === "number" && Number.isFinite(req.speed) ? req.speed : 1.05,
  };

  const state = getState();
  const key = getCacheKey(normalized);
  const cached = state.cache.get(key);
  if (cached) {
    // Refresh LRU order
    state.cache.delete(key);
    state.cache.set(key, cached);
    return { ...cached, cached: true };
  }

  const resp = await sendWorkerRequest({
    op: "speak",
    text: normalized.text,
    engine: normalized.engine,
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
    engineUsed: resp.engineUsed || normalized.engine,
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
  kokoroLoaded: boolean;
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
    kokoroLoaded: Boolean(state.proc && !state.proc.killed && state.proc.exitCode === null),
  };
}
