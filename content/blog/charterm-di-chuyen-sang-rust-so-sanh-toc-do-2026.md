---
themeColor: "emerald"
readTime: "12 phút đọc"
sections:
  - id: "toan-canh-cuoc-di-cu-sang-rust"
    label: "Vì sao phải rời Python & Bun SSR?"
    icon: "ActivityIcon"
    cat: "Phần 1: Đặt vấn đề"
  - id: "kien-truc-sau-crates-rust"
    label: "Kiến trúc hiện tại: 7 crate Rust & 50 API"
    icon: "LayersIcon"
    cat: "Phần 2: Kiến trúc 7 Crates"
  - id: "so-sanh-compute-ffi-va-cli"
    label: "Số liệu Compute FFI & CLI lúc cutover"
    icon: "GaugeIcon"
    cat: "Phần 3: Đo Compute & CLI"
  - id: "so-sanh-server-va-dung-luong"
    label: "RAM, tốc độ HTTP & dung lượng thật"
    icon: "ServerIcon"
    cat: "Phần 4: Đo Server & RAM"
  - id: "bang-doi-chieu-tuong-tac"
    label: "Bảng 15 phép đo theo từng phân hệ"
    icon: "CpuIcon"
    cat: "Phần 5: Khám phá số liệu"
  - id: "don-dep-hau-cutover-va-luu-y"
    label: "Trạng thái repo hiện tại & lệnh kiểm tra"
    icon: "ShieldCheckIcon"
    cat: "Phần 6: Hiện trạng & Kiểm chứng"
---

```epigraph kicker="Kỹ thuật Hệ thống (Rust Migration)" author="Charterm Engineering"
Charterm đã bỏ hẳn lớp Bun SSR và 6 script Python/Pixi, gom toàn bộ backend về 7 crate Rust (88.106 dòng code) với 50 route /api/* và 12 công cụ AI thống nhất. Số liệu tốc độ bên dưới giữ nguyên mốc đo Trước vs Sau lúc cutover; phần kiến trúc và dung lượng đã cập nhật theo bản release hiện tại.
```

```keyfacts
[
  {
    "value": "1.580×",
    "label": "SMC Scan 500 nến: 357,1 ms → 0,226 ms",
    "tone": "accent"
  },
  {
    "value": "570×",
    "label": "GET / (p50): 99,164 ms → 0,174 ms",
    "tone": "accent"
  },
  {
    "value": "66,4×",
    "label": "Bias Audit 500 lệnh: 58,334 ms → 0,879 ms"
  },
  {
    "value": "14,9×",
    "label": "RAM VmRSS: 172,8 MB → 11,6 MB (release 24 MB)"
  }
]
```

<!-- section: id="toan-canh-cuoc-di-cu-sang-rust" icon="ActivityIcon" subtitle="Ba nút thắt thực tế khi ghép TypeScript SSR với các worker Python chạy qua Pixi" -->
## Vì sao một Trading Terminal phải rời Python & Bun SSR?

Ở bản đầu, Charterm chạy trên ba lớp runtime chồng lên nhau: giao diện TanStack Start render SSR qua Bun (`scripts/prod-server.ts`), logic tính toán viết bằng TypeScript, và 6 script Python nằm trong môi trường Pixi cho SMC, tin vĩ mô, neural TTS, WebSocket bridge và mô hình quyết định. Cách ghép này giúp dựng tính năng rất nhanh, nhưng khi dùng thật thì ba điểm nghẽn lộ rõ ngay:

1. Khởi tạo subprocess Python và Pixi quá chậm: mỗi lần gọi `pixi run python ...` để quét 500 nến SMC hay lấy tin vĩ mô đã mất 357 ms đến 835 ms chỉ để dựng môi trường, chưa nói nạp PyTorch tốn tới 5.615 ms.
2. Parse ngày giờ và thuật toán `O(N²)` trong JS/TS: kiểm tra 6 thiên kiến hành vi (Revenge, FOMO, Disposition…) trên 500 lệnh MT5 hay backtest cuộn 1.000 nến phải gọi `new Date(...)` và `Intl.DateTimeFormat` hàng chục nghìn lần, kéo độ trễ lên 48 đến 87 ms mỗi lượt.
3. Bản đóng gói production nặng và tốn RAM: container cũ phải gánh `node_modules` (723 MB) cùng `.pixi` (2,7 GB), và riêng tiến trình Bun SSR ngốn 172,8 MB RAM chỉ để phục vụ HTML và API.

```quote
Lý do chuyển sang Rust rất thực tế: cắt bỏ thời gian chờ interpreter và IPC, nhưng vẫn giữ tương thích dữ liệu với Dual SQLite và giao diện React hiện có.
```

```divider
```

<!-- section: id="kien-truc-sau-crates-rust" icon="LayersIcon" subtitle="Từ bản cutover 6 crate ban đầu, repo đã tách thêm charterm_curl và nâng Julia lên Julia-2-Flash" -->
## Kiến trúc hiện tại: 7 crate Rust & 50 route /api/*

| Crate | Dòng Rust | Vai trò hiện tại trong workspace | Release |
| --- | --- | --- | --- |
| charterm_server | 65.748 | Server Axum 0.8 phục vụ 50 /api/*, /healthz, /readyz, /metrics, Dual SQLite WAL, 12 công cụ AI, rasterize ảnh SVG/PNG cho Telegram, Gate Demo, Propr và static SPA | 19 MB |
| charterm_core | 13.367 | Lõi SMC, PA Backtest, Bias Audit, Overview, S/R, Correlation, ORB và Strategy Fingerprint (nhúng rlib trong server, xuất cdylib cho Bun FFI) | 1,3 MB |
| charterm_julia | 3.147 | Worker và CLI chạy cục bộ mô hình Julia-2-Flash (kiến trúc Qwen3.5 hybrid, packed int4/int8 safetensors, rayon pool song song) | 1,2 MB |
| charterm_tts | 2.606 | Daemon NDJSON phát âm Kokoro (EN) và Piper (VI) qua ONNX Runtime và eSpeak NG | 656 KB |
| charterm_news | 1.925 | Thu thập và lọc tin vĩ mô đa nguồn (RSS/HTML/Telegram), dùng chung charterm_curl | 736 KB |
| charterm_curl | 1.059 | Crate mới tách riêng, gom binding libcurl HTTP/WebSocket FFI an toàn cho server, news và ws_bridge | rlib |
| charterm_ws_bridge | 254 | Cầu nối WebSocket cho Propr.xyz dựa trên charterm_curl | 520 KB |

```divider
```

<!-- section: id="so-sanh-compute-ffi-va-cli" icon="GaugeIcon" subtitle="Đo trung vị 5 lượt chạy Trước vs Sau trên cùng máy Linux x86_64" -->
## Số liệu Compute FFI & CLI lúc cutover

Vì các script Python cũ và `app/api` đã được gỡ khỏi repo, các biểu đồ tốc độ bên dưới giữ nguyên số đo thực tế ghi nhận lúc cutover (dùng cờ `CHARTERM_FORCE_TS=1` để so TS với Rust FFI trên cùng 500 đến 1.000 nến và 500 lệnh MT5, và chạy `pixi run python ...` đối chiếu với binary trong `target/release/`).

```widget id="RustMigrationComputeSpeedupChart"
```

```callout title="Mọi tác vụ terminal chính đều rơi xuống dưới 1 ms"
Quét cấu trúc SMC (0,226 ms), dò Support/Resistance AIO (0,032 ms), tính ma trận tương quan 4 cặp (0,229 ms) và audit 6 thiên kiến hành vi trên 500 lệnh (0,879 ms) đều xong trong dưới 1 millisecond. Phép thử `Julia-1 0.5B` lúc cutover cũng giảm từ 5,62 giây (Python + PyTorch) xuống 0,98 giây (Rust BLAS); bản hiện tại đã chuyển sang `Julia-2-Flash` với pool rayon song song.
```

```divider
```

<!-- section: id="so-sanh-server-va-dung-luong" icon="ServerIcon" subtitle="Giữ mốc đo runtime lúc cutover và cập nhật dung lượng binary sau khi thêm tính năng" -->
## RAM, tốc độ HTTP & dung lượng thật

Khi chạy thử hai cổng localhost riêng biệt (50 request ấm sau khi boot) ở thời điểm cutover, `charterm_server` khởi động trong **12,5 ms** thay vì **492,3 ms** của Bun SSR, và mức RAM `VmRSS` nằm quanh **11,6 MB** thay vì **172,8 MB** (giảm **93,3%**).

```widget id="RustMigrationServerFootprintChart"
```

Điểm đáng nói thẳng: sau khi `charterm_server` nhận thêm động cơ Gate Demo, cổng Propr.xyz, rasterizer biểu đồ SVG/PNG thuần Rust cho Telegram và hệ thống log quan sát mặc định, file binary release đã tăng từ **13 MB** lúc mới cutover lên **19 MB** hôm nay (tổng 6 file thực thi và `libcharterm_core.so` là **24 MB**, riêng `charterm_julia` là **1,2 MB**). Trong `Dockerfile`, image `debian:bookworm-slim` giờ có hai cấu hình: mặc định `WITH_LOCAL_AI=1` (đủ TTS và Julia) và bản gọn `WITH_LOCAL_AI=0` chỉ phục vụ web/API.

```divider
```

<!-- section: id="bang-doi-chieu-tuong-tac" icon="CpuIcon" subtitle="Lọc nhanh theo Compute FFI, CLI/AI hoặc HTTP Server (số liệu mốc cutover)" -->
## Bảng 15 phép đo theo từng phân hệ

```widget id="rust-bench-table"
```

```divider
```

<!-- section: id="don-dep-hau-cutover-va-luu-y" icon="ShieldCheckIcon" subtitle="Thứ gì đã gỡ hẳn, thứ gì vẫn giữ trên máy dev và cách tự chạy lại toàn bộ kiểm thử" -->
## Trạng thái repo hiện tại & lệnh kiểm tra

Kiểm tra trực tiếp trên cây thư mục hiện tại cho thấy phần lớn lớp legacy đã biến mất thật, nhưng một vài thư mục phục vụ phát triển và AI cục bộ vẫn nằm trên máy dev:

- Đã gỡ khỏi repo: `app/api`, `scripts/prod-server.ts`, 6 script worker Python và môi trường `.pixi/` không còn tồn tại trên đĩa.
- Vẫn giữ cho môi trường dev và tính năng TTS cục bộ: `.cache/tts/` (**398 MB** chứa model ONNX Kokoro/Piper), `target/debug` (**8,0 GB** do chạy `cargo test`) và `dist/server` (**37 MB** sinh ra kèm bước SSR của `rsbuild build`).
- Phạm vi còn dùng Python: chỉ còn các script tiện ích offline trong `scripts/` dùng để xuất tài liệu HTML hoặc xử lý âm thanh, không nằm trong đường chạy production.

```code title="Lệnh kiểm chứng và chạy production server Rust" language="bash"
# 1. Chạy bộ test cho cả 7 crate Rust (locked)
cargo test --workspace --locked

# 2. Build gói @auroragl/*, SPA tĩnh (dist/client) và release binaries
bun run build
cargo build --release --workspace --locked

# 3. Chạy server thuần Rust tại port 3000 (tự nạp .env / .env.local)
./target/release/charterm_server
```
