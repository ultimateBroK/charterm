#!/usr/bin/env python3
"""Capture live HiDPI screenshots of Charterm across all 5 hubs for docs showcase.

Run via Pixi:
    pixi run python scripts/capture-docs-screenshots.py
    DOCS_BASE_URL=http://localhost:3000 pixi run python scripts/capture-docs-screenshots.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "docs" / "assets" / "raw"
BASE_URL = os.environ.get("DOCS_BASE_URL", "http://localhost:3000").rstrip("/")
CHROMIUM_BIN = os.environ.get("CHROMIUM_BIN", "/usr/bin/chromium")
VIEWPORT = {"width": 1440, "height": 900}

ERROR_MARKERS = (
    "Internal Server Error",
    "Application error",
    "500 Internal Server Error",
    "This page could not be found",
    "Nothing lives at this address",
    "Không tìm thấy trang này",
    "Mã lỗi 404",
    "Error 404",
)


def assert_server_reachable(base_url: str) -> None:
    try:
        with urllib.request.urlopen(f"{base_url}/api/desk/session", timeout=5) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"Server returned HTTP {resp.status}")
            payload = json.loads(resp.read().decode("utf-8"))
            if not isinstance(payload, dict) or not payload:
                raise RuntimeError("Unexpected empty/non-JSON response from /api/desk/session")
    except (urllib.error.URLError, TimeoutError, RuntimeError, json.JSONDecodeError) as exc:
        print(
            f"[capture-docs] ERROR: Charterm server unreachable at {base_url} ({exc}).\n"
            "Start it first with `bun dev` or `bun run start` in another terminal.",
            file=sys.stderr,
        )
        sys.exit(1)


def wait_for_stable_ui(page: Page, settle_ms: int = 2200) -> None:
    page.wait_for_load_state("domcontentloaded", timeout=20_000)
    try:
        page.wait_for_load_state("networkidle", timeout=3_000)
    except Exception:
        # SSE streams (/api/desk/candle-stream, /api/mt5/events) stay open indefinitely
        pass
    page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
    page.wait_for_timeout(settle_ms)

    body_text = page.locator("body").inner_text(timeout=5_000)
    for marker in ERROR_MARKERS:
        if marker in body_text:
            raise RuntimeError(f"Captured error shell containing {marker!r} at {page.url}")


def assert_non_blank_png(
    path: Path,
    min_stddev: float = 8.0,
    *,
    chart_only: bool = False,
) -> None:
    """Reject solid black/white captures (e.g. broken WebGL2 AuroraChart canvas)."""
    img = Image.open(path).convert("RGB")
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape
    if chart_only:
        # Strictly inside AuroraChart plot region (excludes right ContextRail & MT5 bottom tray)
        region = arr[int(h * 0.18) : int(h * 0.56), int(w * 0.08) : int(w * 0.68), :]
        label = "chart plot"
    else:
        region = arr[int(h * 0.2) : int(h * 0.8), int(w * 0.15) : int(w * 0.85), :]
        label = "center"
    std = float(region.std())
    if std < min_stddev:
        raise RuntimeError(
            f"Screenshot {path.name} appears blank ({label} RGB stddev={std:.2f} < {min_stddev})"
        )


def check_png_non_blank(path: Path, *, chart_only: bool = False) -> None:
    assert_non_blank_png(path, chart_only=chart_only)


def set_theme(page: Page, theme: str) -> None:
    """Sync ThemeProvider storage key (`charterm-theme`) and root class."""
    page.evaluate(
        """(target) => {
            const root = document.documentElement;
            root.classList.remove('dark', 'light');
            root.classList.add(target);
            root.style.colorScheme = target;
            try {
                localStorage.setItem('charterm-theme', target);
                localStorage.setItem('theme', target);
            } catch {}
        }""",
        theme,
    )
    page.wait_for_timeout(400)


def capture(
    page: Page,
    route: str,
    filename: str,
    *,
    theme: str = "dark",
    settle_ms: int = 2400,
    chart_only: bool = False,
) -> Path:
    url = f"{BASE_URL}{route}"
    print(f"[capture-docs] -> {filename} ({url}, theme={theme})")
    resp = page.goto(url, wait_until="domcontentloaded", timeout=25_000)
    if resp is None or resp.status >= 400:
        status = resp.status if resp is not None else "no response"
        raise RuntimeError(f"Navigation failed for {url}: HTTP {status}")
    wait_for_stable_ui(page, settle_ms=settle_ms)
    if chart_only:
        has_webgl2 = page.evaluate('() => Boolean(document.createElement("canvas").getContext("webgl2"))')
        if not has_webgl2:
            raise RuntimeError(f"WebGL2 context unavailable in headless Chromium for {filename}")
    set_theme(page, theme)
    out = RAW_DIR / filename
    page.screenshot(path=str(out), full_page=False)
    check_png_non_blank(out, chart_only=chart_only)
    print(f"[capture-docs]    saved {out.name} ({out.stat().st_size // 1024} KB)")
    return out


def main() -> None:
    only_targets = set(sys.argv[1:])
    assert_server_reachable(BASE_URL)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    launch_args = [
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--disable-dev-shm-usage",
    ]

    with sync_playwright() as p:
        launch_kwargs: dict = {"headless": True, "args": launch_args}
        if Path(CHROMIUM_BIN).exists():
            launch_kwargs["executable_path"] = CHROMIUM_BIN

        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport=VIEWPORT,
            device_scale_factor=2,
            color_scheme="dark",
            reduced_motion="reduce",
        )
        context.add_init_script("localStorage.setItem('charterm-theme', 'dark');")
        page = context.new_page()

        def want(name: str) -> bool:
            return not only_targets or name in only_targets

        # 1. Main Trading Terminal (AMOLED Obsidian Dark)
        if want("terminal-dark") or want("terminal-command-palette"):
            capture(page, "/?symbol=XAUUSD&tf=m15", "terminal-dark.png", theme="dark", settle_ms=3200, chart_only=True)

        # 2. PanelUI Command Palette (Ctrl+K) over Terminal
        if want("terminal-command-palette"):
            print("[capture-docs] -> terminal-command-palette.png (Ctrl+K overlay)")
            page.keyboard.press("Control+k")
            page.wait_for_timeout(500)
            cmd_out = RAW_DIR / "terminal-command-palette.png"
            page.screenshot(path=str(cmd_out), full_page=False)
            check_png_non_blank(cmd_out)
            print(f"[capture-docs]    saved {cmd_out.name} ({cmd_out.stat().st_size // 1024} KB)")
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)

        # 3. Main Trading Terminal (Cool Paper Light) in dedicated light context so AuroraChart renders light
        if want("terminal-light"):
            light_ctx = browser.new_context(
                viewport=VIEWPORT,
                device_scale_factor=2,
                color_scheme="light",
                reduced_motion="reduce",
            )
            light_ctx.add_init_script("localStorage.setItem('charterm-theme', 'light');")
            light_page = light_ctx.new_page()
            capture(light_page, "/?symbol=XAUUSD&tf=m15", "terminal-light.png", theme="light", settle_ms=3000, chart_only=True)
            light_ctx.close()

        # 4. Macro & Intelligence (Sessions + ICT Killzones)
        if want("macro"):
            capture(page, "/macro", "macro.png", theme="dark", settle_ms=2200)

        # 5. Portfolio & Quant (Account Spine + Risk Guard + MT5/Telegram)
        if want("portfolio"):
            capture(page, "/portfolio", "portfolio.png", theme="dark", settle_ms=2200)

        # 6. Shadow Audit (6 Behavioral Biases + Counterfactual Equity)
        if want("shadow-audit"):
            capture(page, "/portfolio?tab=shadow", "shadow-audit.png", theme="dark", settle_ms=2200)

        # 7. Price Action Playbook (Live 8-Stage Funnel)
        if want("playbook"):
            capture(page, "/playbook", "playbook.png", theme="dark", settle_ms=2600)

        # 8. AI Copilot (/chat)
        if want("copilot"):
            capture(page, "/chat", "copilot.png", theme="dark", settle_ms=2200)

        # 9. Gate.io Finance Dashboard (/portfolio?tab=gate)
        if want("gate-finance"):
            capture(page, "/portfolio?tab=gate", "gate-finance.png", theme="dark", settle_ms=2200)

        # 10. Playbook Pre-Trade Gate (/playbook?tab=pretrade)
        if want("pretrade-gate"):
            capture(page, "/playbook?tab=pretrade", "pretrade-gate.png", theme="dark", settle_ms=2400)

        browser.close()

    print(f"[capture-docs] Done! Captured live views into {RAW_DIR}")


if __name__ == "__main__":
    main()
