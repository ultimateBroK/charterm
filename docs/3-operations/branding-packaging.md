# Quản lý Brand, Đóng gói sản phẩm & Môi trường

Tài liệu hướng dẫn chọn Brand presets, sử dụng các công cụ CLI đóng gói sản phẩm, thiết lập môi trường Python bằng Pixi và triển khai ứng dụng bằng Docker / PWA.

---

## 1. Thương hiệu & Logo Presets (`Brand Presets`)

Dự án hỗ trợ 6 bộ nhận diện thương hiệu cá nhân trong `lib/brand/presets.ts`:

| Id | Tên hiển thị | Logo Mark | Màu chủ đạo | Phù hợp khi… |
|----|--------------|-----------|-------------|--------------|
| **`chat-lab`** (Default) | Chat Lab | `emerald-tile` | Emerald `#10b981` | Giữ giao diện hiện tại, đồng bộ hiệu ứng aurora |
| **`fx-desk`** | FX Desk | `candle-bar` (3 nến) | Teal / Cyan | Cảm giác giao diện trader chuyên nghiệp |
| **`gridline`** | Gridline | Monogram **GL** | Slate | Tối giản, monochrome |
| **`pulse-room`** | Pulse Room | `pulse-ring` | Violet | Tập trung vào yếu tố Session / Killzone |
| **`verdant`** | Verdant | `leaf-node` | Lime ➔ Emerald | Nhấn mạnh tính chất giáo dục / học tập |
| **`vertex-lab`** | Vertex Lab | `vertex` (kim cương) | Sky ➔ Indigo | Tập trung vào tính năng Multi-TF Confluence |

### Cách chọn Brand
Thêm tham số vào `.env.local`:
```bash
NEXT_PUBLIC_BRAND_ID=fx-desk
# DEFAULT_BRAND_ID=fx-desk   # fallback phía server
```

Liệt kê danh sách presets và xem brand đang active:
```bash
bun run package:brand
```

---

## 2. Các Lệnh Đóng gói & Kiểm tra CLI (`scripts/package-product.mts`)

```bash
# 1. Kiểm tra vệ sinh mã nguồn, brand active, model defaults và file hợp lệ
bun run package:check

# 2. Liệt kê thông tin các thương hiệu
bun run package:brand

# 3. Tạo bản build sản xuất & xuất file metadata `dist-meta/product.json`
bun run package:dist
```

---

## 3. Quản lý Môi trường Python bằng Pixi

Dự án tuân thủ quy chuẩn quản lý môi trường Python bằng **Pixi** (`pixi.toml`):

### Cấu hình `pixi.toml`
- Workspace: `chat-test`
- Channel: `conda-forge`
- Python: `>=3.14.6,<3.15`
- Dependency: `scrapling[all]` (cào dữ liệu tin tức web)

### Lệnh thực thi Python News Scraper
```bash
pixi run python scripts/fetch_forex_news.py
```

---

## 4. Triển khai Ứng dụng bằng Docker & PWA

### Chạy bằng Docker
```bash
# Build Docker image nội bộ
docker build -t chat-lab:local .

# Chạy container với file môi trường .env.local
docker run --rm -p 3000:3000 --env-file .env.local chat-lab:local
```

### Progressive Web App (PWA)
Ứng dụng tích hợp sẵn Service Worker (`components/pwa-register.tsx`) và hỗ trợ màn hình fallback offline (`app/offline`). Người dùng có thể:
1. Mở trình duyệt Chrome/Edge/Safari truy cập `http://localhost:3000`.
2. Bấm icon **Install / Cài đặt ứng dụng** trên thanh địa chỉ để cài đặt như native desktop app.
