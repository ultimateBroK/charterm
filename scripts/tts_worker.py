#!/usr/bin/env python3
"""Persistent NDJSON Local Neural TTS worker for Charterm.

100% offline local neural engines:
- English: Kokoro-82M FP32 ONNX (`kokoro-v1.0.onnx`, ~750ms warm on CPU)
- Vietnamese: Piper VITS ONNX (`vi_VN-vais1000-medium.onnx`, ~130ms warm on CPU)

Protocol (one JSON object per line on stdin -> one JSON object per line on stdout):
  Warmup:   {"id":"1","op":"warm","lang":"en"|"vi"}
  Speak:    {"id":"2","op":"speak","text":"...","lang":"en"|"vi","voice":"af_heart","speed":1.05}
  Ping:     {"id":"3","op":"ping"}
"""

from __future__ import annotations

import base64
import io
import json
import os
import sys
import urllib.request
import wave
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort

ROOT_DIR = Path(__file__).resolve().parent.parent
KOKORO_DIR = ROOT_DIR / ".cache" / "tts" / "kokoro"
KOKORO_FP32_PATH = KOKORO_DIR / "kokoro-v1.0.onnx"
KOKORO_INT8_PATH = KOKORO_DIR / "kokoro-v1.0.int8.onnx"
KOKORO_VOICES_PATH = KOKORO_DIR / "voices-v1.0.bin"

PIPER_DIR = ROOT_DIR / ".cache" / "tts" / "piper"
PIPER_VI_MODEL = PIPER_DIR / "vi_VN-vais1000-medium.onnx"
PIPER_VI_CONFIG = PIPER_DIR / "vi_VN-vais1000-medium.onnx.json"

KOKORO_MODEL_URL = (
    "https://github.com/thewh1teagle/kokoro-onnx/releases/download/"
    "model-files-v1.1/kokoro-v1.0.onnx"
)
KOKORO_VOICES_URL = (
    "https://github.com/thewh1teagle/kokoro-onnx/releases/download/"
    "model-files-v1.1/voices-v1.0.bin"
)
PIPER_VI_MODEL_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
    "vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx"
)
PIPER_VI_CONFIG_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
    "vi/vi_VN/vais1000/medium/vi_VN-vais1000-medium.onnx.json"
)

KOKORO_VOICES = {
    "af_heart",
    "af_bella",
    "af_nova",
    "af_sarah",
    "am_michael",
    "am_adam",
    "bf_emma",
    "bm_george",
}

_kokoro_instance: Any = None
_piper_vi_instance: Any = None


def _download_if_missing(url: str, target: Path, min_bytes: int = 1024) -> None:
    if target.exists() and target.stat().st_size >= min_bytes:
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = target.with_suffix(target.suffix + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "ChartermTTS/1.0"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(tmp_path, "wb") as out:
        while True:
            chunk = resp.read(256 * 1024)
            if not chunk:
                break
            out.write(chunk)
    tmp_path.replace(target)


def _get_kokoro() -> Any:
    global _kokoro_instance
    if _kokoro_instance is not None:
        return _kokoro_instance
    model_path = KOKORO_FP32_PATH
    if not model_path.exists():
        if KOKORO_INT8_PATH.exists():
            model_path = KOKORO_INT8_PATH
        else:
            _download_if_missing(KOKORO_MODEL_URL, KOKORO_FP32_PATH, min_bytes=50 * 1024 * 1024)
    _download_if_missing(KOKORO_VOICES_URL, KOKORO_VOICES_PATH, min_bytes=5 * 1024 * 1024)

    from kokoro_onnx import Kokoro  # type: ignore

    opts = ort.SessionOptions()
    cpu_count = os.cpu_count() or 8
    opts.intra_op_num_threads = min(8, max(4, cpu_count // 2))
    opts.inter_op_num_threads = 1
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    sess = ort.InferenceSession(
        str(model_path), sess_options=opts, providers=["CPUExecutionProvider"]
    )
    _kokoro_instance = Kokoro.from_session(sess, str(KOKORO_VOICES_PATH))
    return _kokoro_instance


def _get_piper_vi() -> Any:
    global _piper_vi_instance
    if _piper_vi_instance is not None:
        return _piper_vi_instance
    _download_if_missing(PIPER_VI_MODEL_URL, PIPER_VI_MODEL, min_bytes=10 * 1024 * 1024)
    _download_if_missing(PIPER_VI_CONFIG_URL, PIPER_VI_CONFIG, min_bytes=512)

    from piper import PiperVoice  # type: ignore

    _piper_vi_instance = PiperVoice.load(str(PIPER_VI_MODEL))
    return _piper_vi_instance


def _master_speech_pcm(samples: np.ndarray, sample_rate: int) -> np.ndarray:
    """Apply studio voice mastering (trim silence, presence EQ, RMS norm, soft limiter)."""
    arr = np.asarray(samples, dtype=np.float64)
    if arr.size == 0:
        return arr.astype(np.float32)

    x = arr - np.mean(arr)

    active_idx = np.flatnonzero(np.abs(x) > 0.008)
    if active_idx.size > 0:
        start = max(0, int(active_idx[0]) - int(0.025 * sample_rate))
        end = min(x.size, int(active_idx[-1]) + 1 + int(0.065 * sample_rate))
        x = x[start:end]
    if x.size == 0:
        return arr.astype(np.float32)

    orig_len = x.size
    pad_n = orig_len + min(2048, orig_len)
    n_fft = 1 << (pad_n - 1).bit_length()
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / float(max(1, sample_rate)))
    f_safe = np.maximum(freqs, 1.0)
    f_safe20 = np.maximum(freqs, 20.0)

    h_hp = 1.0 / np.sqrt(1.0 + (80.0 / f_safe) ** 4)
    h_hp[0] = 0.0
    presence_db = 2.5 * np.exp(-0.5 * (np.log2(f_safe20 / 3200.0) / 0.75) ** 2)
    h_pres = 10.0 ** (presence_db / 20.0)
    air_db = 1.5 / (1.0 + (6500.0 / f_safe20) ** 4)
    h_air = 10.0 ** (air_db / 20.0)

    eq = h_hp * h_pres * h_air
    y = np.fft.irfft(np.fft.rfft(x, n=n_fft) * eq, n=n_fft)[:orig_len]

    voiced = y[np.abs(y) > 0.015]
    rms = float(np.sqrt(np.mean(voiced**2))) if voiced.size > 0 else float(np.sqrt(np.mean(y**2)))
    if rms > 1e-6:
        gain = min(6.0, max(0.5, 0.22 / rms))
        y = y * gain

    abs_y = np.abs(y)
    over = abs_y > 0.72
    if np.any(over):
        y[over] = np.sign(y[over]) * (0.72 + 0.20 * np.tanh((abs_y[over] - 0.72) / 0.20))

    fade_in = min(y.size, int(0.004 * sample_rate))
    if fade_in > 1:
        y[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    fade_out = min(y.size, int(0.020 * sample_rate))
    if fade_out > 1:
        y[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

    return y.astype(np.float32)


def _pcm_float32_to_wav_bytes(samples: np.ndarray, sample_rate: int) -> bytes:
    clipped = np.clip(samples, -1.0, 1.0)
    pcm16 = (clipped * 32767.0).astype(np.int16)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(pcm16.tobytes())
    return buf.getvalue()


def _synth_kokoro(text: str, voice: str, speed: float) -> tuple[bytes, int]:
    kokoro = _get_kokoro()
    resolved_voice = voice if voice in KOKORO_VOICES else "af_heart"
    kokoro_lang = "en-gb" if resolved_voice.startswith("b") else "en-us"
    samples, sample_rate = kokoro.create(
        text,
        voice=resolved_voice,
        speed=max(0.85, min(1.3, speed)),
        lang=kokoro_lang,
    )
    sr = int(sample_rate)
    mastered = _master_speech_pcm(np.asarray(samples, dtype=np.float32), sr)
    wav_bytes = _pcm_float32_to_wav_bytes(mastered, sr)
    duration_ms = int(round((len(mastered) / float(sr)) * 1000))
    return wav_bytes, duration_ms


def _synth_piper_vi(text: str, speed: float) -> tuple[bytes, int]:
    from piper import SynthesisConfig  # type: ignore

    voice = _get_piper_vi()
    clamped_speed = max(0.85, min(1.3, speed))
    syn_cfg = SynthesisConfig(length_scale=1.0 / clamped_speed, normalize_audio=True)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=syn_cfg)
    raw_wav = buf.getvalue()
    with wave.open(io.BytesIO(raw_wav), "rb") as rf:
        sr = int(rf.getframerate() or 22050)
        frames = rf.readframes(rf.getnframes())
    samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    mastered = _master_speech_pcm(samples, sr)
    wav_bytes = _pcm_float32_to_wav_bytes(mastered, sr)
    duration_ms = int(round((len(mastered) / float(sr)) * 1000))
    return wav_bytes, duration_ms


def handle_request(req: dict[str, Any]) -> dict[str, Any]:
    req_id = str(req.get("id", ""))
    op = req.get("op", "speak")

    if op == "ping":
        return {
            "id": req_id,
            "ok": True,
            "kokoroModelPresent": (KOKORO_FP32_PATH.exists() or KOKORO_INT8_PATH.exists())
            and KOKORO_VOICES_PATH.exists(),
            "piperViModelPresent": PIPER_VI_MODEL.exists() and PIPER_VI_CONFIG.exists(),
            "kokoroLoaded": _kokoro_instance is not None,
            "piperViLoaded": _piper_vi_instance is not None,
        }

    lang = "vi" if str(req.get("lang") or "en").lower() == "vi" else "en"

    if op == "warm":
        try:
            if lang == "vi":
                _get_piper_vi()
            else:
                _get_kokoro()
            return {"id": req_id, "ok": True, "warmed": lang}
        except Exception as err:
            return {"id": req_id, "ok": False, "error": str(err)}

    text = str(req.get("text") or "").strip()
    if not text:
        return {"id": req_id, "ok": False, "error": "Empty text"}

    voice = str(req.get("voice") or "")
    try:
        speed = float(req.get("speed") or 1.05)
    except (TypeError, ValueError):
        speed = 1.05

    try:
        if lang == "vi":
            wav_bytes, duration_ms = _synth_piper_vi(text, speed)
            engine_used = "piper"
        else:
            wav_bytes, duration_ms = _synth_kokoro(text, voice, speed)
            engine_used = "kokoro"
        return {
            "id": req_id,
            "ok": True,
            "mime": "audio/wav",
            "engineUsed": engine_used,
            "durationMs": duration_ms,
            "audioBase64": base64.b64encode(wav_bytes).decode("ascii"),
        }
    except Exception as err:
        return {"id": req_id, "ok": False, "error": str(err)}


def main() -> None:
    os.environ.setdefault("ONNXRUNTIME_LOG_SEVERITY_LEVEL", "3")
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except json.JSONDecodeError as err:
            resp = {"id": "", "ok": False, "error": f"Invalid JSON: {err}"}
        else:
            resp = handle_request(req)
        sys.stdout.write(json.dumps(resp) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
