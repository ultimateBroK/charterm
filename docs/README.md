# Tài liệu Chat Lab · Research Desk

Bộ tài liệu cho **người dùng desk**, **người viết prompt**, và **developer**.

| Tài liệu | Đối tượng | Nội dung |
|----------|-----------|----------|
| **[DASHBOARD.md](./DASHBOARD.md)** | Product / desk | Routes, APIs, analyze presets, sessions/KZ NY, data sources, prefs |
| **[USER_GUIDE.md](./USER_GUIDE.md)** | Người dùng | Desk + chat: presets, Fib Auto, killzones, cách hỏi |
| **[PROMPT_EXAMPLES.md](./PROMPT_EXAMPLES.md)** | Mọi người | Tình huống + prompt copy-paste |
| **[FOREX_WORKFLOW.md](./FOREX_WORKFLOW.md)** | Power user / dev | Pipeline tool A–F, desk endpoints, anti-pattern |
| **[SPEC.md](./SPEC.md)** | Developer | Đặc tả tool, indicators AIO, kiến trúc, test · v1.3 |
| **[BRAND.md](./BRAND.md)** | Packaging | Logo presets + Docker |

Setup tổng: [../README.md](../README.md) · Reference Pine: [`../indi-pine/1.pine`](../indi-pine/1.pine)

---

## Luồng đọc gợi ý

```
Mở app lần đầu
    → DASHBOARD (IA + defaults XAUUSD + Analyze presets)
    → USER_GUIDE (desk chart + sessions + chat)

Copy prompt nhanh
    → PROMPT_EXAMPLES (ưu tiên XAUUSD / gold)

Compose tool chuẩn
    → FOREX_WORKFLOW

Sửa code / API desk / indicators
    → SPEC + DASHBOARD
    → indi-pine/1.pine (AIO reference)
```

## Nguyên tắc chung

1. **Giáo dục** — không phải tín hiệu broker.  
2. **Bám tool / desk API** — không bịa giá / FVG / tin.  
3. **Nói rõ symbol + TF + mục đích** — default product focus: **XAUUSD**.  
4. **Giờ hiển thị** — UTC và UTC+7 song song trên desk clocks / calendar.  
5. **Killzones ICT** — America/New_York (AIO); phiên FX market vẫn UTC.  
6. **Pivots desk** — Fibonacci + Auto timeframe; S/R pattern AIO.  
