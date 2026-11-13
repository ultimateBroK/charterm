#!/usr/bin/env python3
"""Build docs/trading-guide/macro-redesign-2026.html from the sibling markdown.

The markdown is the single source of truth; this builder only adds the reading
chrome (theme tokens copied from app/globals.css dark block), a sticky TOC and
the layout mockups (hand-built HTML, kept here so the generated page is never
edited by hand).

    python3 scripts/build_macro_redesign_page.py
"""

from __future__ import annotations

import html
import re
from collections.abc import Mapping, Sequence
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MD = ROOT / "docs" / "trading-guide" / "macro-redesign-2026.md"
OUT = MD.with_suffix(".html")

# --------------------------------------------------------------------------- #
# markdown → html (small, line based; enough for this document)
# --------------------------------------------------------------------------- #

INLINE_RE = re.compile(r"`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)")


def inline(text: str) -> str:
    out: list[str] = []
    pos = 0
    for m in INLINE_RE.finditer(text):
        out.append(html.escape(text[pos : m.start()]))
        code, bold, label, href = m.groups()
        if code is not None:
            out.append(f"<code>{html.escape(code)}</code>")
        elif bold is not None:
            out.append(f"<strong>{html.escape(bold)}</strong>")
        else:
            out.append(f'<a href="{html.escape(href)}">{html.escape(label)}</a>')
        pos = m.end()
    out.append(html.escape(text[pos:]))
    return "".join(out)


def slug(text: str) -> str:
    text = re.sub(r"[^\w\s-]", "", text, flags=re.UNICODE).strip().lower()
    return re.sub(r"[\s]+", "-", text)


def convert(md: str) -> tuple[str, list[tuple[int, str, str]]]:
    lines = md.splitlines()
    body: list[str] = []
    toc: list[tuple[int, str, str]] = []
    i = 0
    in_list: str | None = None

    def close_list() -> None:
        nonlocal in_list
        if in_list:
            body.append(f"</{in_list}>")
            in_list = None

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if stripped.startswith("```"):
            close_list()
            lang = stripped[3:].strip() or "text"
            i += 1
            buf: list[str] = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i])
                i += 1
            i += 1
            body.append(
                f'<pre class="code" data-lang="{html.escape(lang)}"><code>'
                + html.escape("\n".join(buf))
                + "</code></pre>"
            )
            continue

        if not stripped:
            close_list()
            i += 1
            continue

        if stripped.startswith("---") and set(stripped) == {"-"}:
            close_list()
            body.append("<hr />")
            i += 1
            continue

        m = re.match(r"^(#{1,4})\s+(.*)$", stripped)
        if m:
            close_list()
            level = len(m.group(1))
            text = m.group(2)
            anchor = slug(text)
            toc.append((level, text, anchor))
            body.append(f'<h{level} id="{anchor}">{inline(text)}</h{level}>')
            i += 1
            continue

        if stripped.startswith(">"):
            close_list()
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip().lstrip(">").strip())
                i += 1
            body.append(f'<blockquote>{"<br />".join(inline(b) for b in buf if b)}</blockquote>')
            continue

        if stripped.startswith("|"):
            close_list()
            rows: list[str] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(lines[i].strip())
                i += 1
            table = ['<div class="tablewrap"><table>']
            header = [c.strip() for c in rows[0].strip("|").split("|")]
            table.append("<thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in header) + "</tr></thead><tbody>")
            for row in rows[2:]:
                cells = [c.strip() for c in row.strip("|").split("|")]
                table.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in cells) + "</tr>")
            table.append("</tbody></table></div>")
            body.append("".join(table))
            continue

        m = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if m:
            if in_list != "ol":
                close_list()
                body.append("<ol>")
                in_list = "ol"
            body.append(f"<li>{inline(m.group(2))}</li>")
            i += 1
            continue

        if stripped.startswith("- "):
            item = stripped[2:]
            if in_list != "ul":
                close_list()
                body.append('<ul class="checklist">' if item.startswith("[ ]") else "<ul>")
                in_list = "ul"
            if item.startswith("[ ]"):
                body.append(f'<li class="todo">{inline(item[3:].strip())}</li>')
            else:
                body.append(f"<li>{inline(item)}</li>")
            i += 1
            continue

        close_list()
        buf = [stripped]
        i += 1
        while i < len(lines):
            nxt = lines[i].strip()
            if (not nxt) or nxt[0] in "#|>-" or re.match(r"^\d+\.\s", nxt) or nxt.startswith("```"):
                break
            buf.append(nxt)
            i += 1
        body.append(f"<p>{inline(' '.join(buf))}</p>")

    close_list()
    return "\n".join(body), toc


# --------------------------------------------------------------------------- #
# mockups — layout faithful to the spec, sample data (không phải số live)
# --------------------------------------------------------------------------- #

HOURS = [f"{h:02d}" for h in range(0, 25, 3)]


def lane_bars(
    items: Sequence[tuple[str, float | int, float | int]], cls: str, rows: Mapping[int, float | int] | None = None
) -> str:
    """Draw windows on a 24h track. `rows` maps an item index to a vertical band
    (0 = upper half, 1 = lower half) so wrap-around windows never collide."""
    out = []
    for idx, (label, start, end) in enumerate(items):
        left = start / 24 * 100
        width = max(1.6, (end - start) / 24 * 100)
        row = (rows or {}).get(idx, 0)
        text = label if width >= 7 else ""
        out.append(
            f'<span class="bar {cls} r{row}" style="left:{left:.2f}%;width:{width:.2f}%">{text}</span>'
        )
    return "".join(out)


def tick_marks() -> str:
    return "".join(f'<span style="left:{h / 24 * 100:.2f}%">{h:02d}</span>' for h in range(0, 25, 3))


SESSIONS = [
    ("Sydney", 4, 13),
    ("Tokyo", 7, 16),
    ("London", 14, 23),
    ("New York", 20, 24),
]
KILLZONES = [
    ("Asia", 2, 5),
    ("London Open", 14, 17),
    ("NY AM", 19.5, 22),
    ("NY Lunch", 0, 1),
    ("NY PM", 0.5, 3),
    ("London Close", 23, 24),
]

NOW_PCT = 20.5 / 24 * 100

CAL_ROWS = [
    ("20:30", "13:30", "high", "USD", "Core CPI m/m", "0.3%", "0.4%", "up"),
    ("20:30", "13:30", "high", "USD", "CPI m/m", "0.4%", "0.4%", "flat"),
    ("21:45", "14:45", "med", "CAD", "BOC Gov Macklem Speaks", "—", "—", "none"),
    ("22:00", "15:00", "med", "USD", "ISM Services PMI", "52.1", "51.4", "down"),
    ("23:30", "16:30", "low", "GBP", "BoE Gov Bailey Speaks", "—", "—", "none"),
    ("02:00", "19:00", "med", "EUR", "ECB President Lagarde Speaks", "—", "—", "none"),
]

MATRIX = [
    ("EURUSD", [1.00, 0.84, -0.43, 0.34]),
    ("GBPUSD", [0.84, 1.00, -0.43, 0.34]),
    ("USDJPY", [-0.43, -0.43, 1.00, -0.21]),
    ("XAUUSD", [0.34, 0.34, -0.21, 1.00]),
]


def sessions_screen() -> str:
    # early-morning windows are pushed to the lower band so morning labels never collide
    kz_rows = {i: 1 for i, (_, s, _) in enumerate(KILLZONES) if s < 6}
    kz_rows[5] = 1  # London Close wraps past midnight
    lanes = [
        ("PHIÊN", lane_bars(SESSIONS, "session"), ""),
        ("KILLZONE", lane_bars(KILLZONES, "killzone", kz_rows), "tall"),
        (
            "MACRO ICT",
            "".join(
                f'<span class="macro" style="left:{p / 24 * 100:.2f}%"></span>'
                for p in (2.5, 8, 14.5, 20.5, 23.5)
            ),
            "",
        ),
        (
            "TIN",
            "".join(
                f'<span class="pin" style="left:{p / 24 * 100:.2f}%"></span>'
                for p in (13.5, 20.5, 22.25)
            ),
            "",
        ),
    ]
    lane_html = "".join(
        f'<div class="lane"><span class="lanelabel">{name}</span>'
        f'<div class="track {extra}">{bars}<span class="now" style="left:{NOW_PCT:.2f}%"></span></div></div>'
        for name, bars, extra in lanes
    )
    return f"""
<div class="screen">
  <div class="stabs"><span class="crumb">Charterm / Macro</span>
    <span class="tab on">Phiên ICT</span><span class="tab">Lịch tin đỏ</span><span class="tab">Tương quan</span>
    <span class="grow"></span><span class="iconbtn">⌘K</span></div>
  <div class="strip">
    <span class="clock">20:45:12 <em>UTC+7</em></span><span class="clock2">13:45:12 <em>UTC</em></span>
    <span class="chip ok">● Desk Open</span>
    <span class="chip">New York · NY Lunch</span>
    <span class="chip warn">⚠ Core CPI còn 2h 15m</span>
    <span class="grow"></span><span class="btn">⟳ Làm mới</span><span class="btn ghost">Chat</span>
  </div>
  <div class="body two">
    <section class="card hero">
      <header><h4>Bản đồ 24 giờ</h4><span class="sub">trục UTC+7 · 4 lane · 1 con trỏ "bây giờ"</span>
        <span class="grow"></span><span class="btn tiny">7 ngày</span></header>
      <div class="axes">{tick_marks()}</div>
      {lane_html}
      <div class="thumbruler"><span>00</span><span>03</span><span>06</span><span>09</span><span>12</span><span>15</span><span>18</span><span>21</span><span>24</span></div>
      <div class="lane-foot">
        <span><b>2</b> phiên mở</span><span class="sep">·</span>
        <span>LDN–NY overlap <b>2h 30m</b></span><span class="sep">·</span>
        <span><b>3</b> tin hôm nay (<b class="bear">2 high</b>)</span>
      </div>
    </section>
    <aside class="card rail">
      <header><h4>Tiếp theo</h4></header>
      <div class="nowrow"><span class="dot ok"></span><div><b>New York</b><small>còn 4h 14m · 20:00–05:00 UTC+7</small></div></div>
      <div class="nextrow"><span class="dot warn"></span><div><b>NY PM Silver Bullet</b><small>còn 1h 14m · 02:00–03:00 UTC+7</small></div></div>
      <div class="nextrow"><span class="dot"></span><div><b>London Close</b><small>còn 2h 30m</small></div></div>
      <div class="advice">NY Lunch — thanh khoản mỏng, tránh phá vỡ giả.</div>
    </aside>
  </div>
</div>"""


def calendar_screen() -> str:
    days = [
        ("T2", "10", "3"), ("T3", "11", "5"), ("T4", "12", "7"),
        ("T5", "13", "9"), ("T6", "14", "2"), ("T7", "15", "–"), ("CN", "16", "–"),
    ]
    day_html = "".join(
        f'<span class="day{" today" if d[0] == "T5" else ""}"><b>{d[0]}</b>{d[1]}'
        f'<i class="cnt">{d[2]}</i></span>'
        for d in days
    )
    arrows = {"up": " ▲", "down": " ▼", "flat": "", "none": ""}
    rows = "".join(
        f'<div class="row"><span class="t">{t7}<em>{tu}</em></span>'
        f'<span class="ev"><i class="imp {imp}"></i><b>{ccy}</b> {name}</span>'
        f'<span class="num">{fc}</span>'
        f'<span class="num{" up" if arrow == "up" else ""}">{ac}{arrows[arrow]}</span>'
        f'<span class="ai">◉</span></div>'
        for t7, tu, imp, ccy, name, fc, ac, arrow in CAL_ROWS
    )
    return f"""
<div class="screen">
  <div class="stabs"><span class="crumb">Charterm / Macro</span>
    <span class="tab">Phiên ICT</span><span class="tab on">Lịch tin đỏ</span><span class="tab">Tương quan</span>
    <span class="grow"></span><span class="iconbtn">⌘K</span></div>
  <div class="strip">
    <span class="clock">20:45:12 <em>UTC+7</em></span><span class="clock2">13:45:12 <em>UTC</em></span>
    <span class="chip ok">● Desk Open</span><span class="chip">New York · NY Lunch</span>
    <span class="chip warn">⚠ Core CPI còn 2h 15m</span><span class="grow"></span>
    <span class="btn">⟳ Làm mới</span><span class="btn ghost">Chat</span>
  </div>
  <div class="filterbar">
    <span class="seg on">Hôm nay</span><span class="seg">Mai</span><span class="seg">High</span><span class="seg">Tuần</span>
    <span class="divider"></span>
    <span class="mini">Impact</span><span class="chip-sm">Low</span><span class="chip-sm on">Med</span><span class="chip-sm danger">High</span>
    <span class="divider"></span>
    <span class="mini">Tiền tệ</span><span class="chip-sm on">USD</span><span class="chip-sm on">EUR</span><span class="chip-sm on">GBP</span><span class="chip-sm on">JPY</span>
    <span class="grow"></span><span class="mini">11 tin · 3 high</span>
  </div>
  <div class="weekrow">{day_html}</div>
  <div class="card table">
    <div class="thead"><span>Giờ (UTC+7 / UTC)</span><span>Sự kiện</span><span class="r">Dự báo</span><span class="r">Thực tế</span><span class="r">AI</span></div>
    <div class="collapsed">▸ 12 tin đã qua (T2 10 – T4 12)</div>
    <div class="nowline"><span>BÂY GIỜ</span></div>
    <div class="rows">{rows}</div>
  </div>
</div>"""


def correlation_screen() -> str:
    head = "".join(f"<th>{s}</th>" for s, _ in MATRIX)
    body = ""
    for row_idx, (name, vals) in enumerate(MATRIX):
        cells = ""
        for col_idx, v in enumerate(vals):
            cls = "unit" if col_idx == row_idx else ("pos" if v > 0 else "neg")
            sign = "+" if v > 0 else ("−" if v < 0 else "")
            display = "1.00" if abs(v - 1.0) < 1e-9 else f"{sign}{abs(v):.2f}"
            cells += f'<td class="{cls}">{display}</td>'
        body += f'<tr><th>{name}</th>{cells}</tr>'
    return f"""
<div class="screen">
  <div class="stabs"><span class="crumb">Charterm / Macro</span>
    <span class="tab">Phiên ICT</span><span class="tab">Lịch tin đỏ</span><span class="tab on">Tương quan</span>
    <span class="grow"></span><span class="iconbtn">⌘K</span></div>
  <div class="strip">
    <span class="clock">20:45:12 <em>UTC+7</em></span><span class="clock2">13:45:12 <em>UTC</em></span>
    <span class="chip ok">● Desk Open</span><span class="chip">New York · NY Lunch</span>
    <span class="chip warn">⚠ Core CPI còn 2h 15m</span><span class="grow"></span>
    <span class="btn">⟳ Làm mới</span><span class="btn ghost">Chat</span>
  </div>
  <div class="filterbar">
    <span class="mini">Rổ</span><span class="chip-sm on">Core 4</span><span class="chip-sm">G7+Gold</span>
    <span class="chip-sm">Majors</span><span class="chip-sm">Vàng</span><span class="chip-sm">JPY</span>
    <span class="divider"></span><span class="mini">TF</span>
    <span class="chip-sm mono">M5</span><span class="chip-sm mono">M15</span><span class="chip-sm on mono">H1</span>
    <span class="chip-sm mono">H2</span><span class="chip-sm mono">H4</span><span class="chip-sm mono">D1</span>
    <span class="divider"></span><span class="mini">30 ngày ▾</span>
    <span class="grow"></span><span class="btn tiny">Chọn cặp · 4/6</span>
  </div>
  <div class="body two">
    <section class="card hero">
      <header><h4>Ma trận tương quan</h4><span class="sub">Pearson · log-return · H1 · 30 ngày</span></header>
      <table class="matrix"><thead><tr><th></th>{head}</tr></thead><tbody>{body}</tbody></table>
      <div class="foot">12/15 cặp · cập nhật 12s trước</div>
    </section>
    <aside class="card rail">
      <header><h4>EURUSD ↔ GBPUSD</h4></header>
      <div class="bigval">+0.84</div>
      <div class="bigsub">tương quan thuận mạnh · 30 ngày · H1</div>
      <div class="spark">▁▂▃▅▆▇▆▅▆▇█▇</div>
      <div class="advice">Mua cả hai = gấp đôi rủi ro vị thế.</div>
      <div class="rankhead">Xếp hạng |r|</div>
      <div class="rank"><span>+0.84</span><b>GBPUSD</b><i style="width:84%"></i></div>
      <div class="rank"><span>+0.34</span><b>XAUUSD</b><i style="width:34%"></i></div>
      <div class="rank"><span>−0.43</span><b>USDJPY</b><i class="neg" style="width:43%"></i></div>
    </aside>
  </div>
</div>"""


MOCKUPS = f"""
<section class="mockups">
  <h2>Bản dựng hình bố cục đề xuất</h2>
  <p class="note">Dữ liệu mẫu, không phải số live. Khung 1120 px, thang chữ và token lấy đúng
  từ <code>app/globals.css</code> (dark · AMOLED). Mục đích: so hình, không phải so màu pixel.</p>
  <h3>1 · Tab Sessions — một trục 24 giờ, một rail 3 dòng</h3>
  {sessions_screen()}
  <h3>2 · Tab Calendar — một hàng lọc, bảng 5 cột, nhóm đã qua gập lại</h3>
  {calendar_screen()}
  <h3>3 · Tab Correlation — ma trận là hero, rail chỉ còn một cặp</h3>
  {correlation_screen()}
</section>

<section class="legend">
  <h2>Thang chữ &amp; hợp đồng màu</h2>
  <div class="legendgrid">
    <div class="lg">
      <h4>Thang chữ</h4>
      <div class="type"><span class="t1">20</span><span class="tcap">số liệu · mono tabular</span></div>
      <div class="type"><span class="t2">13</span><span class="tcap">nội dung</span></div>
      <div class="type"><span class="t3">11</span><span class="tcap">nhãn / meta · sàn tuyệt đối</span></div>
      <div class="type"><span class="tx">8–10.5</span><span class="tcap">bị cấm · 205 chỗ phải nâng</span></div>
    </div>
    <div class="lg">
      <h4>Màu</h4>
      <div class="sw"><i style="background:oklch(0.78 0.145 160)"></i><b>primary</b><span>chọn · đang mở · hành động</span></div>
      <div class="sw"><i style="background:oklch(0.75 0.155 158)"></i><b>bull</b><span>r &gt; 0 · actual tốt hơn</span></div>
      <div class="sw"><i style="background:oklch(0.68 0.205 24)"></i><b>bear</b><span>r &lt; 0 · impact HIGH</span></div>
      <div class="sw"><i style="background:oklch(0.78 0.145 74)"></i><b>warn</b><span>tin 15–60 phút</span></div>
      <div class="sw"><i style="background:oklch(0.74 0.125 235)"></i><b>info</b><span>metadata trung tính</span></div>
      <div class="sw warnrow"><i style="background:oklch(0.78 0.145 160)"></i><i style="background:oklch(0.75 0.155 158)"></i>
        <b>primary ≈ bull</b><span>lệch 2° hue → phân biệt bằng hình thức (fill vs outline)</span></div>
    </div>
  </div>
</section>
"""

CSS = """
:root{
  --bg: oklch(0 0 0); --fg: oklch(0.96 0.004 250); --card: oklch(0.068 0.003 250);
  --muted: oklch(0.095 0.004 250); --dim: oklch(0.72 0.01 250);
  --line: oklch(1 0 0 / 0.12); --hair: oklch(1 0 0 / 0.07);
  --primary: oklch(0.78 0.145 160); --bull: oklch(0.75 0.155 158);
  --bear: oklch(0.68 0.205 24); --warn: oklch(0.78 0.145 74); --info: oklch(0.74 0.125 235);
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);
  font:14px/1.65 "Geist","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;
  -webkit-font-smoothing:antialiased}
.layout{display:grid;grid-template-columns:280px minmax(0,1fr);gap:0;max-width:1440px;margin:0 auto}
nav.toc{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;
  padding:28px 20px;border-right:1px solid var(--hair);font-size:12.5px}
nav.toc strong{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;
  color:var(--dim);margin:0 0 12px}
nav.toc a{display:block;color:var(--dim);text-decoration:none;padding:3px 0 3px 10px;
  border-left:1px solid transparent;line-height:1.45}
nav.toc a:hover{color:var(--fg);border-left-color:var(--primary)}
nav.toc a.l3{padding-left:22px;font-size:11.5px}
main{padding:40px 48px 120px;min-width:0}
h1{font-size:30px;line-height:1.2;letter-spacing:-.02em;margin:0 0 18px}
h2{font-size:20px;letter-spacing:-.01em;margin:44px 0 14px;padding-top:18px;border-top:1px solid var(--hair)}
h3{font-size:15px;margin:28px 0 10px;color:var(--fg)}
h4{font-size:13px;margin:0}
p{color:oklch(0.88 0.006 250);margin:0 0 12px}
a{color:var(--primary)}
code{font-family:"Geist Mono","JetBrains Mono",ui-monospace,monospace;font-size:.86em;
  background:oklch(1 0 0 / 0.06);border:1px solid var(--hair);border-radius:4px;padding:1px 4px}
blockquote{margin:16px 0;padding:12px 16px;border-left:2px solid var(--primary);
  background:oklch(0.78 0.145 160 / 0.05);border-radius:0 8px 8px 0;font-size:13px;color:oklch(0.86 0.01 250)}
blockquote p{margin:4px 0}
hr{border:0;border-top:1px solid var(--hair);margin:28px 0}
ul,ol{padding-left:20px;margin:0 0 14px}
li{margin:4px 0;color:oklch(0.88 0.006 250)}
ul.checklist{list-style:none;padding-left:2px}
ul.checklist li::before{content:"☐";color:var(--dim);margin-right:8px;font-size:11px}
pre.code{background:oklch(0.04 0.003 250);border:1px solid var(--hair);border-radius:10px;
  padding:14px 16px;overflow:auto;font-size:12px;line-height:1.5}
pre.code code{background:none;border:0;padding:0;font-size:12px;color:oklch(0.82 0.02 160)}
.tablewrap{overflow-x:auto;margin:0 0 18px;border:1px solid var(--hair);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:12.5px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--hair);vertical-align:top}
thead th{background:oklch(1 0 0 / 0.04);font-size:10.5px;text-transform:uppercase;
  letter-spacing:.08em;color:var(--dim);font-weight:600;white-space:nowrap}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover{background:oklch(1 0 0 / 0.025)}

/* ---------------- mockups ---------------- */
.mockups{margin-top:56px}
.mockups .note{font-size:12px;color:var(--dim)}
.screen{margin:0 0 34px;width:1120px;max-width:100%;border:1px solid var(--line);border-radius:12px;
  overflow:hidden;background:var(--bg);font-size:11px}
.stabs{display:flex;align-items:center;gap:6px;height:36px;padding:0 10px;border-bottom:1px solid var(--hair)}
.crumb{color:var(--dim);font-size:11px}
.tab{padding:4px 10px;border-radius:7px;color:var(--dim);font-size:11.5px}
.tab.on{background:oklch(1 0 0 / 0.07);color:var(--fg);font-weight:600}
.iconbtn{color:var(--dim);font-size:10px;border:1px solid var(--hair);border-radius:6px;padding:3px 6px}
.grow{flex:1}
.strip{display:flex;align-items:center;gap:8px;height:44px;padding:0 12px;border-bottom:1px solid var(--hair)}
.clock{font-family:"Geist Mono",ui-monospace,monospace;font-size:16px;font-weight:700;letter-spacing:-.02em}
.clock em{font-style:normal;font-size:10px;color:var(--dim);font-weight:500;margin-left:3px}
.clock2{font-family:"Geist Mono",ui-monospace,monospace;font-size:11px;color:var(--dim)}
.clock2 em{font-style:normal;font-size:9.5px;opacity:.75;margin-left:2px}
.chip{border:1px solid var(--hair);border-radius:6px;padding:3px 8px;color:var(--dim);font-size:11px;white-space:nowrap}
.chip.ok{border-color:oklch(0.75 0.155 158 / .4);background:oklch(0.75 0.155 158 / .1);color:var(--bull);font-weight:600}
.chip.warn{border-color:oklch(0.78 0.145 74 / .4);background:oklch(0.78 0.145 74 / .1);color:var(--warn);font-weight:600}
.btn{border:1px solid var(--hair);border-radius:7px;padding:4px 10px;font-size:11px;color:var(--fg)}
.btn.ghost{background:oklch(1 0 0 / .05)}
.btn.tiny{padding:2px 8px;font-size:10.5px;color:var(--dim)}
.body.two{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:8px;padding:8px}
.card{border:1px solid var(--line);border-radius:10px;background:var(--card)}
.card>header{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--hair)}
.card>header h4{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--dim);font-weight:600}
.card>header .sub{font-size:10.5px;color:oklch(0.72 0.01 250 / .7)}
.card.hero{padding-bottom:10px;display:flex;flex-direction:column}
.axes{position:relative;height:14px;margin:10px 12px 0 74px;border-bottom:1px solid var(--hair)}
.axes span{position:absolute;top:0;font-size:9.5px;color:oklch(0.72 0.01 250 / .55);transform:translateX(-50%)}
.lane{display:grid;grid-template-columns:62px minmax(0,1fr);align-items:center;gap:8px;margin:6px 12px 0 12px}
.lanelabel{font-size:9.5px;letter-spacing:.09em;color:var(--dim);text-transform:uppercase}
.track{position:relative;height:22px;border-radius:5px;background:oklch(1 0 0 / .03);border:1px solid var(--hair)}
.track.tall{height:34px}
.bar{position:absolute;top:3px;bottom:3px;border-radius:4px;font-size:9.5px;line-height:16px;
  padding:0 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:oklch(0.96 0.004 250)}
.track.tall .bar{height:13px;bottom:auto;line-height:11px;padding:0 4px;font-size:9px}
.track.tall .bar.r1{top:18px}
.lane-foot{display:flex;gap:8px;align-items:center;margin:12px 12px 2px 74px;padding-top:8px;
  border-top:1px solid var(--hair);font-size:10.5px;color:var(--dim)}
.lane-foot b{color:oklch(0.9 0.006 250);font-family:"Geist Mono",monospace}
.lane-foot b.bear{color:var(--bear)}
.lane-foot .sep{opacity:.4}
.bar.session{background:oklch(0.78 0.145 160 / .16);border:1px solid oklch(0.78 0.145 160 / .42);color:oklch(0.9 0.06 160)}
.bar.killzone{background:oklch(1 0 0 / .05);border:1px solid var(--line);color:var(--dim)}
.macro{position:absolute;top:50%;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;
  border:1px solid var(--info);background:oklch(0.74 0.125 235 / .2)}
.pin{position:absolute;top:4px;bottom:4px;width:2px;margin-left:-1px;background:var(--warn);border-radius:2px}
.now{position:absolute;top:-4px;bottom:-4px;width:1.5px;background:var(--primary);box-shadow:0 0 8px oklch(0.78 0.145 160 / .7)}
.thumbruler{display:flex;justify-content:space-between;margin:10px 12px 0 74px;
  font-family:"Geist Mono",ui-monospace,monospace;font-size:9.5px;color:oklch(0.72 0.01 250 / .5)}
.rail{padding-bottom:8px}
.nowrow,.nextrow{display:flex;gap:8px;padding:10px 12px;border-bottom:1px solid var(--hair)}
.nowrow b,.nextrow b{display:block;font-size:12.5px;font-weight:600}
.nowrow small,.nextrow small{color:var(--dim);font-size:10.5px}
.dot{width:7px;height:7px;border-radius:50%;background:oklch(1 0 0 / .25);margin-top:5px;flex:none}
.dot.ok{background:var(--bull)}.dot.warn{background:var(--warn)}
.advice{margin:10px 12px 0;padding:8px 10px;border-radius:7px;font-size:11px;line-height:1.5;
  background:oklch(1 0 0 / .04);border:1px solid var(--hair);color:var(--dim)}

.filterbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:7px 12px;border-bottom:1px solid var(--hair)}
.seg{padding:3px 10px;border-radius:6px;font-size:11px;color:var(--dim)}
.seg.on{background:oklch(0.78 0.145 160 / .15);color:var(--primary);font-weight:600}
.chip-sm{border:1px solid var(--hair);border-radius:6px;padding:2px 7px;font-size:10.5px;color:var(--dim)}
.chip-sm.on{border-color:oklch(0.78 0.145 160 / .45);background:oklch(0.78 0.145 160 / .12);color:var(--primary);font-weight:600}
.chip-sm.danger{border-color:oklch(0.68 0.205 24 / .45);background:oklch(0.68 0.205 24 / .12);color:var(--bear);font-weight:600}
.chip-sm.mono{font-family:"Geist Mono",ui-monospace,monospace}
.mini{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:oklch(0.72 0.01 250 / .75)}
.divider{width:1px;height:16px;background:var(--hair);margin:0 4px}
.weekrow{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;padding:8px 12px;border-bottom:1px solid var(--hair)}
.day{position:relative;display:flex;align-items:center;justify-content:center;gap:5px;height:34px;
  border:1px solid var(--hair);border-radius:8px;font-size:11px;color:var(--dim)}
.day b{font-weight:600;color:oklch(0.9 0.006 250)}
.day.today{border-color:oklch(0.78 0.145 160 / .5);background:oklch(0.78 0.145 160 / .1);color:var(--primary)}
.day .cnt{position:absolute;top:-5px;right:-4px;font-style:normal;font-size:9px;padding:0 4px;
  border-radius:5px;background:var(--card);border:1px solid var(--hair);color:var(--dim)}
.card.table{margin:0 8px 8px}
.thead,.card.table .row{display:grid;grid-template-columns:120px minmax(0,1fr) 74px 74px 34px;
  align-items:center;gap:10px;padding:0 12px}
.thead{height:28px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim);
  border-bottom:1px solid var(--hair);background:oklch(1 0 0 / .03)}
.thead .r,.card.table .row .num{text-align:right}
.card.table .row{height:34px;border-bottom:1px solid var(--hair);font-size:12px}
.card.table .row:last-child{border-bottom:0}
.card.table .row:hover{background:oklch(1 0 0 / .02)}
.collapsed{height:30px;line-height:30px;padding:0 12px;font-size:11px;color:var(--dim);
  border-bottom:1px solid var(--hair);background:oklch(1 0 0 / .015)}
.nowline{height:20px;display:flex;align-items:center;padding:0 12px;background:oklch(0.78 0.145 160 / .06)}
.nowline span{font-size:9px;letter-spacing:.14em;color:var(--primary);font-weight:700}
.card.table .row .t{font-family:"Geist Mono",ui-monospace,monospace;font-size:11px}
.card.table .row .t em{font-style:normal;color:oklch(0.72 0.01 250 / .55);font-size:10px;margin-left:5px}
.card.table .row .ev b{color:oklch(0.9 0.006 250);font-size:10px;letter-spacing:.04em;margin-right:6px}
.imp{display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:6px;vertical-align:1px}
.imp.high{background:var(--bear)}.imp.med{background:var(--warn)}.imp.low{background:var(--info)}
.card.table .row .num{font-family:"Geist Mono",ui-monospace,monospace;font-size:11px;color:oklch(0.9 0.006 250)}
.card.table .row .ai{text-align:right;color:oklch(0.72 0.01 250 / .5)}
.matrix{width:100%;border-collapse:separate;border-spacing:6px}
.matrix thead th{background:none}
.matrix th{font-size:10px;letter-spacing:.06em;color:var(--dim);text-transform:uppercase;
  font-weight:600;padding:0 0 2px;border:0;text-align:center}
.matrix thead th:first-child{text-align:left;padding-left:2px}
.matrix tbody th{text-align:left;font-size:11px;color:oklch(0.9 0.006 250);border:0;padding-right:4px}
.matrix td{height:64px;text-align:center;border-radius:8px;font-family:"Geist Mono",ui-monospace,monospace;
  font-size:20px;font-weight:600;border:0}
.matrix td.pos{background:oklch(0.75 0.155 158 / .13);border:1px solid oklch(0.75 0.155 158 / .35);color:var(--bull)}
.matrix td.neg{background:oklch(0.68 0.205 24 / .12);border:1px solid oklch(0.68 0.205 24 / .32);color:var(--bear)}
.matrix td.unit{background:oklch(1 0 0 / .035);border:1px solid var(--hair);color:var(--dim);font-size:12px}
.foot{padding:6px 12px 10px;font-size:10.5px;color:oklch(0.72 0.01 250 / .6)}
.bigval{font-family:"Geist Mono",ui-monospace,monospace;font-size:30px;font-weight:700;
  color:var(--bull);padding:12px 12px 0}
.bigsub{font-size:10.5px;color:var(--dim);padding:0 12px}
.spark{font-family:"Geist Mono",monospace;font-size:15px;color:oklch(0.75 0.155 158 / .8);padding:10px 12px;letter-spacing:1px}
.rankhead{padding:6px 12px;font-size:9.5px;text-transform:uppercase;letter-spacing:.1em;color:var(--dim);
  border-top:1px solid var(--hair);margin-top:8px}
.rank{display:grid;grid-template-columns:44px 1fr;align-items:center;gap:8px;padding:6px 12px;font-size:11px}
.rank span{font-family:"Geist Mono",monospace;color:var(--bull)}
.rank b{font-weight:600;color:oklch(0.9 0.006 250);font-size:11.5px}
.rank i{grid-column:2;display:block;height:3px;border-radius:2px;background:oklch(0.75 0.155 158 / .55);margin-top:-6px}
.rank i.neg{background:oklch(0.68 0.205 24 / .6)}

.legend{margin-top:20px}
.legendgrid{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.lg h4{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--dim);margin:0 0 12px}
.type{display:flex;align-items:baseline;gap:12px;padding:7px 0;border-bottom:1px solid var(--hair)}
.type span:first-child{font-family:"Geist Mono",monospace;width:64px;text-align:right}
.t1{font-size:20px;font-weight:700}.t2{font-size:13px}.t3{font-size:11px}
.tx{font-size:9px;color:var(--bear);text-decoration:line-through}
.tcap{font-size:11px;color:var(--dim)}
.sw{display:grid;grid-template-columns:14px 92px 1fr;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--hair);font-size:11.5px}
.sw i{width:14px;height:14px;border-radius:4px}
.sw b{font-weight:600}
.sw span{color:var(--dim);font-size:11px}
.warnrow i{display:inline-block;margin-right:2px}
@media (max-width:1100px){
  .layout{grid-template-columns:1fr}
  nav.toc{position:static;height:auto;border-right:0;border-bottom:1px solid var(--hair)}
  main{padding:24px 18px 80px}
  .legendgrid{grid-template-columns:1fr}
}
"""


def main() -> None:
    md = MD.read_text(encoding="utf-8")
    body, toc = convert(md)

    toc_html = "".join(
        f'<a class="l{level}" href="#{anchor}">{html.escape(text)}</a>'
        for level, text, anchor in toc
        if level in (2, 3)
    )

    doc = f"""<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Macro Hub — Chẩn đoán &amp; Giải pháp thiết kế · Charterm</title>
<style>{CSS}</style>
</head>
<body>
<div class="layout">
  <nav class="toc"><strong>Mục lục</strong>{toc_html}</nav>
  <main>
{body}
{MOCKUPS}
  </main>
</div>
</body>
</html>
"""
    OUT.write_text(doc, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} — {len(doc):,} bytes, {len(toc)} headings")


if __name__ == "__main__":
    main()
