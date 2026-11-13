#!/usr/bin/env python3
"""Build docs/trading-guide/portfolio-redesign-2026.html from the sibling markdown.

The markdown is the single source of truth; this builder adds the reading chrome
(theme tokens copied from the `app/globals.css` dark block), a sticky TOC and the
layout mockups (hand-built HTML, kept here so the generated page is never edited
by hand).

    python3 scripts/build_portfolio_redesign_page.py
"""

from __future__ import annotations

import html
import sys
from collections.abc import Sequence
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MD = ROOT / "docs" / "trading-guide" / "portfolio-redesign-2026.md"
OUT = MD.with_suffix(".html")

# reuse the markdown converter + base CSS from the macro reading page
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_macro_redesign_page import CSS as BASE_CSS, convert  # noqa: E402

# --------------------------------------------------------------------------- #
# mockups — sample data, không phải số live
# --------------------------------------------------------------------------- #

EQUITY = [
    0, 40, 90, 70, 130, 160, 140, 210, 260, 240, 300, 290, 330, 300, 360, 410,
    390, 450, 430, 480, 520, 500, 560, 610, 590, 640, 600, 660, 700, 680, 720,
]


def curve(values: Sequence[float], w: int, h: int, pad: int = 6) -> tuple[str, str]:
    """Return (line path, area path) scaled into a w×h box."""
    lo, hi = min(values), max(values)
    span = (hi - lo) or 1
    pts = []
    for i, v in enumerate(values):
        x = pad + (w - 2 * pad) * i / (len(values) - 1)
        y = h - pad - (h - 2 * pad) * (v - lo) / span
        pts.append((round(x, 1), round(y, 1)))
    line = "M " + " L ".join(f"{x} {y}" for x, y in pts)
    area = line + f" L {pts[-1][0]} {h} L {pts[0][0]} {h} Z"
    return line, area


def area_svg(values: Sequence[float], w: int, h: int, cls: str = "eqcurve") -> str:
    line, area = curve(values, w, h)
    return (
        f'<svg class="{cls}" viewBox="0 0 {w} {h}" preserveAspectRatio="none" aria-hidden="true">'
        f'<path class="area" d="{area}" />'
        f'<path class="line" d="{line}" />'
        "</svg>"
    )


def spark(values: Sequence[float], w: int = 64, h: int = 18) -> str:
    line, _ = curve(values, w, h, pad=2)
    return (
        f'<svg class="spark" viewBox="0 0 {w} {h}" aria-hidden="true">'
        f'<path d="{line}" /></svg>'
    )


def shell(inner: str, active: str = "MT5 Live") -> str:
    tabs = "".join(
        f'<span class="tab{" on" if t == active else ""}">{t}</span>'
        for t in ("MT5 Live", "Trade Journal", "Shadow & Biases")
    )
    return f"""<div class="screen">
  <div class="stabs"><span class="crumb">/ Portfolio</span>{tabs}<span class="grow"></span>
    <span class="chatpill">Chat</span><span class="iconbtn">⌘K</span></div>
{inner}
</div>"""


def spine(compact: bool = False) -> str:
    cls = "spine compact" if compact else "spine"
    return f"""<div class="{cls}">
  <div class="cell">
    <div class="lbl">Vốn · equity</div>
    <div class="val">$10,450.42 <b class="dim sm">30 ngày</b></div>
    <div class="sub"><span>Bal $10,450.42 · #476790922</span>{spark([0,20,35,30,60,80,75,110,130,150,180,170,210])}</div>
  </div>
  <div class="cell">
    <div class="lbl">Hôm nay · floating</div>
    <div class="val dim">phẳng</div>
    <div class="sub">0 vị thế · realized +$450.42</div>
  </div>
  <div class="cell">
    <div class="lbl">Buffer quỹ</div>
    <div class="val">$1,450.42 <b class="dim sm">còn lại</b></div>
    <div class="meters">
      <span class="mtxt">Daily</span><span class="meter"><i style="width:0%"></i></span><span class="mtxt r">0%</span>
      <span class="mtxt">Max</span><span class="meter"><i style="width:0%"></i></span><span class="mtxt r">0%</span>
      <span class="mtxt">Target</span><span class="meter"><i class="fill" style="width:56%"></i></span><span class="mtxt r">56%</span>
    </div>
    <div class="sub"><span>sàn ngày $10,034 · reset 6h12m</span></div>
  </div>
  <div class="cell">
    <div class="lbl">Kỷ luật</div>
    <div class="val">92 <b class="dim sm">/100</b></div>
    <div class="sub">20 vi phạm · 64 lệnh</div>
  </div>
</div>"""


def weekly() -> str:
    days = [("T2", 3, 1), ("T3", 2, 3), ("T4", 4, 2), ("T5", 6, 1), ("T6", 3, 4), ("T7", 0, 0)]
    bars = ""
    for d, w, l in days:
        bars += (
            f'<div class="wcol"><div class="wbars">'
            f'<i class="win" style="height:{w * 12}px"></i>'
            f'<i class="loss" style="height:{l * 12}px"></i>'
            f"</div><span>{d}</span></div>"
        )
    return f"""<div class="card">
  <header><h4>Weekly distribution</h4><span class="sub">25W · 39L</span></header>
  <div class="wchart">{bars}</div>
</div>"""


def sessions() -> str:
    rows = [
        ("London", "14:00–20:00", "+1.49%", "18 lệnh", "39% win", "profit"),
        ("New York", "20:00–05:00", "+2.48%", "34 lệnh", "38% win", "profit"),
        ("Asia", "07:00–13:00", "+0.56%", "11 lệnh", "36% win", "profit"),
        ("Ngoài phiên", "—", "+0.03%", "1 lệnh", "0% win", "dim"),
    ]
    body = "".join(
        f'<div class="srow"><span class="sname">{n}</span><span class="stime">{t}</span>'
        f'<b class="{"pos" if k == "profit" else "dim"}">{p}</b>'
        f'<span class="smeta">{c} · {w}</span></div>'
        for n, t, p, c, w, k in rows
    )
    return f'<div class="card"><header><h4>Phiên</h4><span class="sub">tuần này</span></header>{body}</div>'


def overview_screen() -> str:
    inner = f"""{spine()}
<div class="toolbar">
  <span class="seg on">Overview</span><span class="seg">Positions <b>0</b></span>
  <span class="seg">History <b>64</b></span><span class="seg">Rules</span>
  <span class="grow"></span>
  <span class="chip ok">LIVE · 1s</span><span class="chip">Refresh</span>
</div>
<div class="split">
  <div class="card hero">
    <header><h4>Đường vốn · P&amp;L tích luỹ theo ngày</h4>
      <span class="grow"></span>
      <span class="chip-sm">1D</span><span class="chip-sm">1W</span>
      <span class="chip-sm on">1M</span><span class="chip-sm">All</span></header>
    {area_svg(EQUITY, 760, 300)}
    <div class="herofoot">
      <span>Peak <b>+$450.42</b></span><span>Trough <b class="neg">−$138.39</b></span>
      <span>Expectancy <b>+$7.16/lệnh</b></span><span>Max DD <b class="neg">$450.42</b></span>
    </div>
  </div>
  <div class="rail">{weekly()}{sessions()}</div>
</div>
<div class="perfrow">
  <span><em>Avg R:R</em><b>2.06R</b><i class="dim">target 2:1</i></span>
  <span><em>Win rate</em><b>39.1%</b><i class="dim">25W / 39L</i></span>
  <span><em>Profit factor</em><b>1.32</b><i class="dim">avg win $74.0</i></span>
  <span><em>Cumulative</em><b>+1,082.7</b><i class="dim">pips</i></span>
</div>"""
    return shell(inner)


JOURNAL_DAYS = [
    (
        "T5 13/11",
        "6 lệnh",
        "+$118.20",
        "+$458.46",
        [
            ("03:58", "SELL 0.04", "3898.98 → 3888.11", "+108.7", "+$43.48", "+1.6R", "w"),
            ("09:05", "SELL 0.04", "3900.15 → 3904.49", "−43.5", "−$34.48", "−0.7R", "l"),
            ("09:25", "SELL 0.04", "3902.05 → 3905.45", "−34.0", "−$27.56", "−0.6R", "l"),
            ("10:28", "BUY 0.04", "4049.71 → 4042.75", "+60.6", "−$27.56", "−0.6R", "l"),
            ("11:12", "BUY 0.04", "4117.05 → 4112.46", "−45.9", "+$39.48", "+0.9R", "w"),
            ("03:28", "SELL 0.04", "4125.08 → 4098.24", "+268.4", "+$120.40", "+3.1R", "w"),
        ],
    ),
    (
        "T4 12/11",
        "5 lệnh",
        "+$96.60",
        "+$340.26",
        [
            ("04:02", "SELL 0.04", "4065.03 → 4056.27", "+87.6", "+$33.10", "+1.4R", "w"),
            ("08:40", "BUY 0.04", "4021.55 → 4018.02", "−35.3", "−$19.62", "−0.5R", "l"),
            ("12:15", "BUY 0.04", "3988.40 → 4001.90", "+135.0", "+$54.00", "+2.0R", "w"),
            ("15:31", "SELL 0.04", "3994.10 → 3980.55", "+135.5", "+$54.20", "+2.1R", "w"),
            ("18:02", "SELL 0.04", "3987.72 → 3996.44", "−87.2", "−$25.08", "−0.9R", "l"),
        ],
    ),
]


def journal_screen() -> str:
    groups = ""
    for day, n, net, cum, rows in JOURNAL_DAYS:
        tags = ["MF Zone", "OB retest", "KZ London", "", "FVG", "KZ NY"]
        cells = []
        for i, (t, d, px, pip, p, r, k) in enumerate(rows):
            tag = f'<span class="tag">{tags[i]}</span>' if tags[i] else ""
            tone = "pos" if p.startswith("+") else "neg"
            cells.append(
                f'<tr class="{k}"><td class="mono">{t}</td><td class="mono">{d}</td>'
                f'<td class="mono dim">{px}</td><td>{tag}</td>'
                f'<td class="mono {tone}">{pip}</td>'
                f'<td class="mono {tone}"><b>{p}</b></td>'
                f'<td class="mono dim">{r}</td></tr>'
            )
        trs = "".join(cells)
        groups += (
            f'<tr class="dayhead"><td colspan="7"><div class="dayhead-in">'
            f"<span>{day} · {n}</span>"
            f'<span class="grow"></span><b class="pos">{net}</b>'
            f"<i>luỹ kế {cum}</i></div></td></tr>{trs}"
        )
    inner = f"""{spine()}
<div class="toolbar">
  <span class="seg on">Tất cả 64</span><span class="seg">Đã đóng 64</span><span class="seg">Đang mở 0</span>
  <span class="grow"></span>
  <span class="search">⌕ ticket, giá, ghi chú…</span>
  <span class="chip-sm on">30 ngày</span><span class="chip-sm">Kết quả</span>
  <span class="chip-sm">XAUUSD.x</span><span class="chip-sm">⋯ Lọc thêm</span>
  <span class="chip-sm">⇩</span>
</div>
<div class="card table">
  <table>
    <thead><tr><th>Giờ</th><th>Chiều · lot</th><th>Vào → Ra</th><th>Tag</th><th>Pip</th><th>P&amp;L</th><th>R</th></tr></thead>
    <tbody>{groups}</tbody>
  </table>
</div>"""
    return shell(inner, "Trade Journal")


def shadow_screen() -> str:
    rows = [
        ("03:28", "SELL 0.04 4125.08→4098.24", "−$52.10", "Chốt sớm 71% range", "severe"),
        ("10:28", "BUY 0.04 4049.71→4042.75", "−$18.40", "Vào lại sau lệnh thua 4′", "moderate"),
        ("11:12", "BUY 0.04 4117.05→4112.46", "+$12.90", "Gồng lỗ quá SL kế hoạch", "moderate"),
        ("15:31", "SELL 0.04 3994.10→3980.55", "−$9.20", "Chốt sớm 64% range", "low"),
    ]
    trs = "".join(
        f'<tr><td class="mono">{t}</td><td class="mono dim">{d}</td>'
        f'<td class="mono {"pos" if delta.startswith("+") else "neg"}"><b>{delta}</b></td>'
        f'<td>{why}<span class="sev {s}">{s}</span></td></tr>'
        for t, d, delta, why, s in rows
    )
    inner = f"""{spine()}
<div class="toolbar">
  <span class="seg on">Lệch nhiều nhất</span><span class="seg">Vi phạm</span>
  <span class="seg">Early exit</span><span class="seg">Revenge</span>
  <span class="grow"></span><span class="chip">Methodology</span>
</div>
<div class="split">
  <div class="card hero">
    <header><h4>Lệnh nào lệch bao nhiêu</h4>
      <span class="sub">xếp theo |Δ$| · top 10 / 64</span>
      <span class="grow"></span><span class="chip-sm">Xuất CSV</span></header>
    <table class="deltas">
      <thead><tr><th>Giờ</th><th>Lệnh</th><th>Δ$ vs shadow</th><th>Nguyên nhân</th></tr></thead>
      <tbody>{trs}</tbody>
    </table>
    <div class="herofoot"><span>Tổng lệch <b class="neg">−$186.77</b></span>
      <span>Thực tế <b>+$450.42</b></span><span>Shadow <b>+$637.19</b></span></div>
  </div>
  <div class="rail">
    <div class="card">
      <header><h4>Vốn thực tế vs shadow</h4><span class="sub">64 lệnh</span></header>
      {area_svg([0, 60, 30, 120, 90, 160, 130, 220, 190, 280, 240, 330, 300, 380], 300, 120)}
    </div>
    <div class="card">
      <header><h4>Xếp hạng bias theo $</h4></header>
      <div class="rankrow"><b>1</b><span>Chốt lời sớm</span><i>−$61.30</i><em>3 hit</em></div>
      <div class="rankrow"><b>2</b><span>Vào lại sau thua</span><i>−$18.40</i><em>7 hit</em></div>
      <div class="rankrow"><b>3</b><span>Gồng lỗ</span><i>+$12.90</i><em>1 hit</em></div>
      <div class="rankrow zero"><b>4</b><span>FOMO · Anchoring</span><i>chưa đủ dữ liệu</i><em>0/5</em></div>
    </div>
  </div>
</div>"""
    return shell(inner, "Shadow & Biases")


def mobile_screen() -> str:
    inner = """<div class="phone">
  <div class="phbar"><span class="crumb">/ Portfolio</span><span class="tab on">MT5</span><span class="tab">Journal</span><span class="tab">Shadow</span></div>
  <div class="pspine">
    <div><span class="lbl">Vốn</span><b>$10,450.42</b></div>
    <div><span class="lbl">Buffer</span><b>$1,450.42</b></div>
  </div>
  <div class="psub">phẳng · 0 vị thế · kỷ luật 92 · Daily 0% · Max 0% · Target 56%</div>
  <div class="pseg"><span class="seg on">Overview</span><span class="seg">Positions 0</span><span class="seg">History 64</span></div>
  <div class="pcard">
    <header><h4>Đường vốn</h4><span class="chip-sm on">1M</span></header>
    <svg class="eqcurve" viewBox="0 0 380 150" preserveAspectRatio="none" aria-hidden="true">
      <path class="area" d="M 4 150 L 4 130 L 40 120 L 80 126 L 120 96 L 160 70 L 200 82 L 240 46 L 280 34 L 330 20 L 376 8 L 376 150 Z" />
      <path class="line" d="M 4 130 L 40 120 L 80 126 L 120 96 L 160 70 L 200 82 L 240 46 L 280 34 L 330 20 L 376 8" />
    </svg>
  </div>
  <div class="pcard">
    <header><h4>4 lệnh gần nhất</h4><span class="sub">xem tất cả</span></header>
    <div class="prow"><span>03:58</span><b>SELL 0.04</b><i class="pos">+$43.48</i></div>
    <div class="prow"><span>09:05</span><b>SELL 0.04</b><i class="neg">−$34.48</i></div>
    <div class="prow"><span>09:25</span><b>SELL 0.04</b><i class="neg">−$27.56</i></div>
    <div class="prow"><span>10:28</span><b>BUY 0.04</b><i class="neg">−$27.56</i></div>
  </div>
  <div class="pnav"><span>Terminal</span><span>Macro</span><span class="on">Portfolio</span><span>Playbook</span><span>AI</span></div>
</div>"""
    return f'<div class="screen phonewrap">{inner}</div>'


MOCKUPS = f"""
<section class="mockups">
<h2 id="ban-dung-hinh">Bản dựng hình</h2>
<p class="note">Dựng bằng HTML/CSS viết tay trong <code>scripts/build_portfolio_redesign_page.py</code>, dùng đúng token của <code>app/globals.css</code> (dark). Số liệu là mẫu lấy từ ảnh chụp worktree ngày 2026-11-14, không phải live.</p>

<h3>1 · Tab mặc định — spine + đường vốn là hero</h3>
{overview_screen()}
<p class="note">4 số lớn ở spine (thay 8 thẻ), đường vốn 62% ngang, weekly + phiên thu về rail 160 px, 4 số phụ một hàng chữ 13 px.</p>

<h3>2 · Journal — bảng nhóm theo ngày</h3>
{journal_screen()}
<p class="note">5 cột, header ngày dính kèm tổng ngày + luỹ kế; symbol biến mất khi chỉ có một symbol; 5 control lọc thay 10.</p>

<h3>3 · Shadow — lệnh lệch lên hero</h3>
{shadow_screen()}
<p class="note">Bảng xếp theo |Δ$| trả lời “tôi đã bóp lệnh nào”; bias xếp hạng theo thiệt hại $; biểu đồ vốn chỉ còn 160 px để xác nhận hình dạng.</p>

<h3>4 · Mobile 430 px</h3>
{mobile_screen()}
<p class="note">Spine gập còn 2 ô (vốn + buffer), phần còn lại thành một dòng phụ; không nhãn nào bị cắt.</p>
</section>
"""

# --------------------------------------------------------------------------- #
# extra CSS for the portfolio mockups
# --------------------------------------------------------------------------- #

CSS = BASE_CSS + """
.spine{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;margin:8px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--hair)}
.cell{background:var(--card);padding:9px 12px;display:flex;flex-direction:column;gap:3px;min-width:0}
.cell .lbl{font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim)}
.cell .val{font-family:"Geist Mono",ui-monospace,monospace;font-size:19px;font-weight:700;letter-spacing:-.02em;line-height:1.1;white-space:nowrap}
.cell .val.dim{color:oklch(0.72 0.01 250 / .75);font-weight:600}
.cell .val .sm{font-size:10px;font-weight:500;color:var(--dim);letter-spacing:0}
.cell .sub{font-size:10px;color:var(--dim);display:flex;align-items:center;gap:5px;white-space:nowrap;overflow:hidden}
.spark{width:64px;height:18px;flex:none}
.spark path{fill:none;stroke:var(--primary);stroke-width:1.4;opacity:.85}
.meters{display:grid;grid-template-columns:34px minmax(24px,1fr) 26px;gap:2px 6px;align-items:center;margin-top:2px}
.meter{height:4px;border-radius:2px;background:oklch(1 0 0 / .1);overflow:hidden}
.meter i{display:block;height:100%;background:oklch(0.72 0.01 250 / .45)}
.meter i.fill{background:var(--primary)}
.mtxt{font-family:"Geist Mono",monospace;font-size:9px;color:var(--dim);white-space:nowrap}
.mtxt.r{text-align:right}
.toolbar{display:flex;align-items:center;gap:6px;padding:6px 8px;border:1px solid var(--hair);border-radius:9px;margin:0 8px 8px}
.seg{padding:3px 9px;border-radius:6px;font-size:11px;color:var(--dim);white-space:nowrap}
.seg b{font-family:"Geist Mono",monospace;font-size:9.5px;background:oklch(1 0 0 / .07);border-radius:4px;padding:0 4px;margin-left:3px}
.seg.on{background:oklch(0.78 0.145 160 / .14);color:var(--primary);font-weight:600}
.search{border:1px solid var(--hair);border-radius:6px;padding:3px 8px;font-size:10.5px;color:oklch(0.72 0.01 250 / .7);min-width:190px}
.split{display:grid;grid-template-columns:minmax(0,1fr) 336px;gap:8px;padding:0 8px;align-items:start}
.card.hero .eqcurve{display:block;width:100%;height:300px}
.eqcurve .line{fill:none;stroke:var(--primary);stroke-width:1.6}
.eqcurve .area{fill:oklch(0.78 0.145 160 / .13);stroke:none}
.herofoot{display:flex;gap:16px;flex-wrap:wrap;padding:8px 12px 4px;border-top:1px solid var(--hair);font-size:10.5px;color:var(--dim)}
.herofoot b{font-family:"Geist Mono",monospace;color:oklch(0.9 0.006 250);font-weight:600}
.herofoot b.neg{color:var(--bear)}
.herofoot .spacer,.toolbar .grow,.dayhead .grow,.card>header .grow{flex:1}
.rail{display:flex;flex-direction:column;gap:8px}
.wchart{display:flex;align-items:flex-end;gap:8px;height:96px;padding:10px 12px 6px}
.wcol{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px}
.wbars{display:flex;align-items:flex-end;gap:2px;height:70px}
.wbars i{width:7px;border-radius:2px;display:block}
.wbars i.win{background:var(--bull);opacity:.85}
.wbars i.loss{background:var(--bear);opacity:.85}
.wcol span{font-size:9px;color:var(--dim)}
.srow{display:grid;grid-template-columns:60px 70px 46px 1fr;gap:6px;align-items:center;padding:5px 12px;border-bottom:1px solid var(--hair);font-size:10px}
.srow:last-child{border-bottom:0}
.sname{color:oklch(0.9 0.006 250);font-weight:600}
.stime,.smeta{color:var(--dim);font-family:"Geist Mono",monospace;font-size:9px;white-space:nowrap}
.srow b{font-family:"Geist Mono",monospace;text-align:right}
.pos{color:var(--bull)}.neg{color:var(--bear)}.dim{color:var(--dim)}
.perfrow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:8px 8px 0}
.perfrow>span{display:flex;align-items:baseline;gap:8px;padding:7px 11px;border:1px solid var(--hair);border-radius:9px;background:var(--card);min-width:0}
.perfrow em{font-style:normal;font-size:9.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--dim);white-space:nowrap}
.perfrow b{font-family:"Geist Mono",monospace;font-size:13px;font-weight:700}
.perfrow i{font-style:normal;font-size:9.5px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card.table{margin:0 8px;padding:0}
.card table{width:100%;border-collapse:collapse;font-size:10.5px}
.card th{text-align:left;padding:6px 10px;font-size:9px;letter-spacing:.09em;text-transform:uppercase;color:var(--dim);border-bottom:1px solid var(--line);background:oklch(1 0 0 / .03)}
.card td{padding:5px 10px;border-bottom:1px solid var(--hair);white-space:nowrap}
.card td:first-child,.card th:first-child{width:74px}
.card td:nth-child(2),.card th:nth-child(2){width:110px}
.card td:nth-child(4),.card th:nth-child(4){width:auto}
.card td:nth-child(5),.card th:nth-child(5),
.card td:nth-child(6),.card th:nth-child(6),
.card td:nth-child(7),.card th:nth-child(7){width:96px;text-align:right}
.card .tag{font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:var(--dim);
  border:1px solid var(--hair);border-radius:4px;padding:1px 5px;white-space:nowrap}
.card tr.dayhead td{background:oklch(1 0 0 / .045);padding:0}
.dayhead-in{display:flex;align-items:center;gap:10px;padding:6px 10px;font-size:10px;color:oklch(0.9 0.006 250);font-weight:600}
.dayhead-in i{font-style:normal;color:var(--dim);font-family:"Geist Mono",monospace;font-size:9px;font-weight:400}
.mono{font-family:"Geist Mono",ui-monospace,monospace}
tr.w td:last-child{color:oklch(0.75 0.155 158)}
.deltas{margin:0}
.deltas td:last-child{white-space:normal}
.deltas td:nth-child(2){max-width:212px;overflow:hidden;text-overflow:ellipsis}
.split>.card.hero{align-self:start}
.sev{font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;border-radius:4px;padding:0 4px;margin-left:6px;border:1px solid var(--hair);color:var(--dim)}
.sev.severe{border-color:oklch(0.68 0.205 24 / .5);color:var(--bear)}
.sev.moderate{border-color:oklch(0.78 0.145 74 / .5);color:var(--warn)}
.rankrow{display:grid;grid-template-columns:14px 1fr auto 34px;gap:8px;align-items:center;padding:6px 12px;border-bottom:1px solid var(--hair);font-size:10px}
.rankrow em{text-align:right}
.rankrow:last-child{border-bottom:0}
.rankrow b{color:var(--dim);font-family:"Geist Mono",monospace}
.rankrow i{font-style:normal;font-family:"Geist Mono",monospace;color:var(--bear);text-align:right;white-space:nowrap}
.rankrow em{font-style:normal;font-size:9px;color:var(--dim)}
.rankrow.zero{opacity:.45}
.rankrow.zero i{color:var(--dim)}
.phonewrap{width:392px;padding:6px;font-size:10px}
.phone{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--bg)}
.phbar{display:flex;align-items:center;gap:5px;height:34px;padding:0 8px;border-bottom:1px solid var(--hair)}
.pspine{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--hair);margin:6px;border-radius:9px;overflow:hidden;border:1px solid var(--line)}
.pspine div{background:var(--card);padding:8px 10px;display:flex;flex-direction:column;gap:2px}
.pspine .lbl{font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim)}
.pspine b{font-family:"Geist Mono",monospace;font-size:17px;letter-spacing:-.02em}
.psub{margin:0 6px 6px;font-size:10px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pseg{display:flex;gap:4px;margin:0 6px 6px}
.pcard{margin:0 6px 6px;border:1px solid var(--line);border-radius:9px;background:var(--card);overflow:hidden}
.pcard header{display:flex;align-items:center;gap:6px;padding:6px 9px;border-bottom:1px solid var(--hair)}
.pcard h4{font-size:9.5px;text-transform:uppercase;letter-spacing:.09em;color:var(--dim)}
.pcard .sub{margin-left:auto;font-size:9px;color:var(--dim)}
.pcard .eqcurve{width:100%;height:150px;display:block}
.prow{display:grid;grid-template-columns:44px 1fr auto;gap:6px;padding:5px 9px;border-bottom:1px solid var(--hair);font-size:10px;font-family:"Geist Mono",monospace}
.prow:last-child{border-bottom:0}
.prow span{color:var(--dim)}
.prow b{font-weight:600}
.prow i{font-style:normal}
.pnav{display:flex;justify-content:space-between;padding:7px 12px;border-top:1px solid var(--hair);font-size:8.5px;color:var(--dim)}
.pnav .on{color:var(--primary);font-weight:700}
@media (max-width:1100px){
  .spine{grid-template-columns:1fr 1fr}
  .split{grid-template-columns:1fr}
  .perfrow{grid-template-columns:1fr 1fr}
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
<title>Portfolio Hub — Chẩn đoán &amp; Giải pháp thiết kế · Charterm</title>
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
