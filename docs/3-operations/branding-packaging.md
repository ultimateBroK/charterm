# Quản lý Brand, Đóng gói Sản Phẩm & Môi Trường

Tài liệu hướng dẫn lựa chọn Brand presets, sử dụng các công cụ CLI đóng gói sản phẩm, thiết lập môi trường Python bằng Pixi, tạo bản đọc Playbooks HTML offline và triển khai ứng dụng bằng Docker / PWA.

---

## 1. Thương hiệu & Logo Presets (`Brand Presets`)

Dự án hỗ trợ 6 bộ nhận diện thương hiệu cá nhân trong `lib/brand/presets.ts`:

| Id | Tên hiển thị | Logo Mark | Màu chủ đạo | Phù hợp khi… |
|:---|:---|:---|:---|:---|
| **`charterm`** (Default) | Charterm | `emerald-tile` | Emerald `#00df81` | Giữ giao diện nguyên bản, đồng bộ hiệu ứng neon aurora |
| **`fx-desk`** | FX Desk | `candle-bar` (3 nến) | Teal / Cyan | Phong cách giao diện trader tổ chức chuyên nghiệp |
| **`gridline`** | Gridline | Monogram **GL** | Slate | Phong cách tối giản, giao diện đơn sắc (monochrome) |
| **`pulse-room`** | Pulse Room | `pulse-ring` | Violet | Tập trung vào nhịp đập phiên giao dịch & Killzones |
| **`verdant`** | Verdant | `leaf-node` | Lime ➔ Emerald | Nhấn mạnh tính chất học thuật & nghiên cứu kiến thức |
| **`vertex-lab`** | Vertex Lab | `vertex` (kim cương) | Sky ➔ Indigo | Tập trung vào tính năng đa khung thời gian (Multi-TF Confluence) |

### Cách chọn Brand

> [!TIP]
> **Thiết lập Brand linh hoạt:** Bạn có thể thay đổi nhận diện thương hiệu tức thì mà không cần build lại mã nguồn bằng cách thêm biến môi trường vào `.env.local`:

```bash
NEXT_PUBLIC_BRAND_ID=fx-desk    # Ưu tiên số một (Client & Server)
# DEFAULT_BRAND_ID=fx-desk     # Tùy chọn fallback phía server
```

Liệt kê danh sách presets và kiểm tra thương hiệu đang kích hoạt:
```bash
bun run package:brand
```

---

## 2. Các Lệnh Đóng Gói & Kiểm Tra CLI (`scripts/package-product.mts`)

Bộ công cụ kiểm tra tính nhất quán và đóng gói sản phẩm thương mại:

```bash
# 1. Kiểm tra vệ sinh mã nguồn, brand active, model defaults và file hợp lệ
bun run package:check

# 2. Liệt kê thông tin chi tiết các thương hiệu có sẵn
bun run package:brand

# 3. Tạo bản build sản xuất & xuất file metadata `dist-meta/product.json`
bun run package:dist
```

---

## 3. Bản Đọc Trading Playbooks HTML Offline & Huấn Luyện Gate

Để phục vụ việc đọc cẩm nang giao dịch mọi lúc mọi nơi mà không cần kết nối mạng hay khởi chạy server web, thư mục `docs/trading-guide/` cung cấp sẵn các file HTML một-file tự chứa (self-contained, nhúng CSS và font chữ offline):
- `docs/trading-guide/price-action-playbook-2026.html` (bản trực quan 14 chương từ `price-action-playbook-2026.md`)
- `docs/trading-guide/prop-firm-playbook-2026.html` (bản đồ 4 quỹ prop firm từ `prop-firm-playbook-2026.md`)
- `docs/trading-guide/vest-markets-guide-2026.html` (toàn tập Vest Markets từ `vest-markets-guide-2026.md`)

Ngoài ra, bạn có thể huấn luyện mô hình lọc tín hiệu logistic (`models/signal-gate.json`) cho `lib/signals/gate/`:
```bash
bun run scripts/train-gate.ts
```

---

## 4. Quản Lý Môi Trường Python bằng Pixi

Dự án sử dụng **Pixi** (`pixi.toml`) để quản lý các tác vụ nền Python và xử lý dữ liệu tin tức / lịch kinh tế:

### Cấu hình `pixi.toml`
- **Workspace:** `charterm`
- **Channel:** `conda-forge`
- **Python Version:** `>=3.13,<3.14`
- **Core Dependencies:**
  - `scrapling[all]`: Framework cào lịch kinh tế Forex Factory (`scripts/fetch-ff-calendar.py`) và tin tức.
  - `trafilatura` & `googlenewsdecoder`: Trích xuất nội dung tin tức tài chính (`scripts/fetch_forex_news.py`).
  - `fastembed` & `nltk`: Xử lý ngôn ngữ tự nhiên và trích xuất từ khóa.
  - `smartmoneyconcepts`, `pandas`, `numpy`, `pytorch-cpu`, `transformers`, `safetensors`: Phân tích định lượng & SMC fallback.

### Lệnh Pixi & Scripts Python Thường Dùng
```bash
# Cào và cập nhật tin tức thị trường tự động từ 13 portals chuyên gia
pixi run fetch-news

# Quét cấu trúc SMC qua Python script (scripts/smc_scanner.py)
pixi run smc-scan

# Chạy backtest SMC qua Python script (scripts/smc_backtester.py)
pixi run smc-backtest
```

---

## 5. Triển Khai Ứng Dụng bằng Docker & PWA

### Chạy bằng Docker
```bash
# Build Docker image nội bộ
docker build -t charterm:local .

# Chạy container với file môi trường .env.local
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

### Progressive Web App (PWA)
Ứng dụng tích hợp Service Worker và hỗ trợ trải nghiệm offline. Người dùng có thể:
1. Sử dụng trình duyệt Chrome, Edge hoặc Safari truy cập `http://localhost:3000`.
2. Nhấn biểu tượng **Install / Cài đặt ứng dụng** trên thanh địa chỉ để cài đặt như một ứng dụng native trên máy tính (hỗ trợ phím tắt, cửa sổ riêng biệt không thanh công cụ).
