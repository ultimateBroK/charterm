# Brand & logo — lựa chọn cho dự án cá nhân (không thương mại)

Bộ preset giúp **đóng gói sản phẩm gọn** và **thử logo** trước khi chốt.
Không có ràng buộc thương mại; chọn theo vibe cá nhân.

## Cách chốt brand

```bash
# .env.local
NEXT_PUBLIC_BRAND_ID=chat-lab   # id trong bảng dưới
# DEFAULT_BRAND_ID=chat-lab     # optional server fallback

pnpm package:brand              # in danh sách + mark đang active
```

Code:

| File | Vai trò |
|------|---------|
| `lib/brand/presets.ts` | 6 preset (name, tagline, mark, màu) |
| `components/brand/product-logo.tsx` | Mark SVG + tên |
| `app/layout.tsx` | `metadata` theo brand active |
| `components/layout/app-shell.tsx` | Sidebar / mobile logo |

---

## Bảng so sánh nhanh

| Id | Tên | Mark | Màu chính | Phù hợp khi… |
|----|-----|------|-----------|--------------|
| **`chat-lab`** | Chat Lab | emerald-tile (ô gradient) | Emerald `#10b981` | Giữ UI hiện tại, ít đổi |
| **`fx-desk`** | FX Desk | candle-bar (3 nến) | Teal/cyan | Muốn cảm giác “desk trader” |
| **`gridline`** | Gridline | monogram **GL** | Slate | Tối giản, monochrome |
| **`pulse-room`** | Pulse Room | pulse-ring | Violet | Session / killzone energy |
| **`verdant`** | Verdant | leaf-node | Lime→emerald | Học tập / education-first |
| **`vertex-lab`** | Vertex Lab | vertex (kim cương) | Sky→indigo | Confluence / multi-TF |

Default product: **`chat-lab`**.

---

## Chi tiết từng lựa chọn (cân nhắc)

### 1. `chat-lab` — an toàn, đã quen

- **Logo:** ô bo góc gradient emerald (không icon phức tạp).
- **Pros:** khớp aurora background; không cần redesign copy.
- **Cons:** generic “lab” — ít cá tính nếu sau này share screenshot.
- **Chốt nếu:** bạn muốn ship packaging trước, brand sau.

### 2. `fx-desk` — desk cá nhân

- **Logo:** 3 thanh nến + wick.
- **Pros:** đọc được domain forex ngay; vẫn personal, không “broker brand”.
- **Cons:** hơi “trading app” — tránh nếu bạn muốn giấu domain trên public profile.
- **Chốt nếu:** tool chủ yếu là ICT/SMC + calendar.

### 3. `gridline` — tối giản

- **Logo:** monogram **GL** trên nền slate.
- **Pros:** dễ scale (favicon, avatar GitHub); không phụ thuộc metaphor nến.
- **Cons:** ít “wow”; cần font/weight ổn để monogram không mờ.
- **Chốt nếu:** bạn thích Notion/Linear-like quiet UI.

### 4. `pulse-room` — session energy

- **Logo:** chấm + 2 vòng pulse.
- **Pros:** gợi killzone / silver bullet / “room” cá nhân.
- **Cons:** tím lệch palette emerald hiện tại (nên đổi aurora sau nếu chốt).
- **Chốt nếu:** session timing là “câu chuyện” chính của lab.

### 5. `verdant` — học / growth

- **Logo:** lá / leaf-node.
- **Pros:** nhấn **giáo dục, không advice** — đúng disclaimer product.
- **Cons:** có thể trông “eco app” hơn “market lab”.
- **Chốt nếu:** bạn dùng lab để học ICT, không phải desk live.

### 6. `vertex-lab` — confluence kỹ thuật

- **Logo:** diamond / vertex.
- **Pros:** gợi multi-TF confluence, bias rõ; mark sắc, dễ nhận.
- **Cons:** hơi “startup AI” generic nếu không kèm wordmark.
- **Chốt nếu:** narrative = structure + confluence engine.

---

## Gợi ý quyết định (cá nhân, không thương mại)

```
Ưu tiên ổn định UI          → chat-lab
Ưu tiên domain forex rõ     → fx-desk
Ưu tiên quiet / monogram    → gridline
Ưu tiên session story       → pulse-room
Ưu tiên education tone      → verdant
Ưu tiên confluence tech     → vertex-lab
```

Có thể **giữ `chat-lab` làm runtime default**, thử brand khác chỉ bằng env, không fork repo.

---

## Model packaging (đi kèm brand)

Product default (đã wire trong code):

| Knob | Default |
|------|---------|
| Model | `deepseek-v4-flash` |
| Thinking | **ON** (tắt bằng Settings hoặc `DEEPSEEK_THINKING=disabled`) |
| `reasoningEffort` | **`max`** (`DEEPSEEK_REASONING_EFFORT`) |

```bash
pnpm package:check   # brand + model + paths
pnpm package:dist    # build + dist-meta/product.json
docker build -t chat-lab:local .
```

---

## Bước tiếp (khi đã chọn)

1. Set `NEXT_PUBLIC_BRAND_ID` trong `.env.local`.
2. (Tuỳ chọn) Export SVG mark ra `public/logo.svg` / favicon — hiện mark là React SVG inline.
3. Nếu mark lệch palette: chỉnh `EmeraldAurora` colorStops trong `app-shell` cho khớp accent.
4. Không cần trademark search cho use cá nhân; **nếu sau này public commercial** thì review tên (`FX Desk`, v.v.) cẩn thận hơn.
