# Quản lý Brand, Đóng gói Sản Phẩm & Môi Trường

Tài liệu hướng dẫn lựa chọn Brand presets, sử dụng các công cụ CLI đóng gói sản phẩm, thiết lập môi trường Python bằng Pixi, tạo bản đọc Playbooks HTML offline và triển khai ứng dụng bằng Docker / PWA.

---

## 1. Thương hiệu & Logo Presets (`Brand Presets`)

Dự án hỗ trợ 6 bộ nhận diện thương hiệu cá nhân trong `lib/brand/presets.ts`:

| Id | Tên hiển thị | Logo Mark | Màu chủ đạo | Phù hợp khi… |
|:---|:---|:---|:---|:---|
| **`chat-lab`** (Default) | Chat Lab | `emerald-tile` | Emerald `#10b981` | Giữ giao diện nguyên bản, đồng bộ hiệu ứng neon aurora |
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

## 3. Tạo Bản Đọc Trading Playbooks HTML Offline

Để phục vụ việc đọc cẩm nang giao dịch mọi lúc mọi nơi mà không cần kết nối mạng hay khởi chạy server web, hệ thống cung cấp 2 scripts Python tự động đóng gói toàn bộ Markdown thành file HTML một-file (nhúng toàn bộ CSS, font chữ và các sơ đồ hoạt họa):

```bash
# 1. Tạo bản đọc HTML cho Cẩm nang Price Action 2026 (14 chương)
python scripts/build_price_action_page.py
# ➔ Sinh ra: docs/trading-guide/price-action-playbook-2026.html

# 2. Tạo bản đọc HTML cho Cẩm nang Vest Markets 2026 (15 chương + FAQ)
python scripts/build_vest_guide_page.py
# ➔ Sinh ra: docs/trading-guide/vest-markets-guide-2026.html
```

Các file HTML sinh ra có dung lượng nhẹ, tự chứa toàn bộ tài nguyên (self-contained), có thể mở trực tiếp bằng trình duyệt trên máy tính hoặc điện thoại mà không cần internet.

---

## 4. Quản Lý Môi Trường Python bằng Pixi

Dự án sử dụng **Pixi** (`pixi.toml`) để quản lý các tác vụ nền và xử lý dữ liệu tin tức:

### Cấu hình `pixi.toml`
- **Workspace:** `chat-test`
- **Channel:** `conda-forge`
- **Python Version:** `>=3.13,<3.14`
- **Core Dependencies:**
  - `scrapling[all]`: Framework cào và phân tích web.
  - `trafilatura` & `googlenewsdecoder`: Trích xuất nội dung tin tức tài chính.
  - `fastembed` & `nltk`: Xử lý ngôn ngữ tự nhiên và trích xuất từ khóa.

### Lệnh Pixi Thường Dùng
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
docker build -t chat-lab:local .

# Chạy container với file môi trường .env.local
docker run --rm -p 3000:3000 --env-file .env.local chat-lab:local
```

### Progressive Web App (PWA)
Ứng dụng tích hợp Service Worker và hỗ trợ trải nghiệm offline. Người dùng có thể:
1. Sử dụng trình duyệt Chrome, Edge hoặc Safari truy cập `http://localhost:3000`.
2. Nhấn biểu tượng **Install / Cài đặt ứng dụng** trên thanh địa chỉ để cài đặt như một ứng dụng native trên máy tính (hỗ trợ phím tắt, cửa sổ riêng biệt không thanh công cụ).
