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
- **Workspace:** `chat-test`
- **Channel:** `conda-forge`
- **Python Version:** `>=3.13,<3.14`
- **Core Dependencies:**
  - `scrapling[all]`: Framework cào dữ liệu web hiện đại.
  - `fastapi` & `uvicorn`: Web framework phục vụ local API servers.
  - `mineru[all]`: OCR engine nhận diện thông số lệnh MT4/MT5.
  - `trafilatura` & `googlenewsdecoder`: Trích xuất nội dung bài viết và giải mã link tin tức.
  - `fastembed` & `nltk`: Xử lý ngôn ngữ tự nhiên và vector embedding.
  - `graphifyy[mcp]`: Xây dựng đồ thị tri thức mã nguồn.

### Các Tasks Pixi Định nghĩa Sẵn
```bash
# 1. Cào tin tức thị trường tự động
pixi run fetch-news

# 2. Khởi động MinerU OCR server (cổng 8020)
pixi run mineru-server

# 3. Chạy script cào và xử lý bài viết Substack
pixi run scrape
```

### Sử dụng Script Cào Bài Viết Substack (`scripts/scrape_article.py`)
Script hỗ trợ tự động chuyển đổi bài viết từ Substack sang định dạng Markdown chuẩn của hệ thống Blog:
1. **Cào nội dung & Tải ảnh:** Tải đầy đủ văn bản và hình ảnh minh họa về thư mục `public/images/blog/<slug>/`.
2. **Làm phẳng ảnh PNG transparent (`flatten_transparent_png`):** Tự động phát hiện ảnh PNG có kênh alpha trong suốt và phủ nền trắng tinh khiết, giúp ảnh hiển thị rõ ràng trên cả Dark mode AMOLED và Light mode.
3. **Sinh file Markdown:** Xuất file bài viết sạch sẽ vào `data/articles/<slug>.md`.

```bash
# Cào bài viết trực tiếp từ URL Substack:
pixi run python scripts/scrape_article.py https://viettalk.substack.com/p/ten-bai-viet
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
