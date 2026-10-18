# Acceptance Gates: Pure Price Action Migration

## Gate 1: No Lagging Indicators in Factor Scoring
CHECK: bun test lib/desk/interpret-confluence.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (1 pass, 0 fail)

## Gate 2: Candlestick Anatomy & Displacement Evaluation Pass
CHECK: bun test lib/forex/price-action.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (18 pass, 0 fail)

## Gate 3: 9-Point A+ Scorecard & Sizing Pass
CHECK: bun test lib/forex/price-action-scorecard.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (5 pass, 0 fail)

## Gate 4: Desk Test Suite Integrity
CHECK: bun test lib/desk/
EXPECT: 0 fail
STATUS: VERIFIED PASS (167 pass, 0 fail)

## Gate 5: TypeScript Compilation Zero Error
CHECK: bun x tsc --noEmit
EXPECT: 0 fail
STATUS: VERIFIED PASS (exit code 0, 0 errors)

## Gate 6: Zero Lagging-Indicator Code Identifiers
CHECK: grep -rnE "computeClassicPack|computeEmaPack|computeVwapPack|computeDivergences|BollingerBands|rsiMatch|emaAlignment|priceVsEma|DeskEmaOverlay|classicOverlay|indicators\.classic|indicators\.ema" lib components app toolkit --include="*.ts" --include="*.tsx" | grep -v "\.test\." | grep -v "^components/mt5/"
EXPECT: 0 lines
STATUS: VERIFIED PASS (0 lines)
NOTE: copy cấm đoán (TRADER_PLAYBOOK, system-trading "Vứt bỏ RSI/MACD…") và markdown-sanitizer được phép nhắc tên chỉ báo.
NOTE: `components/mt5/` nằm ngoài phạm vi gate — `trading-overview-card.tsx` vẽ MA/EMA/Bollinger trên **đường cong lợi nhuận tích luỹ của tài khoản** (phân tích hiệu suất), không phải biểu đồ giá thị trường. User ruling 2026-10-18: giữ nguyên, không xoá.

## Gate 7: Forecast Engine Removed
CHECK: ls lib/desk/forecast.ts lib/tools/forex-forecast.ts lib/forex/indicators/kalman.ts lib/forex/indicators/auto-regression.ts lib/forex/indicators/hybrid-forecast.ts 2>&1
EXPECT: "No such file" cho cả 5
STATUS: VERIFIED PASS (5/5 "No such file or directory")

## Gate 8: Full Suite Integrity
CHECK: bun test
EXPECT: 0 fail
STATUS: VERIFIED PASS (831 pass, 0 fail — 81 files)

## Gate 9: TypeScript + Build Zero Error
CHECK: bun x tsc --noEmit && bun run build
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0; vite "✓ built in 675ms")
