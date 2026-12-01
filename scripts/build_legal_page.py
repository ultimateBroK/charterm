#!/usr/bin/env python3
"""Build docs/legal/luat-hinh-su-2026.html from its markdown source.

The markdown is the single source of truth. CSS and motion JS live next to the
output (_page.css / _page.js) so a redesign is an edit, not a rewrite of a 300 KB
file. Fonts are lifted from the verified sibling essay after every build:
see scripts/rebuild-legal.sh.
"""
from __future__ import annotations

import html as H
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs" / "legal"
MD = DOCS / "luat-hinh-su-2026.md"
OUT = DOCS / "luat-hinh-su-2026.html"
CSSF = DOCS / "_page.css"
JSF = DOCS / "_page.js"

ACCENTS = [
    "#5eead4", "#8b9dff", "#fb7185", "#c084fc", "#8b9dff",
    "#5eead4", "#fb7185", "#c084fc", "#8b9dff", "#828a9b",
]
NAV = [
    "Bốn văn bản", "Ba chế định", "Loại trừ", "Tạm hoãn", "Miễn trách nhiệm",
    "Đãi ngộ", "Cái không đổi", "Ai kiểm soát", "Đọc thẳng", "Nguồn",
]

DESC = ("Bản đọc thẳng Bộ luật Hình sự 2026: loại trừ, tạm hoãn và miễn trách nhiệm "
        "hình sự, quyền lợi của công an và bộ đội — kèm cái không thay đổi.")


def inline(s: str) -> str:
    s = H.escape(s, quote=False)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", s)
    return s


def slug(s: str) -> str:
    s = re.sub(r"[`*:]", "", s)
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("đ", "d").replace("Đ", "D")
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s[:64]


def split_row(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def table(rows: list[list[str]]) -> str:
    head, body = rows[0], rows[1:]
    cols = len(head)
    out = ['<div class="tw wide"><table><thead><tr>']
    out += [f"<th>{inline(h)}</th>" for h in head]
    out.append("</tr></thead><tbody>")
    for r in body:
        cells = [f"<td>{inline(c)}</td>" for c in r[:cols]]
        cells += ["<td></td>"] * (cols - len(cells))
        out.append("<tr>" + "".join(cells) + "</tr>")
    out.append("</tbody></table></div>")
    return "".join(out)


def pull(body: list[str]) -> str:
    attr = ""
    lines = [x for x in body if x.strip()]
    if lines and lines[-1].lstrip().startswith(("—", "–", "-")):
        attr = lines.pop().lstrip("—–- ").strip()
    quote = " ".join(lines)
    words = quote.split()
    chunks = []
    for wi, w in enumerate(words):
        inner = "".join(f'<span class="ch">{H.escape(ch, quote=False)}</span>' for ch in w)
        chunks.append(f'<span class="wd">{inner}</span>')
        if wi < len(words) - 1:
            chunks.append(" ")
    fig = ['<figure class="pull wide"><p>' + "".join(chunks) + "</p><figcaption>"]
    fig.append(f"<span>{inline(attr)}</span>")
    fig.append('<button id="boom" type="button" aria-label="Tung chữ">tung chữ</button>')
    fig.append("</figcaption></figure>")
    return "".join(fig)


def kpi(body: list[str]) -> str:
    out = ['<div class="kpi wide">']
    for row in body:
        val, lab = (row.split("|", 1) + [""])[:2]
        val, lab = val.strip(), lab.strip()
        if re.fullmatch(r"\d+", val):
            v = f'<span class="kv" data-count="{val}">{val}</span>'
        else:
            v = f'<span class="kv">{inline(val)}</span>'
        out.append(f'<div class="kcell rv">{v}<span class="kl">{inline(lab)}</span></div>')
    out.append("</div>")
    return "".join(out)


def bars(body: list[str]) -> str:
    rows = [[c.strip() for c in r.split("|")] for r in body if r.strip()]
    mx = max(float(r[1]) for r in rows)
    out = ['<div class="panel wide rv"><h4>Phụ cấp đặc thù Công an nhân dân, từ 01/12/2026</h4>',
           '<div class="cap">Đơn vị: % lương · 23 nhóm đối tượng · Nghị định 370/2026/NĐ-CP</div>']
    for r in rows:
        name, val, note = r[0], r[1], r[2] if len(r) > 2 else ""
        w = float(val) / mx * 100
        out.append(
            f'<div class="brow"><span class="nm">{inline(name)}<span>{inline(note)}</span></span>'
            f'<span class="track"><span class="fill" style="width:{w:.1f}%"></span></span>'
            f'<span class="vl">{int(float(val))}&#160;%</span></div>'
        )
    out.append("</div>")
    return "".join(out)


def timeline(body: list[str]) -> str:
    out = ['<div class="tl wide rv">']
    for r in body:
        if not r.strip():
            continue
        cells = [c.strip() for c in r.split("|")]
        d, t, txt = cells[0], cells[1], cells[2] if len(cells) > 2 else ""
        out.append(
            f'<div class="tlr"><span class="d">{inline(d)}</span><span class="p"></span>'
            f'<span class="t"><b>{inline(t)}</b>{inline(txt)}</span></div>'
        )
    out.append("</div>")
    return "".join(out)


def tiers(body: list[str]) -> str:
    out = ['<div class="tiers wide rv">']
    for r in body:
        if not r.strip():
            continue
        cells = [c.strip() for c in r.split("|")]
        out.append(
            f'<div class="tier"><span class="n">{inline(cells[0])}</span>'
            f'<span class="who">{inline(cells[1])}</span>'
            f'<span class="sh">{inline(cells[2])}</span>'
            f'<span class="rd">{inline(cells[3] if len(cells) > 3 else "")}</span></div>'
        )
    out.append("</div>")
    return "".join(out)


def warn(body: list[str]) -> str:
    txt = " ".join(x.strip() for x in body if x.strip())
    return ('<div class="warn wide rv"><span class="tag">Trong biên bản thẩm tra</span>'
            f"<p>{inline(txt)}</p></div>")


BLOCKS = {"pull": pull, "kpi": kpi, "bars": bars, "timeline": timeline,
          "tiers": tiers, "warn": warn}


def main() -> None:
    raw = MD.read_text(encoding="utf-8")
    lines = raw.split("\n")

    hero: list[str] = []
    title = ""
    lede = ""
    chips: list[str] = []
    sections: list[dict] = []
    cur: dict | None = None

    i = 0
    n = len(lines)
    while i < n:
        s = lines[i].rstrip()
        st = s.strip()

        # fenced component
        if st.startswith(":::") and st[3:].strip() and ST_FENCE.match(st):
            name = st[3:].strip()
            i += 1
            body = []
            while i < n and lines[i].strip() != ":::":
                body.append(lines[i])
                i += 1
            i += 1
            if name == "hero":
                hero = [x.strip() for x in body if x.strip()]
                continue
            fn = BLOCKS.get(name)
            if fn is None:
                raise SystemExit(f"unknown directive ::{name}")
            (cur["blocks"] if cur else blocks).append(fn(body))
            continue

        if st.startswith("## "):
            sections.append({"title": st[3:].strip(), "blocks": []})
            cur = sections[-1]
            i += 1
            continue
        if st.startswith("# "):
            title = st[2:].strip()
            i += 1
            continue
        if st.startswith("### "):
            if cur is None:
                raise SystemExit("h3 before first section")
            cur["blocks"].append(f"<h3>{inline(st[4:].strip())}</h3>")
            i += 1
            continue
        if st.startswith("|"):
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                if not re.match(r"^\|[\s\-:|]+\|$", lines[i].strip()):
                    rows.append(split_row(lines[i]))
                i += 1
            if rows:
                (cur["blocks"] if cur else blocks).append(table(rows))
            continue
        if st.startswith(">"):
            buf = []
            while i < n and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip().lstrip(">").strip())
                i += 1
            lede = " ".join(x for x in buf if x)
            continue
        if st.startswith("- "):
            items = []
            while i < n and lines[i].strip().startswith("- "):
                items.append(lines[i].strip()[2:].strip())
                i += 1
            if cur is None:
                chips = items
            else:
                cur["blocks"].append('<ul class="clean">' +
                                     "".join(f"<li>{inline(x)}</li>" for x in items) + "</ul>")
            continue
        if re.match(r"^\d+\.\s", st):
            items = []
            while i < n and re.match(r"^\d+\.\s", lines[i].strip()):
                items.append(re.sub(r"^\d+\.\s+", "", lines[i].strip()))
                i += 1
            (cur["blocks"] if cur else blocks).append(
                "<ol>" + "".join(f"<li>{inline(x)}</li>" for x in items) + "</ol>")
            continue
        if not st or re.match(r"^[-*_]{3,}$", st):
            i += 1
            continue

        buf = []
        while i < n:
            t = lines[i].strip()
            if not t or re.match(r"^(#|\||>|::|\d+\.\s|- )", t) or re.match(r"^[-*_]{3,}$", t):
                break
            buf.append(t)
            i += 1
        if buf:
            (cur["blocks"] if cur else blocks).append("<p>" + inline(" ".join(buf)) + "</p>")
        continue

    if not sections:
        raise SystemExit("no sections parsed")

    for idx, sec in enumerate(sections):
        sec["id"] = slug(sec["title"])
        sec["num"] = f"{idx + 1:02d}"
        sec["ac"] = ACCENTS[idx % len(ACCENTS)]
        sec["label"] = NAV[idx] if idx < len(NAV) else sec["title"][:22]

    css = CSSF.read_text(encoding="utf-8")
    js = JSF.read_text(encoding="utf-8")

    h1 = "".join(f'<span class="ln"><span>{inline(w)}</span></span>'
                 for w in hero[:1])
    h1 += f'<span class="ln"><span class="g">{inline(hero[1])}</span></span>' if len(hero) > 1 else ""

    toc = ['<nav class="toc wide" aria-label="Mục lục">']
    for sec in sections:
        toc.append(f'<a href="#{sec["id"]}"><span class="t">{sec["num"]}</span>'
                   f'<span>{inline(sec["title"])}</span></a>')
    toc.append("</nav>")

    body = []
    for sec in sections:
        body.append(
            f'<section class="chap" id="{sec["id"]}" data-chap data-label="{sec["num"]} · '
            f'{H.escape(sec["label"], quote=True)}" style="--ac:{sec["ac"]}">'
            f'<div class="num">{sec["num"]}</div>'
            f'<div class="head"><h2>{inline(sec["title"])}</h2></div>'
            f'<div class="body">{"".join(sec["blocks"])}</div></section>'
        )

    chip_html = "".join(f'<span class="chip">{inline(c)}</span>' for c in chips)
    kpi_block = next((b for b in blocks if b.startswith('<div class="kpi')), "")

    doc = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{H.escape(' · '.join(hero) or title)}</title>
<meta name="description" content="{H.escape(DESC)}">
<meta name="color-scheme" content="dark">
<script>document.documentElement.className+=" js";</script>
<style>
{css}
</style>
</head>
<body>
<div class="aur" aria-hidden="true">
  <i class="a1"></i><i class="a2"></i><i class="a3"></i><i class="a4"></i><i class="curtain"></i>
</div>
<div class="grain" aria-hidden="true"></div>
<canvas id="burst" aria-hidden="true"></canvas>
<div id="bar" aria-hidden="true"></div>
<div class="chrome">
  <span class="l"><span class="dot"></span><b id="cur">{sections[0]["num"]} · {H.escape(sections[0]["label"])}</b></span>
  <span class="r">Bộ luật Hình sự 2026 · Nghị quyết 37/2026/QH16 · Nghị định 370/2026</span>
</div>
<div class="wrap">
<header class="hero">
  <span class="kick rv"><span class="d"></span>Luật hình sự · tháng 12, 2026</span>
  <h1>{h1}</h1>
  <p class="lede rv">{inline(lede)}</p>
  <div class="metarow rv">{chip_html}</div>
  {"".join(toc)}
  {kpi_block}
</header>
{"".join(body)}
<footer>
  <div class="fl">
    <span>Bản đọc thẳng · Bộ luật Hình sự (sửa đổi) 2026 và gói chính sách đi kèm</span>
    <span>Số điều 20a, 25, 26a, 27a là số theo dự thảo — đối chiếu bản hợp nhất trước khi trích dẫn</span>
  </div>
</footer>
</div>
<button id="up" type="button" aria-label="Lên đầu trang">↑</button>
<script>{js}</script>
</body>
</html>"""

    # Vietnamese typography: no line break between a number and its unit
    doc = doc.replace(" %", "\u00a0%").replace(" °C", "\u00a0°C")

    OUT.write_text(doc, encoding="utf-8")
    print(f"wrote {OUT} {len(doc) / 1024:.0f} KB")
    print(f"sections {len(sections)} · tables {doc.count('<table>')} · kpi {kpi_block.count('kcell')}")


ST_FENCE = re.compile(r"^:::[a-z]+$")
blocks: list[str] = []

if __name__ == "__main__":
    main()
