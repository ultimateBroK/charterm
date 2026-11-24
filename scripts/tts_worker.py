#!/usr/bin/env python3
"""Persistent NDJSON Neural TTS worker for Charterm.

Supports:
- Kokoro-82M FP32 ONNX local offline neural TTS for English (~750ms warm on CPU)
- Piper VITS ONNX local offline neural TTS for Vietnamese (~130ms warm on CPU)
- Microsoft Edge Neural TTS (`edge-tts`) with automatic fallback to local Kokoro/Piper

Protocol (one JSON object per line on stdin -> one JSON object per line on stdout):
  Request:  {"id":"1","op":"speak","text":"...","engine":"kokoro"|"edge","lang":"en"|"vi","voice":"af_heart","speed":1.08}
  Response: {"id":"1","ok":true,"mime":"audio/wav","audioBase64":"...","engineUsed":"kokoro","durationMs":1420}
"""

from __future__ import annotations

import asyncio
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

EDGE_VOICES_EN = {
    "en-US-AndrewNeural",
    "en-US-AvaNeural",
    "en-US-JennyNeural",
    "en-GB-RyanNeural",
}

EDGE_VOICES_VI = {
    "vi-VN-HoaiMyNeural",
    "vi-VN-NamMinhNeural",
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


def _synth_kokoro(text: str, voice: str, speed: float) -> tuple[bytes, str, int]:
    kokoro = _get_kokoro()
    resolved_voice = voice if voice in KOKORO_VOICES else "af_heart"
    kokoro_lang = "en-gb" if resolved_voice.startswith("b") else "en-us"
    samples, sample_rate = kokoro.create(
        text,
        voice=resolved_voice,
        speed=max(0.8, min(1.35, speed)),
        lang=kokoro_lang,
    )
    wav_bytes = _pcm_float32_to_wav_bytes(samples, int(sample_rate))
    duration_ms = int(round((len(samples) / float(sample_rate)) * 1000))
    return wav_bytes, "audio/wav", duration_ms


def _synth_piper_vi(text: str) -> tuple[bytes, str, int]:
    voice = _get_piper_vi()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf)
    wav_bytes = buf.getvalue()
    with wave.open(io.BytesIO(wav_bytes), "rb") as rf:
        duration_ms = int(round((rf.getnframes() / float(rf.getframerate() or 22050)) * 1000))
    return wav_bytes, "audio/wav", duration_ms


async def _synth_edge_async(text: str, voice: str, speed: float) -> tuple[bytes, str]:
    import edge_tts  # type: ignore

    pct = int(round((max(0.8, min(1.35, speed)) - 1.0) * 100))
    rate = f"+{pct}%" if pct >= 0 else f"{pct}%"
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    chunks = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio" and chunk.get("data"):
            chunks.extend(chunk["data"])
    if not chunks:
        raise RuntimeError("edge-tts returned empty audio stream")
    return bytes(chunks), "audio/mpeg"


def _resolve_edge_voice(lang: str, requested_voice: str) -> str:
    if lang == "vi":
        if requested_voice in EDGE_VOICES_VI:
            return requested_voice
        return "vi-VN-HoaiMyNeural"
    if requested_voice in EDGE_VOICES_EN:
        return requested_voice
    if requested_voice.startswith(("am_", "bm_")):
        return "en-US-AndrewNeural"
    return "en-US-AvaNeural"


def _synth_local_neural(text: str, lang: str, voice: str, speed: float) -> dict[str, Any]:
    if lang == "vi":
        wav_bytes, mime, duration_ms = _synth_piper_vi(text)
        return {
            "ok": True,
            "mime": mime,
            "engineUsed": "kokoro",
            "durationMs": duration_ms,
            "audioBase64": base64.b64encode(wav_bytes).decode("ascii"),
        }
    wav_bytes, mime, duration_ms = _synth_kokoro(text, voice, speed)
    return {
        "ok": True,
        "mime": mime,
        "engineUsed": "kokoro",
        "durationMs": duration_ms,
        "audioBase64": base64.b64encode(wav_bytes).decode("ascii"),
    }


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
        }

    text = str(req.get("text") or "").strip()
    if not text:
        return {"id": req_id, "ok": False, "error": "Empty text"}

    engine = str(req.get("engine") or "kokoro").lower()
    lang = "vi" if str(req.get("lang") or "en").lower() == "vi" else "en"
    voice = str(req.get("voice") or "")
    try:
        speed = float(req.get("speed") or 1.08)
    except (TypeError, ValueError):
        speed = 1.08

    if engine == "edge":
        try:
            edge_voice = _resolve_edge_voice(lang, voice)
            audio_bytes, mime = asyncio.run(_synth_edge_async(text, edge_voice, speed))
            return {
                "id": req_id,
                "ok": True,
                "mime": mime,
                "engineUsed": "edge",
                "audioBase64": base64.b64encode(audio_bytes).decode("ascii"),
            }
        except Exception as edge_err:
            # Seamlessly fall back to local offline neural (Kokoro EN / Piper VI)
            try:
                res = _synth_local_neural(text, lang, voice, speed)
                res["id"] = req_id
                return res
            except Exception as local_err:
                return {
                    "id": req_id,
                    "ok": False,
                    "error": f"Edge failed ({edge_err}); Local fallback failed ({local_err})",
                }

    # Default: Local Offline Neural (Kokoro-82M FP32 for EN, Piper VITS for VI)
    try:
        res = _synth_local_neural(text, lang, voice, speed)
        res["id"] = req_id
        return res
    except Exception as local_err:
        try:
            edge_voice = _resolve_edge_voice(lang, voice)
            audio_bytes, mime = asyncio.run(_synth_edge_async(text, edge_voice, speed))
            return {
                "id": req_id,
                "ok": True,
                "mime": mime,
                "engineUsed": "edge",
                "audioBase64": base64.b64encode(audio_bytes).decode("ascii"),
            }
        except Exception as edge_err:
            return {
                "id": req_id,
                "ok": False,
                "error": f"Local neural failed ({local_err}); Edge fallback failed ({edge_err})",
            }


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
