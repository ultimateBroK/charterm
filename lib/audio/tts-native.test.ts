import { afterAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  getNeuralTtsStatus,
  resolveTtsWorkerCommands,
  shutdownNeuralTtsWorker,
  synthesizeNeuralSpeech,
  warmNeuralTts,
} from "./tts-server";

const ROOT = process.cwd();
const TTS_BIN_NAME = process.platform === "win32" ? "charterm_tts.exe" : "charterm_tts";
const RUST_BIN = join(ROOT, "target", "release", TTS_BIN_NAME);
const KOKORO_MODEL = join(ROOT, ".cache", "tts", "kokoro", "kokoro-v1.0.onnx");
const PIPER_MODEL = join(ROOT, ".cache", "tts", "piper", "vi_VN-vais1000-medium.onnx");

afterAll(() => {
  shutdownNeuralTtsWorker();
});

describe("Native Rust TTS worker (charterm_tts)", () => {
  it("resolves target/release/charterm_tts when present and returns empty when missing", () => {
    const defaultCmds = resolveTtsWorkerCommands({}, ROOT);
    if (existsSync(RUST_BIN)) {
      expect(defaultCmds[0]?.engine).toBe("rust");
      expect(defaultCmds[0]?.cmd).toBe(RUST_BIN);
    }

    const missingCmds = resolveTtsWorkerCommands({}, "/nonexistent/charterm-tts-missing");
    expect(missingCmds).toEqual([]);
  });

  it("resolves charterm_tts.exe when platform is win32", () => {
    const tmp = join(tmpdir(), `charterm-tts-win32-${process.pid}`);
    const relBin = join(tmp, "target", "release", "charterm_tts.exe");
    mkdirSync(join(tmp, "target", "release"), { recursive: true });
    writeFileSync(relBin, "");
    try {
      const cmds = resolveTtsWorkerCommands({}, tmp, "win32");
      expect(cmds).toEqual([{ cmd: relBin, args: [], engine: "rust" }]);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("responds to NDJSON ping and warm-free status check", async () => {
    if (!existsSync(RUST_BIN)) {
      return;
    }
    const res = spawnSync(RUST_BIN, [], {
      cwd: ROOT,
      input: `${JSON.stringify({ id: "ping-1", op: "ping" })}\n`,
      encoding: "utf8",
      timeout: 5_000,
    });
    expect(res.status).toBe(0);
    const parsed = JSON.parse(res.stdout.trim()) as {
      id: string;
      ok: boolean;
      warmed?: { en: boolean; vi: boolean };
    };
    expect(parsed.id).toBe("ping-1");
    expect(parsed.ok).toBe(true);
    expect(parsed.warmed).toEqual({ en: false, vi: false });
  });

  it("synthesizes EN (Kokoro) and VI (Piper) via native Rust worker with WAV parity and measures latency", async () => {
    const status = await getNeuralTtsStatus();
    if (!existsSync(RUST_BIN) || !status.kokoroModelPresent || !status.piperViModelPresent) {
      expect(existsSync(KOKORO_MODEL) && existsSync(PIPER_MODEL)).toBe(false);
      return;
    }

    shutdownNeuralTtsWorker();
    const t0 = performance.now();
    await warmNeuralTts("en");
    const enWarmMs = performance.now() - t0;

    const t1 = performance.now();
    const enAudio = await synthesizeNeuralSpeech({
      text: "Gold breaks above key resistance.",
      lang: "en",
      voice: "af_heart",
      speed: 1.0,
    });
    const enSpeakMs = performance.now() - t1;

    expect(enAudio.engineUsed).toBe("kokoro");
    expect(enAudio.mime).toBe("audio/wav");
    expect(enAudio.cached).toBe(false);
    expect(enAudio.buffer.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(enAudio.buffer.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(enAudio.buffer.length).toBeGreaterThan(8_000);

    const t2 = performance.now();
    await warmNeuralTts("vi");
    const viWarmMs = performance.now() - t2;

    const t3 = performance.now();
    const viAudio = await synthesizeNeuralSpeech({
      text: "Vàng vượt kháng cự quan trọng.",
      lang: "vi",
      speed: 1.0,
    });
    const viSpeakMs = performance.now() - t3;

    expect(viAudio.engineUsed).toBe("piper");
    expect(viAudio.mime).toBe("audio/wav");
    expect(viAudio.cached).toBe(false);
    expect(viAudio.buffer.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(viAudio.buffer.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(viAudio.buffer.length).toBeGreaterThan(8_000);

    console.info(
      `[charterm_tts] enWarm=${enWarmMs.toFixed(1)}ms enSpeak=${enSpeakMs.toFixed(1)}ms viWarm=${viWarmMs.toFixed(1)}ms viSpeak=${viSpeakMs.toFixed(1)}ms`,
    );
  }, 30_000);
});
