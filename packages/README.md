[Home](../README.md) / [Docs Index](../docs/README.md) / **Packages**

# Thư viện dùng chung của Charterm

<p>
  <code>Bun Workspaces</code>
  <code>4 @auroragl/* Packages</code>
  <code>6 @charterm/* Packages</code>
  <code>ESM + .d.ts</code>
</p>

Trong lúc phát triển, TypeScript trỏ thẳng tới mã nguồn qua `tsconfig.json` ở thư mục gốc. Khi đóng gói, ứng dụng ngoài đọc JavaScript ESM và file khai báo kiểu trong `dist/`.

---

## Danh mục gói

| Gói | Nhóm | Vai trò |
| --- | :---: | --- |
| [@auroragl/core](core/) | AuroraGL | Chart engine WebGL2/Canvas 2D, drawing và chuẩn hóa OHLC |
| [@auroragl/sessions](sessions/) | AuroraGL | Lớp hiển thị phiên giao dịch và khoảng nghỉ trên biểu đồ |
| [@auroragl/react](react/) | AuroraGL | Component React và hook tích hợp chart |
| [@auroragl/ui](ui/) | AuroraGL | Toolbar tùy chọn và CSS token cho chart |
| [@charterm/market-data](market-data/README.md) | Charterm | Nến, khung thời gian, mã giao dịch và lịch thị trường |
| [@charterm/risk](risk/README.md) | Charterm | Drawdown, giới hạn, mục tiêu và ngày giao dịch |
| [@charterm/analytics](analytics/README.md) | Charterm | Tổng hợp giao dịch, drawdown, PnL ngày và thống kê backtest |
| [@charterm/ui](trading-ui/README.md) | Charterm | Thanh giá SL/TP, định dạng giá và tiện ích CSS |
| [@charterm/streaming](streaming/README.md) | Charterm | Kết nối lại WebSocket và heartbeat |
| [@charterm/trading-time](trading-time/README.md) | Charterm | Định dạng và nhóm thời gian theo múi giờ |

---

## Tích hợp biểu đồ AuroraGL

| Gói | Điểm bắt đầu | Trách nhiệm của ứng dụng |
| --- | --- | --- |
| [Core](core/src/index.ts) | `@auroragl/core` (`/drawings`, `/engine`, `/utils/time-ohlc`) | Chuẩn hóa nguồn nến, chọn theme và quản lý vòng đời chart |
| [Sessions](sessions/src/index.ts) | `createSessionLayerPlugin`, `renderSessionBox` | Cấp lịch và khoảng thời gian của từng phiên |
| [React](react/src/index.ts) | `AuroraChart`, `useAuroraChartController`, interaction hooks | Truyền dữ liệu, kích thước và callback từ component cha |
| [UI](ui/src/index.ts) | `AuroraToolbar`, `@auroragl/ui/tokens.css` | Nạp CSS và gắn toolbar vào chart |

Bắt đầu với `@auroragl/react` nếu bạn cần nhúng biểu đồ vào ứng dụng React. Xem [sơ đồ hệ thống](../docs/2-architecture/system-spec.md) để phân biệt phần host Charterm với API dùng chung, và kiểm tra trường `exports` trong từng `package.json` trước khi import subpath.

---

## Dùng nhanh trong ứng dụng

```ts
import { getBucketTimes } from "@charterm/market-data";
import { calculateRisk } from "@charterm/risk";

const bar = getBucketTimes(Date.now(), "h4", "XAUUSD", "propr");
const risk = calculateRisk({
  account: { balance: 10000, equity: 9900 },
  rules: { firm: "custom", preset: "custom", initialBalance: 10000 },
});
```

> [!NOTE]
> Các đường dẫn cũ trong `lib/` và `components/` vẫn re-export để giữ tương thích. Khi viết code mới, ưu tiên import theo tên gói; giữ adapter broker, SQLite và logic thực thi lệnh ở ứng dụng chủ. Rust xử lý analytics native, còn TypeScript đóng vai trò dự phòng cho trình duyệt.

- Khi ghép nhiều nguồn dữ liệu, truyền `source` vào `getCandle(symbol, timeframe, source)` (bỏ qua khi có nhiều nến trùng sẽ trả về `null`).
- Với `calculateTradeOverview`, truyền thời gian theo **mili giây** và PnL **đã trừ chi phí** để tránh tính phí hai lần.

---

## Build, kiểm tra & đóng gói thử

```sh
bun install --frozen-lockfile
bun run packages:build
bun run typecheck
bun test ./packages/ scripts/workspace-packages.test.ts
```

Sáu gói `@charterm/*` đang đặt `private`. Để thử nghiệm bên ngoài workspace, chạy `bun pm pack --ignore-scripts` trong từng gói sau khi build rồi cài cùng phiên bản các gói phụ thuộc (`market-data` và `trading-time` đều cần `@auroragl/core`; với `@charterm/ui`, thêm thư mục `src` vào danh sách quét Tailwind và nạp token màu/chữ của Charterm).

<details>
<summary><strong>Ví dụ <code>overrides</code> khi cài file <code>.tgz</code> bằng Bun ngoài workspace</strong></summary>

Đặt các file `.tgz` cùng cấp với `package.json` của ứng dụng đích và gộp cấu hình:

```json
{
  "dependencies": {
    "@auroragl/core": "./auroragl-core-0.1.0.tgz",
    "@charterm/market-data": "./charterm-market-data-0.1.0.tgz"
  },
  "overrides": {
    "@auroragl/core": "file:./auroragl-core-0.1.0.tgz"
  }
}
```

Khi thêm gói mới: khai báo `exports`, `dependencies`, path alias ở `tsconfig.json` gốc, thứ tự build trong `scripts/build-packages.mts`, manifest trong `Dockerfile` trước bước install, và thêm test cho public API cùng bản đóng gói.

</details>
