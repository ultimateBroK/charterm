[Home](../../README.md) / [Docs Index](../README.md) / [← Workflows](./workflows.md) / **Platform Setup** / [Next: Brand & Packaging →](./branding-packaging.md)

# Operations: Platform Setup (Linux, macOS & Windows)

Start with [the quick start](../../README.md#run-locally). The commands below assume a fresh checkout. Linux is the reference environment for this guide. The macOS and Windows instructions describe platform paths and code support. Check the [verification record](../../GATES.md) before assuming a particular platform was exercised.

Use one launcher at a time. Stop dev before starting production on the same port. Run probes in a second terminal and keep existing `.env.local` settings intact. AI provider keys are optional for startup.

## 1. At-a-Glance OS Matrix

| Dimension | Linux (`x86_64` / `aarch64`) | macOS (`arm64` / `x86_64`) | Windows (`x86_64-msvc` / `x86_64-gnu`) |
| :--- | :--- | :--- | :--- |
| **Server & companion binaries** | `charterm_server`, `charterm_tts`, `charterm_news`, `charterm_julia`, `charterm_ws_bridge` | Same names (no extension) | `charterm_server.exe`, `charterm_tts.exe`, `charterm_news.exe`, `charterm_julia.exe`, `charterm_ws_bridge.exe` |
| **SMC FFI `cdylib` (`lib/forex/native-core.ts`)** | `libcharterm_core.so` | `libcharterm_core.dylib` | `charterm_core.dll` |
| **Dynamic loader** | `dlopen` / `mmap` (`#[cfg(unix)]`) | `dlopen` / `mmap` (`#[cfg(unix)]`) | `LoadLibraryExW` / `CreateFileMappingW` (`#[cfg(windows)]`) |
| **`libcurl` auto-discovery** | `libcurl.so.4`, `libcurl.so` | `libcurl.4.dylib`, `libcurl.dylib` | `<exe_dir>\libcurl-x64.dll`, `libcurl.dll` |
| **OpenBLAS auto-discovery (`charterm_julia`)** | `libopenblas.so.0`, `libopenblas.so` | `libopenblas.dylib`, `openblas.dylib` | `libopenblas.dll`, `openblas.dll` |
| **ONNX Runtime (`charterm_tts`)** | Auto-probed `.so` + Python `site-packages` | **Set `CHARTERM_ORT_LIB` manually** | `<exe_dir>\onnxruntime.dll`, `PATH`, Python `%LOCALAPPDATA%` |
| **eSpeak NG (`charterm_tts`)** | Auto-probed `libespeak-ng.so.1` + `/usr/*/espeak-ng-data` | **Set `CHARTERM_ESPEAK_LIB` & `ESPEAK_DATA_PATH`** | `libespeak-ng.dll`, `espeak-ng.dll`, `C:\Program Files\eSpeak NG\*` |
| **MetaTrader 5 Desktop (`:22345–22350`)** | Remote Windows host/VM or Wine | Remote Windows host/VM or Wine | Native localhost (`127.0.0.1:22345–22350`) |
| **Primary test/clean shell** | Bash / Zsh | Zsh / Bash | **Git Bash** (or PowerShell equivalents below) |
| **Host verification status** | Primary dev target | Code-supported (verify locally on Mac) | Code-supported (verify locally on Windows) |

---

## 2. Linux (`x86_64-unknown-linux-gnu` / `aarch64-unknown-linux-gnu`)

### 2.1 Install Prerequisites

```bash
# Debian / Ubuntu (matches Dockerfile base: debian:bookworm-slim)
sudo apt-get update && sudo apt-get install -y \
  build-essential pkg-config libssl-dev libcurl4-openssl-dev \
  libcurl4 libespeak-ng1 espeak-ng-data curl ca-certificates

# Optional: faster matmul for charterm_julia (falls back to pure-Rust AVX2+FMA)
sudo apt-get install -y libopenblas0

# Install Bun & Rust (rustup) if not already installed
curl -fsSL https://bun.sh/install | bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

For **Arch / Fedora**, install the equivalent `pkgconf`, `openssl`, `curl`, `espeak-ng`, and optional `openblas` packages.

### 2.2 Optional ONNX Runtime (for Neural TTS `/api/audio/tts`)

`crates/charterm_tts/src/ort_ffi.rs` auto-probes `/usr/local/lib/libonnxruntime.so`, `/usr/lib/libonnxruntime.so`, `/usr/lib/x86_64-linux-gnu/libonnxruntime.so`, `libonnxruntime.so`, `libonnxruntime.so.1`, and `/usr/{local/,}lib/python3.*/site-packages/onnxruntime/capi/`.

```bash
ORT_VERSION=1.20.1
arch="$(uname -m)"
case "$arch" in
  x86_64) ort_arch="linux-x64" ;;
  aarch64|arm64) ort_arch="linux-aarch64" ;;
  *) echo "Unsupported arch: $arch" >&2; exit 1 ;;
esac
curl -fsSL "https://github.com/microsoft/onnxruntime/releases/download/v${ORT_VERSION}/onnxruntime-${ort_arch}-${ORT_VERSION}.tgz" -o /tmp/ort.tgz
tar -xzf /tmp/ort.tgz -C /tmp
sudo cp -a "/tmp/onnxruntime-${ort_arch}-${ORT_VERSION}/lib"/libonnxruntime.so* /usr/local/lib/
sudo ldconfig
rm -rf /tmp/ort.tgz "/tmp/onnxruntime-${ort_arch}-${ORT_VERSION}"
```

### 2.3 Install, Run & Verify

```bash
bun install --frozen-lockfile
test -e .env.local || cp .env.example .env.local
# For hosted Chat, set DEEPSEEK_API_KEY or GEMINI_API_KEY in .env.local

# Dev (Rust charterm_server :3001 + Rsbuild :3000)
bun run dev

# Production (builds dist/client + Cargo release workspace, then starts charterm_server)
bun run start:prod

# Health check & tests
curl -fsS http://localhost:3000/healthz
bun run test:docs
bun run test:all
```

> [!NOTE]
> **MetaTrader 5 on Linux:** MT5 Desktop is Windows-native. Either run MT5 on a Windows machine/VM and point `MT5_MCP_ENDPOINT` to that LAN address, or run MT5 inside Wine with port `22345` reachable on `127.0.0.1`. CA bundles are auto-discovered at `/etc/ssl/certs/ca-certificates.crt`, `/etc/pki/tls/certs/ca-bundle.crt`, and `/etc/ssl/cert.pem`.

---

## 3. macOS (`aarch64-apple-darwin` / `x86_64-apple-darwin`)

### 3.1 Install Prerequisites

```bash
xcode-select --install
brew install curl espeak-ng onnxruntime openblas

# Install Bun & Rust (rustup) if not already installed
curl -fsSL https://bun.sh/install | bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

### 3.2 Platform-specific `.env.local` Overrides for Neural TTS & Propr WS

> [!WARNING]
> On `#[cfg(not(windows))]`, `crates/charterm_tts/src/ort_ffi.rs` and `crates/charterm_tts/src/espeak_ffi.rs` only auto-probe `.so` paths and `/usr/{lib,share}/espeak-ng-data`. Set the Homebrew `.dylib` and data paths explicitly in `.env.local`.

Use `/opt/homebrew` on **Apple Silicon (`arm64`)** or `/usr/local` on **Intel (`x86_64`)**:

```bash
# Apple Silicon example (replace /opt/homebrew with /usr/local on Intel Macs)
CHARTERM_ORT_LIB="/opt/homebrew/lib/libonnxruntime.dylib"
CHARTERM_ESPEAK_LIB="/opt/homebrew/lib/libespeak-ng.dylib"
ESPEAK_DATA_PATH="/opt/homebrew/share/espeak-ng-data"

# Recommended if Apple's system libcurl lacks curl_ws_recv (Propr WS bridge)
CHARTERM_CURL_LIB="/opt/homebrew/opt/curl/lib/libcurl.4.dylib"
```

### 3.3 Install, Run & Verify

```bash
bun install --frozen-lockfile
test -e .env.local || cp .env.example .env.local
# For optional integrations add keys and the Homebrew overrides above

bun run dev            # Launches charterm_server (:3001) + rsbuild dev (:3000)
bun run start:prod     # Builds dist/client + Cargo release workspace, runs ./target/release/charterm_server

curl -fsS http://localhost:3000/healthz
curl "http://localhost:3000/api/audio/tts?status=1"
bun run test:all
```

> [!NOTE]
> On Apple Silicon (`aarch64`), if `libopenblas.dylib` is not installed, `charterm_julia` runs without crashing using its pure-Rust fallback (AVX2+FMA is `x86_64`-only). If `libcharterm_core.dylib` is not yet built, `lib/forex/native-core.ts` falls back to TypeScript (`~1 ms`).

---

## 4. Windows (`x86_64-pc-windows-msvc` / `x86_64-pc-windows-gnu`)

### 4.1 Install Prerequisites

1. **Visual Studio Build Tools (C++ workload)** (required for `x86_64-pc-windows-msvc`, the recommended Rust toolchain).
2. **Rust (`rustup`)**: install via `winget install Rustlang.Rustup` (default MSVC target) or `https://rustup.rs`.
3. **Bun**: install via PowerShell:
   ```powershell
   powershell -c "irm bun.sh/install.ps1 | iex"
   ```
4. **Git for Windows**: recommended so POSIX `package.json` scripts (`rm -rf`, `NO_PROXY=...`) work directly in **Git Bash**.

### 4.2 Optional Native DLLs (Place Next to `.exe` or Set Env Override)

`charterm_server.exe` starts and serves `/healthz`, charts, Dual SQLite, AI Copilot, MT5, and Gate even when optional DLLs are absent. Install them only for the subsystems you use:

| Subsystem | DLL / Data Needed | Auto-Probed Locations | Env Override |
| :--- | :--- | :--- | :--- |
| **`charterm_curl` / `charterm_news` / `charterm_ws_bridge`** | `libcurl-x64.dll` or `libcurl.dll` (with WebSocket support for Propr WS) | `<exe_dir>\libcurl-x64.dll`, `<exe_dir>\libcurl.dll`, `PATH` | `CHARTERM_CURL_LIB` |
| **CA bundle (optional)** | `curl-ca-bundle.crt` or `cacert.pem` | `<exe_dir>\` (ASCII paths only; otherwise Schannel/libcurl default) | `CURL_CA_BUNDLE` / `SSL_CERT_FILE` |
| **`charterm_tts` (ONNX Runtime)** | `onnxruntime.dll` | `<exe_dir>\onnxruntime.dll`, `PATH`, `%LOCALAPPDATA%\Programs\Python\Python*\Lib\site-packages\onnxruntime\capi\onnxruntime.dll` | `CHARTERM_ORT_LIB` |
| **`charterm_tts` (eSpeak NG)** | `libespeak-ng.dll` or `espeak-ng.dll` + `espeak-ng-data` | `PATH`, `C:\Program Files\eSpeak NG\`, `<exe_dir>\espeak-ng-data` | `CHARTERM_ESPEAK_LIB`, `ESPEAK_DATA_PATH` |
| **`charterm_julia` (OpenBLAS)** | `libopenblas.dll` or `openblas.dll` | `PATH` (silent fallback to pure-Rust AVX2+FMA kernel) | — |

> [!IMPORTANT]
> Windows `LoadLibraryExW` uses `LOAD_WITH_ALTERED_SEARCH_PATH` when an override contains `\` or `/`, so sibling DLL dependencies resolve from the override's folder. Both `LoadLibraryExW` and ONNX Runtime `CreateSession` encode paths as **UTF-16**, to support Unicode paths. **Exception:** `find_ca_bundle()` skips sibling `<exe_dir>\curl-ca-bundle.crt` / `cacert.pem` on non-ASCII paths; use an ASCII path with `CURL_CA_BUNDLE` or rely on Windows Schannel.

### 4.3 Install, Run & Verify (PowerShell vs Git Bash)

**PowerShell:**
```powershell
bun install --frozen-lockfile
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
# For hosted Chat, set DEEPSEEK_API_KEY or GEMINI_API_KEY in .env.local

# Dev (spawns charterm_server.exe on :3001 + rsbuild dev on :3000 without a shell)
bun run dev

# Production
bun run start:prod

# Health check (note curl.exe, since plain `curl` is an Invoke-WebRequest alias in PowerShell 5.1)
curl.exe -fsS http://localhost:3000/healthz

# Run the suites separately in PowerShell
$env:NO_PROXY = "127.0.0.1,localhost"
bun test
cargo test --workspace --locked
```

**Git Bash:**
```bash
bun install --frozen-lockfile
test -e .env.local || cp .env.example .env.local
bun run dev
bun run test:docs
bun run test:all
```

> [!TIP]
> **MetaTrader 5 on Windows:** MT5 Desktop runs natively on Windows. Enable Native MCP on localhost (`22345–22350`) and `charterm_server.exe` auto-detects the active port with `<5 ms` latency.

---

## 5. Binary & Library Environment Variable Reference

| Variable | Consumed By | Purpose |
| :--- | :--- | :--- |
| `CHARTERM_RUST_PORT` | `scripts/dev.ts` | Dev backend port (default `3001`; UI proxies `/api` and `/healthz` from `:3000`). |
| `CHARTERM_TTS_BIN` | `crates/charterm_server/src/tts/mod.rs` | Explicit path to `charterm_tts` / `charterm_tts.exe` (auto-checks `target/release/`, `target/debug/`, sibling dir). |
| `CHARTERM_JULIA_BIN` | `crates/charterm_server/src/ai/decision.rs` | Explicit path to `charterm_julia` / `charterm_julia.exe`. |
| `CHARTERM_CURL_LIB` | `crates/charterm_curl/src/lib.rs` | Explicit `libcurl` shared library (`.so` / `.dylib` / `.dll`), required on macOS if system `libcurl` lacks `curl_ws_recv`. |
| `CHARTERM_ORT_LIB` | `crates/charterm_tts/src/ort_ffi.rs` | Explicit ONNX Runtime library path (required on macOS). |
| `CHARTERM_ESPEAK_LIB` | `crates/charterm_tts/src/espeak_ffi.rs` | Explicit eSpeak NG library path (required on macOS). |
| `ESPEAK_DATA_PATH` | `crates/charterm_tts/src/espeak_ffi.rs` | Explicit `espeak-ng-data` directory path (required on macOS). |
| `CURL_CA_BUNDLE` / `SSL_CERT_FILE` / `REQUESTS_CA_BUNDLE` | `crates/charterm_curl`, `crates/charterm_ws_bridge` | Override TLS root CA bundle path. |

---

## 6. Quick Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `libcurl with WebSocket support (curl_ws_recv) not available` | System `libcurl` is too old (common on macOS) or missing WS support | Install Homebrew `curl` (macOS) or WS-enabled `libcurl.dll` (Windows) and set `CHARTERM_CURL_LIB`. |
| `onnxruntime library not found (set CHARTERM_ORT_LIB)` | `.dylib` on macOS or missing `onnxruntime.dll` / `.so` | Install ONNX Runtime and set `CHARTERM_ORT_LIB` (see OS section above). |
| `espeak-ng library not found` | Missing `espeak-ng` or macOS Homebrew path not probed | Install `espeak-ng` and set `CHARTERM_ESPEAK_LIB` + `ESPEAK_DATA_PATH`. |
| PowerShell `bun run test` fails with `'NO_PROXY' is not recognized` | `package.json` uses POSIX inline env syntax | Use Git Bash, or run `$env:NO_PROXY="127.0.0.1,localhost"; bun test`. |
| PowerShell `bun run clean` fails with `'rm' is not recognized` | `package.json` uses `rm -rf` | Use Git Bash, or run `Remove-Item -Recurse -Force .tanstack, .cache, tsconfig.tsbuildinfo, dist`. |

---

**Next → [Brand, Packaging & Docker](./branding-packaging.md)**
