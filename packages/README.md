# Thư viện dùng chung của Charterm

Ứng dụng dùng Bun workspace. Mỗi thư viện có API riêng trong `package.json`.
Khi phát triển, TypeScript trỏ đến mã nguồn qua `tsconfig.json` ở thư mục gốc.
Khi đóng gói, ứng dụng bên ngoài đọc JavaScript ESM và khai báo kiểu trong `dist`.

| Gói | Vai trò |
| --- | --- |
| [@auroragl/core](core/) | Chart engine, drawing và chuẩn hóa OHLC |
| [@auroragl/sessions](sessions/) | Lớp hiển thị phiên và khoảng nghỉ trên biểu đồ |
| [@auroragl/react](react/) | Component và hook tích hợp chart |
| [@auroragl/ui](ui/) | Toolbar tùy chọn và CSS cho chart |
| [@charterm/market-data](market-data/) | Nến, khung thời gian, mã giao dịch và lịch thị trường |
| [@charterm/risk](risk/) | Drawdown, giới hạn, mục tiêu và ngày giao dịch |
| [@charterm/analytics](analytics/) | Tổng hợp giao dịch, drawdown, PnL theo ngày và thống kê backtest |
| [@charterm/ui](trading-ui/) | Thanh giá SL/TP, định dạng giá và tiện ích CSS |
| [@charterm/streaming](streaming/) | Kết nối lại WebSocket và heartbeat |
| [@charterm/trading-time](trading-time/) | Định dạng và nhóm thời gian theo múi giờ |

## Dùng trong ứng dụng

```ts
import { getBucketTimes } from "@charterm/market-data";
import { calculateRisk } from "@charterm/risk";

const bar = getBucketTimes(Date.now(), "h4", "XAUUSD", "propr");
const risk = calculateRisk({
  account: { balance: 10000, equity: 9900 },
  rules: { firm: "custom", preset: "custom", initialBalance: 10000 },
});
```

Các đường dẫn cũ trong lib và components tiếp tục chuyển tiếp API để giữ tương thích.
Khi viết mã mới, ưu tiên import qua tên gói. Giữ adapter broker, truy cập cơ sở
dữ liệu và quyết định thực thi lệnh ở ứng dụng. Rust vẫn xử lý analytics native,
TypeScript cung cấp đường dự phòng cho trình duyệt.

Khi ghép nhiều nguồn dữ liệu, truyền nguồn vào `getCandle(symbol, timeframe, source)`.
Nếu bỏ qua nguồn và có nhiều nến cùng mã, cùng khung thời gian, hàm trả về `null`.
Với `calculateTradeOverview`, truyền thời gian theo mili giây và PnL đã trừ chi phí
để tránh tính phí hai lần.

## Build và kiểm tra

Chạy từ thư mục gốc.

```sh
bun install --frozen-lockfile
bun run packages:build
bun run typecheck
bun test ./packages/ scripts/workspace-packages.test.ts
```

Sáu gói @charterm được đặt private. Có thể thử dùng nội bộ bằng cách chạy
`bun pm pack --ignore-scripts` trong thư mục từng gói sau khi build. Cài các
gói phụ thuộc cùng phiên bản trong ứng dụng đích. Cả market-data và trading-time
đều cần @auroragl/core. Với UI, thêm thư mục src của gói vào danh sách quét Tailwind
và cung cấp các token màu, cỡ chữ của Charterm.

Khi tạo gói, khai báo exports, dependencies, alias ở tsconfig gốc, thứ tự build
trong scripts/build-packages.mts và manifest trong Dockerfile trước bước cài đặt.
Thêm test cho API công khai và kiểm tra cả bản đóng gói.

Khi cài .tgz bằng Bun ngoài workspace, trỏ phụ thuộc gián tiếp tới tệp cục bộ
qua `overrides` trong package.json của ứng dụng đích. Ví dụ với market-data,
đặt cả hai .tgz cùng cấp với package.json và gộp các mục sau.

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
