# Tài liệu Chat Lab · Research Desk

Bộ tài liệu cho **người dùng desk**, **người viết prompt**, và **developer**.

| Tài liệu | Đối tượng | Nội dung |
|----------|-----------|----------|
| **[DASHBOARD.md](./DASHBOARD.md)** | Product / desk | Routes, APIs desk, sessions map, prefs, defaults |
| **[USER_GUIDE.md](./USER_GUIDE.md)** | Người dùng | Desk + chat: cách hỏi, đọc kết quả |
| **[PROMPT_EXAMPLES.md](./PROMPT_EXAMPLES.md)** | Mọi người | Tình huống + prompt copy-paste |
| **[FOREX_WORKFLOW.md](./FOREX_WORKFLOW.md)** | Power user / dev | Pipeline tool A–F, anti-pattern |
| **[SPEC.md](./SPEC.md)** | Developer | Đặc tả tool, kiến trúc, test |
| **[BRAND.md](./BRAND.md)** | Packaging | Logo presets + Docker |

Setup tổng: [../README.md](../README.md)

---

## Luồng đọc gợi ý

```
Mở app lần đầu
    → DASHBOARD (IA + defaults XAUUSD)
    → USER_GUIDE (desk + chat)

Copy prompt nhanh
    → PROMPT_EXAMPLES (ưu tiên XAUUSD / gold)

Compose tool chuẩn
    → FOREX_WORKFLOW

Sửa code / API desk
    → SPEC + DASHBOARD
```

## Nguyên tắc chung

1. **Giáo dục** — không phải tín hiệu broker.  
2. **Bám tool / desk API** — không bịa giá / FVG / tin.  
3. **Nói rõ symbol + TF + mục đích** — default product focus: **XAUUSD**.  
4. **Giờ hiển thị** — UTC và UTC+7 song song trên desk clocks / calendar.  
