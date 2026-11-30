#!/usr/bin/env python3
"""Build quy-cfd-10k-25k-2026.html from the markdown sibling.

Design (fonts, CSS, motion JS) is harvested from prop-firms-4way-2026.html so the
series stays visually identical; only the palette is pushed to true black (AMOLED)
and the body is regenerated from the .md, which stays the single source of truth.
"""
import html as H
import re
import sys
import unicodedata
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs" / "trading-guide"
MD = DOCS / "quy-cfd-10k-25k-2026.md"
OUT = DOCS / "quy-cfd-10k-25k-2026.html"
SIB = DOCS / "prop-firms-4way-2026.html"

NAV = [
    "Mua gì", "10K", "25K", "Bốn cột", "FTMO", "FundedNext", "The5ers",
    "Goat", "E8", "Toán", "Việt Nam", "Checklist", "Nguồn",
]
ACCENTS = [
    "#8b97ab", "#25d0a8", "#4a9eff", "#f0b429", "#f0b429", "#25d0a8",
    "#a78bfa", "#ff8a5c", "#4a9eff", "#25d0a8", "#f0b429", "#8b97ab", "#727d90",
]
QUICK_ACCENTS = ["#f0b429", "#25d0a8", "#a78bfa", "#ff8a5c", "#4a9eff"]

CSS_EXTRA = """
/* AMOLED overrides + page additions */
:root{--bg:#000;--card:#08090c;--card2:#0e1117}
.orb{opacity:.13}
.orb.a{opacity:.15}.orb.b{opacity:.1}.orb.c{opacity:.075}
table td.num,table th.num{text-align:right;font-family:var(--mono);font-variant-numeric:tabular-nums;padding-right:22px}
.tw table{min-width:640px}
.qc{grid-template-columns:repeat(auto-fit,minmax(198px,1fr))}
.qcard{padding:16px 14px 14px}
.muted{color:var(--fg3);font-size:11px;font-family:var(--mono);letter-spacing:.04em}
p.spec{border-top:1px solid var(--line);padding-top:11px;margin:16px 0 0}
p.spec .slab{font-family:var(--mono);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;
  color:var(--ac);margin-right:9px;white-space:nowrap}
p+p.spec{margin-top:16px}
section.sec p:last-child.spec{padding-bottom:2px}
.note{font-family:var(--mono);font-size:11px;letter-spacing:.05em;text-transform:uppercase;
  color:var(--fg3);margin:-4px 0 18px}
.flag{display:inline-block;font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;
  text-transform:uppercase;color:var(--ac);border:1px solid var(--ac);border-radius:4px;
  padding:1px 5px;margin-left:6px;vertical-align:1px;opacity:.85}
.brow{grid-template-columns:224px minmax(0,1fr) 64px}
.brow .vl{white-space:nowrap}
@media (max-width:720px){.tw table{min-width:560px}.brow{grid-template-columns:170px minmax(0,1fr) 56px}.brow .nm{gap:6px}}
"""


def inline(s: str) -> str:
    s = H.escape(s, quote=False)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a class="src" href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", s)
    return s


def slug(s: str) -> str:
    s = re.sub(r"[`*]", "", s)
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("đ", "d").replace("Đ", "D")
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s


NUMRE = re.compile(r"^[\u2212\-+~]?\$?\d[\d.,]*\s*(?:%|\$)?\s*(?:\u2192\s*\d[\d.,]*\s*%|\([^)]{0,12}\))?$")


def table(rows):
    head = rows[0]
    body = rows[1:]
    ncol = len(head)
    numeric = []
    for c in range(ncol):
        cells = [r[c] for r in body if c < len(r)]
        hits = sum(1 for x in cells if NUMRE.match(x.replace("**", "").strip()))
        numeric.append(cells and hits / len(cells) >= 0.6)
    out = ['<div class="tw"><div class="scroll"><table><thead><tr>']
    for c, h in enumerate(head):
        cls = ' class="num"' if numeric[c] else ""
        out.append(f"<th{cls}>{inline(h)}</th>")
    out.append("</tr></thead><tbody>")
    for r in body:
        cells = []
        for c, cell in enumerate(r):
            cls = ' class="num"' if (c < ncol and numeric[c]) else ""
            cells.append(f"<td{cls}>{inline(cell)}</td>")
        out.append("<tr>" + "".join(cells) + "</tr>")
    out.append("</tbody></table></div></div>")
    return "".join(out)


def split_row(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def main():
    raw = MD.read_text(encoding="utf-8")
    lines = raw.split("\n")

    title = next(l[2:].strip() for l in lines if l.startswith("# "))
    body_start = lines.index(next(l for l in lines if l.startswith("# "))) + 1
    rest = lines[body_start:]

    lede = ""
    chips = []
    qc, kpi = [], []
    sections = []  # list of dict(title, accent, html_blocks)
    i = 0
    blocks = []  # current section blocks

    def flush_para(buf):
        if buf:
            blocks.append("<p>" + inline(" ".join(buf)) + "</p>")
            buf.clear()

    while i < len(rest):
        line = rest[i]
        s = line.rstrip()

        if s.startswith("::qc"):
            i += 1
            while i < len(rest) and rest[i].strip() and not rest[i].startswith("#"):
                qc.append(split_row("|" + rest[i] + "|"))
                i += 1
            continue
        if s.startswith("::kpi"):
            i += 1
            while i < len(rest) and rest[i].strip() and not rest[i].startswith("#"):
                qc_line = [x.strip() for x in rest[i].split("|")]
                kpi.append(qc_line)
                i += 1
            continue
        if s.startswith("::bars"):
            i += 1
            rows = []
            while i < len(rest) and rest[i].strip() and not rest[i].startswith("#"):
                rows.append([x.strip() for x in rest[i].split("|")])
                i += 1
            mx = max(float(r[1]) for r in rows)
            b = ['<div class="panel rv"><h4>Ngưỡng lỗ ngày trên tài khoản 25.000 USD</h4>'
                 '<div class="cap">Đơn vị: USD · % tính trên vốn ban đầu</div>']
            for name, val, note in rows:
                w = float(val) / mx * 100
                money = f"{int(float(val)):,}".replace(",", ".")
                b.append(
                    f'<div class="brow"><span class="nm"><i style="--bc:#f0b429"></i>{inline(name)}'
                    f'<span class="muted">{inline(note)}</span></span>'
                    f'<span class="track"><span class="fill" style="--bc:#f0b429;width:{w:.1f}%"></span></span>'
                    f'<span class="vl">{money}</span></div>'
                )
            b.append("</div>")
            blocks.append("".join(b))
            continue
        if s.startswith("## "):
            sections.append({"title": s[3:].strip(), "blocks": []})
            blocks = sections[-1]["blocks"]
            i += 1
            continue
        if s.startswith("### "):
            blocks.append(f"<h3>{inline(s[4:].strip())}</h3>")
            i += 1
            continue
        if s.startswith("| "):
            rows = []
            while i < len(rest) and rest[i].startswith("|"):
                if not re.match(r"^\|\s*-{2,}", rest[i]):
                    rows.append(split_row(rest[i]))
                i += 1
            blocks.append(table(rows))
            continue
        if s.startswith(">"):
            buf = []
            while i < len(rest) and rest[i].startswith(">"):
                buf.append(rest[i].lstrip("> ").strip())
                i += 1
            blocks.append("<blockquote><p>" + inline(" ".join(x for x in buf if x)) + "</p></blockquote>")
            continue
        if re.match(r"^\d+\.\s", s):
            items = []
            while i < len(rest) and re.match(r"^\d+\.\s", rest[i]):
                items.append(re.sub(r"^\d+\.\s+", "", rest[i]))
                i += 1
            blocks.append("<ol>" + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ol>")
            continue
        if s.startswith("- "):
            items = []
            while i < len(rest) and rest[i].startswith("- "):
                items.append(rest[i][2:])
                i += 1
            if not sections:  # hero chips
                chips = items
                i += 0
            else:
                blocks.append('<ul class="clean">' + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ul>")
            continue
        if not s.strip():
            i += 1
            continue
        # paragraph
        buf = []
        while i < len(rest) and rest[i].strip() and not re.match(r"^(##|###|\||>|::|\d+\.\s|- )", rest[i]):
            buf.append(rest[i].strip())
            i += 1
        para = " ".join(buf)
        if not sections and not lede:
            lede = para
        else:
            m = re.match(r"^\*\*(.{1,28}?)[:：]\*\*\s*(.*)$", para)
            if m:
                blocks.append(f'<p class="spec"><span class="slab">{inline(m.group(1))}</span>'
                              f'{inline(m.group(2))}</p>')
            else:
                blocks.append("<p>" + inline(para) + "</p>")
        continue

    # ---- assemble
    sib = SIB.read_text(encoding="utf-8")
    fonts = re.search(r'<style id="embedded-fonts">.*?</style>', sib, re.S).group(0)
    css = re.search(r"</style>\s*<style>(.*?)</style>", sib, re.S).group(1)
    js = re.search(r"<script>(.*?)</script>", sib, re.S).group(1)

    words = [w for w in title.split(" ") if w]
    h1 = "".join(f'<span class="w rv">{inline(w)}</span>' for w in words)

    qc_html = ['<div class="qc">']
    for idx, row in enumerate(qc):
        name, sub, *rows = row
        ac = QUICK_ACCENTS[idx % len(QUICK_ACCENTS)]
        parts = [f'<div class="qcard rv" style="--ac:{ac}"><span class="qname">{inline(name)}</span>',
                 f'<div class="qsub">{inline(sub)}</div>']
        for r in rows:
            lab, val = r.split(":", 1)
            parts.append(f'<div class="qrow"><span>{inline(lab)}</span><b>{inline(val.strip())}</b></div>')
        parts.append("</div>")
        qc_html.append("".join(parts))
    qc_html.append("</div>")

    kpi_html = ['<div class="kpi">']
    for idx, (val, lab) in enumerate(kpi):
        ac = QUICK_ACCENTS[idx % len(QUICK_ACCENTS)]
        m = re.match(r"^(\d+)(\D*)$", val) if ":" not in val else None
        if m:
            v = (f'<span class="kv" data-count="{m.group(1)}" data-suf="{inline(m.group(2))}">'
                 f'{inline(val)}</span>')
        else:
            v = f'<span class="kv">{inline(val)}</span>'
        kpi_html.append(f'<div class="kcell rv" style="--ac:{ac}">{v}'
                        f'<span class="kl">{inline(lab)}</span></div>')
    kpi_html.append("</div>")

    nav = ['<nav id="nav"><div class="in"><span class="brand">QUỸ CFD · 2026</span>']
    for idx, sec in enumerate(sections):
        sid = slug(sec["title"])
        sec["id"] = sid
        label = NAV[idx] if idx < len(NAV) else sec["title"][:18]
        nav.append(f'<a href="#{sid}" title="{H.escape(sec["title"])}">{inline(label)}</a>')
    nav.append("</div></nav>")

    out_secs = []
    for idx, sec in enumerate(sections):
        ac = ACCENTS[idx % len(ACCENTS)]
        num = f"{idx+1:02d}"
        kicker = num + (" / QUỸ" if sec["title"].startswith(("5.", "6.", "7.", "8.", "9.")) else "")
        out_secs.append(
            f'<section class="sec rv" id="{sec["id"]}" style="--ac:{ac}">'
            f'<div class="secnum">{kicker}</div>'
            f'<h2><span class="hl">{inline(sec["title"])}</span></h2>'
            f'<div class="secline"></div>' + "".join(sec["blocks"]) + "</section>"
        )

    chip_html = "".join(f'<span class="chip">{inline(c)}</span>' for c in chips)

    doc = f"""<!doctype html>
<html lang="vi"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{H.escape(title)}</title>
<meta name="description" content="So sánh năm quỹ CFD ở cỡ tài khoản 10.000 và 25.000 USD cho trader Việt: phí, ngưỡng lỗ ngày, lỗ tổng tĩnh hay chạy, chia lãi, đường tiền và số học của số lần thử.">
{fonts}
<style>{css}{CSS_EXTRA}</style>
</head>
<body>
<div class="bg"><div class="grid-bg"></div>
<div class="orb a"></div><div class="orb b"></div><div class="orb c"></div></div>
<div class="grain" aria-hidden="true"></div>
<div id="bar"></div>
{"".join(nav)}
<div class="wrap">
<header class="hero">
  <span class="kick"><span class="dot"></span>Quỹ CFD · 30 tháng 11, 2026</span>
  <h1>{h1}</h1>
  <p class="lede">{inline(lede)}</p>
  <div class="metarow">{chip_html}</div>
  {"".join(qc_html)}
  {"".join(kpi_html)}
</header>
{"".join(out_secs)}
<footer><div class="fl"><span>Năm quỹ CFD · 10.000 và 25.000 USD · số liệu công bố 30/11/2026</span>
<span>Giá khuyến mãi có thời hạn — luôn kiểm tra ở bước thanh toán</span></div></footer>
</div>
<button id="up" aria-label="Lên đầu trang">↑</button>
<script>{js}</script>
</body></html>"""
    OUT.write_text(doc, encoding="utf-8")
    print("wrote", OUT, len(doc) // 1024, "KB")
    print("sections", len(sections), "tables", doc.count("<table>"), "qc", len(qc), "kpi", len(kpi))


if __name__ == "__main__":
    main()
