#!/usr/bin/env python3
"""Studio-master all 56 bundled MP3 notification files in public/sounds/trading/.

Measures active loudness (ignoring quiet tails), lifts quiet chimes to a
consistent punchy level, applies subtle presence/air EQ + dynamics compression
+ brickwall peak limiting, and encodes at 192 kbps CBR 44.1 kHz.
"""

from __future__ import annotations

import glob
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SOUNDS_DIR = ROOT_DIR / "public" / "sounds" / "trading"

MEAN_RE = re.compile(r"mean_volume:\s*([-\d.]+)\s*dB")
MAX_RE = re.compile(r"max_volume:\s*([-\d.]+)\s*dB")


def probe_audio(path: Path) -> tuple[int, int, int, float]:
    res = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,bit_rate:stream=sample_rate,channels",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    meta = json.loads(res.stdout)
    st = meta["streams"][0]
    fmt = meta["format"]
    return (
        int(st.get("sample_rate", 44100)),
        int(st.get("channels", 2)),
        int(fmt.get("bit_rate", 0)),
        float(fmt.get("duration", 0.0)),
    )


def detect_volume(path: Path, strip_silence: bool) -> tuple[float | None, float | None]:
    af = (
        "silenceremove=start_periods=1:start_threshold=-45dB:"
        "stop_periods=-1:stop_threshold=-45dB,volumedetect"
        if strip_silence
        else "volumedetect"
    )
    res = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(path), "-af", af, "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    mean_m = MEAN_RE.search(res.stderr)
    max_m = MAX_RE.search(res.stderr)
    mean_db = float(mean_m.group(1)) if mean_m else None
    max_db = float(max_m.group(1)) if max_m else None
    return mean_db, max_db


def measure_active_mean(path: Path) -> tuple[float, float, float]:
    raw_mean, raw_max = detect_volume(path, strip_silence=False)
    active_mean, _ = detect_volume(path, strip_silence=True)

    fallback_mean = raw_mean if raw_mean is not None else -20.0
    fallback_max = raw_max if raw_max is not None else -3.0

    # If silenceremove stripped nearly everything or produced invalid reading, use raw_mean
    if active_mean is None or active_mean < -60.0:
        active_mean = fallback_mean

    return fallback_mean, fallback_max, active_mean


def master_file(path: Path) -> tuple[dict[str, float | int | str], bool]:
    _, channels, before_br, before_dur = probe_audio(path)
    before_mean, before_max, active_mean = measure_active_mean(path)

    # Target active mean around -11.5 dB, clamp boost to [0, 18] dB
    gain_db = max(0.0, min(18.0, -11.5 - active_mean))

    af = (
        f"highpass=f=45,"
        f"equalizer=f=3200:t=q:w=1.2:g=2.0,"
        f"treble=g=1.5:f=7500,"
        f"acompressor=threshold=-16dB:ratio=2.4:attack=3:release=70:makeup=2,"
        f"volume={gain_db:.2f}dB,"
        f"alimiter=level_in=1:level_out=1:limit=0.85:attack=1.2:release=35:level=disabled"
    )

    fd, tmp_name = tempfile.mkstemp(suffix=".mp3", dir=str(path.parent))
    os.close(fd)
    tmp_path = Path(tmp_name)
    try:
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(path),
                "-map_metadata",
                "-1",
                "-af",
                af,
                "-c:a",
                "libmp3lame",
                "-b:a",
                "192k",
                "-ar",
                "44100",
                "-ac",
                str(channels),
                str(tmp_path),
            ],
            check=True,
        )
        os.replace(tmp_path, path)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink()
        raise

    _, _, after_br, after_dur = probe_audio(path)
    after_mean, after_max = detect_volume(path, strip_silence=False)
    after_mean_v = after_mean if after_mean is not None else before_mean
    after_max_v = after_max if after_max is not None else before_max

    ok = (
        after_br >= 190_000
        and path.stat().st_size > 2000
        and after_dur >= 0.45
        and after_max_v <= -0.1
    )
    rel = str(path.relative_to(SOUNDS_DIR))
    return (
        {
            "file": rel,
            "gain_db": gain_db,
            "before_mean": before_mean,
            "after_mean": after_mean_v,
            "before_max": before_max,
            "after_max": after_max_v,
            "before_br": before_br // 1000,
            "after_br": after_br // 1000,
            "before_dur": before_dur,
            "after_dur": after_dur,
        },
        ok,
    )


def main() -> int:
    files = sorted(Path(p) for p in glob.glob(str(SOUNDS_DIR / "*" / "*.mp3")))
    if len(files) != 56:
        print(f"Expected 56 MP3 files, found {len(files)}", file=sys.stderr)
        return 1

    failures = 0
    for path in files:
        info, ok = master_file(path)
        status = "OK" if ok else "WARN"
        if not ok:
            failures += 1
        print(
            f"[{status}] {info['file']:35s} "
            f"gain=+{info['gain_db']:4.1f}dB "
            f"mean:{info['before_mean']:6.1f}->{info['after_mean']:6.1f}dB "
            f"max:{info['before_max']:5.1f}->{info['after_max']:5.1f}dB "
            f"br:{info['before_br']:3d}k->{info['after_br']:3d}k "
            f"dur:{info['before_dur']:.2f}->{info['after_dur']:.2f}s"
        )

    print(f"\nMastered {len(files)} files ({failures} warnings).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
