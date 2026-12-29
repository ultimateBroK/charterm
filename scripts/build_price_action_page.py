#!/usr/bin/env python3
"""Build the Price Action & Market Structure page FROM the markdown source.

    python3 scripts/build_price_action_page.py
    bash scripts/rebuild-price-action.sh

Source of truth: docs/trading-guide/price-action-market-structure.md
Output:          docs/trading-guide/price-action-market-structure.html

Directives the parser understands (a line starting with `::`):
    ::kpi          four animated counters in the hero strip
    ::bars:rr      winrate hoa von theo R:R (bang muc 3.5)
    ::bars:dca     lo noi khi DCA deu lot (bang muc 3.7)

Everything else is the markdown: `## N. Title` becomes a section with its own nav
entry and accent colour, pipe tables become styled tables, `> [!NOTE]` becomes a
callout, `- ` / `1. ` become lists, `- [ ]` becomes a checkbox checklist,
fenced code becomes a pre block.
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD = ROOT / "docs/trading-guide/price-action-market-structure.md"
OUT = ROOT / "docs/trading-guide/price-action-market-structure.html"

# AMOLED aurora palette — teal / periwinkle / violet / rose on true black
TEAL, PERI, VIOLET, ROSE = "#5eead4", "#8b9dff", "#c084fc", "#fb7185"
ACCENTS = [TEAL, PERI, VIOLET, ROSE, TEAL, PERI]
CSS = r"""
:root{
  --bg:#000; --card:#07080b; --card2:#0b0c11;
  --line:rgba(255,255,255,.10); --line2:rgba(255,255,255,.19);
  --fg:#f3f5f9; --fg2:#c6ccd8; --fg3:#828a9b;
  --accent:#5eead4; --ok:#5eead4; --bad:#fb7185;
  --mono:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;
  --sans:'Be Vietnam Pro',system-ui,-apple-system,'Segoe UI',sans-serif;
  --serif:'Newsreader',Georgia,'Times New Roman',serif;
  --maxw:1120px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
html,body{overflow-x:clip}
body{margin:0;background:var(--bg);color:var(--fg);font-family:var(--sans);font-size:17.1px;
  line-height:1.72;letter-spacing:.004em;font-weight:400}
img{max-width:100%}
a{color:inherit}
::selection{background:rgba(94,234,212,.28)}

/* field: AMOLED aurora — true black, four radial blobs + one conic curtain, vignette, grain */
.aur{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:#000}
.aur>i{position:absolute;display:block;border-radius:50%;filter:blur(100px);
  mix-blend-mode:screen;will-change:transform}
.aur .a1{width:78vw;height:60vw;max-width:1240px;max-height:940px;left:-14vw;top:-20vh;opacity:.72;
  background:radial-gradient(ellipse at 50% 50%,rgba(94,234,212,.95),rgba(94,234,212,.42) 58%,rgba(94,234,212,.10) 84%,transparent 98%);
  animation:aur1 42s cubic-bezier(.45,0,.55,1) infinite alternate}
.aur .a2{width:70vw;height:54vw;max-width:1120px;max-height:860px;right:-16vw;top:6vh;opacity:.68;
  background:radial-gradient(ellipse at 50% 50%,rgba(139,157,255,.95),rgba(139,157,255,.40) 56%,rgba(139,157,255,.10) 84%,transparent 98%);
  animation:aur2 50s cubic-bezier(.45,0,.55,1) infinite alternate}
.aur .a3{width:66vw;height:52vw;max-width:1060px;max-height:820px;left:6vw;bottom:-24vh;opacity:.60;
  background:radial-gradient(ellipse at 50% 50%,rgba(192,132,252,.93),rgba(192,132,252,.38) 55%,rgba(192,132,252,.09) 84%,transparent 98%);
  animation:aur3 46s cubic-bezier(.45,0,.55,1) infinite alternate}
.aur .a4{width:58vw;height:46vw;max-width:900px;max-height:720px;right:-10vw;bottom:-18vh;opacity:.52;
  background:radial-gradient(ellipse at 50% 50%,rgba(251,113,133,.93),rgba(251,113,133,.36) 54%,rgba(251,113,133,.09) 84%,transparent 98%);
  animation:aur4 54s cubic-bezier(.45,0,.55,1) infinite alternate}
.aur .a5{inset:-20% -10%;border-radius:0;filter:blur(70px);opacity:.46;
  background:conic-gradient(from 205deg at 50% 44%,transparent 0deg,rgba(94,234,212,.60) 44deg,
    rgba(139,157,255,.55) 96deg,transparent 152deg,rgba(192,132,252,.50) 218deg,transparent 290deg);
  -webkit-mask-image:linear-gradient(to bottom,#000,transparent 92%);
  mask-image:linear-gradient(to bottom,#000,transparent 92%);
  animation:aur5 58s cubic-bezier(.45,0,.55,1) infinite alternate}
@keyframes aur1{0%{transform:translate3d(0,0,0) scale(1)}100%{transform:translate3d(9vw,7vh,0) scale(1.14)}}
@keyframes aur2{0%{transform:translate3d(0,0,0) scale(1.06)}100%{transform:translate3d(-8vw,-6vh,0) scale(.94)}}
@keyframes aur3{0%{transform:translate3d(0,0,0) scale(.96)}100%{transform:translate3d(7vw,-8vh,0) scale(1.12)}}
@keyframes aur4{0%{transform:translate3d(0,0,0) scale(1.04)}100%{transform:translate3d(-7vw,5vh,0) scale(.94)}}
@keyframes aur5{0%{transform:translate3d(0,0,0) rotate(-4deg)}100%{transform:translate3d(0,4vh,0) rotate(4deg)}}
.aur::after{content:'';position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(ellipse 86% 66% at 50% 44%,rgba(0,0,0,.14),rgba(0,0,0,.62) 88%)}
.grid-bg{position:absolute;inset:0;opacity:.9;
  background-image:linear-gradient(rgba(255,255,255,.022) 1px,transparent 1px),
                   linear-gradient(90deg,rgba(255,255,255,.022) 1px,transparent 1px);
  background-size:64px 64px;
  -webkit-mask-image:radial-gradient(ellipse 92% 58% at 50% 0%,#000 14%,transparent 74%);
  mask-image:radial-gradient(ellipse 92% 58% at 50% 0%,#000 14%,transparent 74%)}
.grain{position:fixed;inset:0;z-index:2;pointer-events:none;opacity:.045;mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='180' height='180' filter='url(%23n)' opacity='.55'/></svg>")}

.wrap{position:relative;z-index:1;max-width:var(--maxw);margin:0 auto;padding:0 26px}
#bar{position:fixed;top:0;left:0;height:2px;width:0;z-index:60;
  background:linear-gradient(90deg,var(--accent),#fff);box-shadow:0 0 14px var(--accent)}

nav#nav{position:sticky;top:0;z-index:50;-webkit-backdrop-filter:blur(18px) saturate(150%);
  backdrop-filter:blur(18px) saturate(150%);
  background:rgba(0,0,0,.72);border-bottom:1px solid var(--line)}
nav#nav .in{max-width:1180px;margin:0 auto;padding:10px 22px;display:flex;align-items:center;
  gap:2px;overflow-x:auto;scrollbar-width:none}
nav#nav .in::-webkit-scrollbar{display:none}
nav#nav .brand{font-family:var(--mono);font-size:10.5px;letter-spacing:.15em;text-transform:uppercase;
  color:var(--fg3);white-space:nowrap;padding-right:13px;margin-right:8px;border-right:1px solid var(--line)}
nav#nav a{position:relative;text-decoration:none;color:var(--fg2);font-size:13px;padding:7px 10px;
  border-radius:8px;white-space:nowrap;transition:color .25s,background .25s}
nav#nav a:hover{color:var(--fg);background:rgba(255,255,255,.05)}
nav#nav a.on{color:var(--fg)}
nav#nav a.on::after{content:'';position:absolute;left:10px;right:10px;bottom:1px;height:1.5px;
  background:var(--accent);box-shadow:0 0 10px var(--accent);animation:groww .4s ease both}
@keyframes groww{from{transform:scaleX(0)}to{transform:scaleX(1)}}
nav#nav .in.fade{-webkit-mask-image:linear-gradient(90deg,#000 84%,transparent 100%);
  mask-image:linear-gradient(90deg,#000 84%,transparent 100%)}

header.hero{padding:82px 0 24px;position:relative}
.kick{display:inline-flex;align-items:center;gap:9px;font-family:var(--mono);font-size:10.5px;
  letter-spacing:.19em;text-transform:uppercase;color:var(--fg3);border:1px solid var(--line);
  border-radius:999px;padding:7px 15px;background:rgba(255,255,255,.022)}
.dot{width:6px;height:6px;border-radius:50%;background:var(--ok);animation:pulse 2.4s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(37,208,168,.55)}
  70%{box-shadow:0 0 0 12px rgba(37,208,168,0)}100%{box-shadow:0 0 0 0 rgba(37,208,168,0)}}
h1{font-family:var(--serif);font-weight:400;font-size:clamp(36px,6.2vw,72px);line-height:1.05;
  letter-spacing:-.022em;margin:24px 0 0;max-width:20ch}
h1 .w{display:inline-block;margin-right:.22em}
h1 .w em{font-style:normal;color:var(--accent)}
h1 .w:last-child{background:linear-gradient(96deg,#5eead4,#8b9dff 46%,#c084fc 78%,#fb7185);
  -webkit-background-clip:text;background-clip:text;color:transparent}
html.js h1 .w.rv{opacity:0}
.lede{margin-top:20px;max-width:70ch;color:var(--fg2);font-size:17px}
.metarow{display:flex;flex-wrap:wrap;gap:9px;margin-top:24px}
.chip{font-family:var(--mono);font-size:11px;color:var(--fg2);border:1px solid var(--line);
  border-radius:8px;padding:6px 11px;background:rgba(255,255,255,.02)}

/* quick cards */
.qc{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:13px;margin:44px 0 4px}
.qcard{position:relative;border:1px solid var(--line);border-radius:15px;padding:19px 17px 16px;
  background:linear-gradient(180deg,var(--card2),var(--card));overflow:hidden;
  transition:transform .45s cubic-bezier(.2,.8,.25,1),border-color .45s}
.qcard::before{content:'';position:absolute;inset:0 0 auto;height:2px;background:var(--ac);
  transform:scaleX(0);transform-origin:left;transition:transform .9s .15s ease}
.qcard.in::before,.qcard:hover::before{transform:scaleX(1)}
.qcard::after{content:'';position:absolute;width:210px;height:210px;border-radius:50%;
  background:var(--ac);filter:blur(70px);opacity:.12;right:-90px;top:-90px;
  transition:opacity .5s,transform .8s;pointer-events:none}
.qcard:hover{transform:translateY(-5px);border-color:var(--line2)}
.qcard:hover::after{opacity:.24;transform:translateY(12px) scale(1.1)}
.qname{font-family:var(--serif);font-size:22px;margin:0 0 2px;display:block;color:var(--fg)}
.qsub{font-family:var(--mono);font-size:9.8px;letter-spacing:.13em;text-transform:uppercase;
  color:var(--fg3);margin-bottom:14px}
.qrow{display:flex;justify-content:space-between;gap:10px;padding:6px 0;
  border-top:1px dashed rgba(255,255,255,.07);font-size:13px}
.qrow span:first-child{color:var(--fg3)}
.qrow b{font-family:var(--mono);font-weight:400;font-size:12.6px;color:var(--fg);
  font-variant-numeric:tabular-nums;text-align:right}

/* KPI strip */
.kpi{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;margin:34px 0 6px;
  border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--line)}
.kcell{background:var(--card);padding:20px 18px 17px;position:relative}
.kv{font-family:var(--serif);font-size:clamp(28px,3.4vw,40px);line-height:1;color:var(--fg);
  letter-spacing:-.02em;display:block;font-variant-numeric:tabular-nums}
.kv i{font-style:normal;font-size:.55em;color:var(--ac);margin-left:2px}
.kl{font-family:var(--mono);font-size:10px;letter-spacing:.11em;text-transform:uppercase;
  color:var(--fg3);margin-top:9px;display:block;line-height:1.5}
.kcell::after{content:'';position:absolute;left:0;bottom:0;height:2px;width:100%;
  background:var(--ac);transform:scaleX(0);transform-origin:left;
  transition:transform .9s .1s cubic-bezier(.2,.8,.25,1)}
.kcell.in::after{transform:scaleX(1)}

/* risk corridor */
.ladder{display:flex;flex-direction:column;gap:2px;margin:22px 0 8px;border:1px solid var(--line);
  border-radius:14px;overflow:hidden;background:var(--card)}
.lrow{display:grid;grid-template-columns:196px minmax(0,1fr) 182px;align-items:center;gap:16px;
  padding:12px 18px;border-bottom:1px solid rgba(255,255,255,.05);background:var(--card)}
.lrow:last-child{border-bottom:0}
.lnm{font-size:13px;color:var(--fg);display:flex;align-items:center;gap:8px;min-width:0}
.lnm i{width:7px;height:7px;border-radius:2px;background:var(--ac);flex:0 0 auto}
.lcor{position:relative;height:32px;min-width:0}
.lzero{position:absolute;left:50%;top:3px;bottom:3px;width:1px;background:rgba(255,255,255,.2)}
.lzero::after{content:'';position:absolute;left:-3px;bottom:-1px;width:7px;height:7px;
  border-radius:50%;background:rgba(255,255,255,.5)}
.ldd,.ltg{position:absolute;top:7px;height:18px;border-radius:3px;transform-origin:left}
.ldd{background:rgba(255,107,107,.2);border:1px solid rgba(255,107,107,.42);border-right:0}
.ltg{background:linear-gradient(90deg,rgba(255,255,255,.03),var(--ac));opacity:.85;
  border:1px solid var(--ac);border-left:0}
.lday{position:absolute;top:4px;width:2px;height:24px;background:rgba(255,255,255,.62)}
.lnum{font-family:var(--mono);font-size:10.8px;text-align:right;color:var(--fg2);
  font-variant-numeric:tabular-nums;line-height:1.5;white-space:nowrap}
.lnum b{color:var(--ac);font-weight:400}
.lnum s{text-decoration:none;color:var(--fg3);font-size:10.5px}
.llegend{display:flex;flex-wrap:wrap;gap:16px;margin:12px 0 2px;font-family:var(--mono);
  font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--fg3)}
.llegend s{display:inline-block;width:16px;height:8px;margin-right:6px;text-decoration:none;
  vertical-align:middle;border-radius:2px}
.llegend .s1{background:rgba(255,107,107,.26);border:1px solid rgba(255,107,107,.4)}
.llegend .s2{background:var(--fg);width:2px;height:12px}
.llegend .s3{background:linear-gradient(90deg,#59606e,#eef1f6)}

/* bar panel */
.panel{margin:22px 0 6px;border:1px solid var(--line);border-radius:14px;padding:20px 20px 16px;
  background:linear-gradient(180deg,rgba(255,255,255,.026),rgba(255,255,255,0))}
.panel h4{margin:0 0 4px;font-size:14.5px;font-weight:600;color:var(--fg)}
.panel .cap{font-size:11px;color:var(--fg3);margin-bottom:16px;font-family:var(--mono);
  letter-spacing:.06em;text-transform:uppercase}
.brow{display:grid;grid-template-columns:200px minmax(0,1fr) 76px;align-items:center;gap:14px;padding:6px 0}
.brow .nm{font-size:13px;color:var(--fg2);display:flex;align-items:center;gap:8px;white-space:nowrap;
  min-width:0;overflow:hidden;text-overflow:ellipsis}
.brow .nm i{width:7px;height:7px;border-radius:2px;background:var(--bc);display:inline-block;flex:0 0 auto}
.track{display:block;height:9px;border-radius:6px;background:rgba(255,255,255,.05);overflow:hidden}
.fill{display:block;height:100%;width:100%;border-radius:6px;transform-origin:left;
  background:linear-gradient(90deg,var(--bc),rgba(255,255,255,.5))}
html.js .panel.rv .fill{transform:scaleX(0)}
html.js .panel.rv.in .fill{transform:none;transition:transform 1.05s cubic-bezier(.2,.8,.25,1)}
.brow .vl{font-family:var(--mono);font-size:12.5px;text-align:right;color:var(--fg);
  font-variant-numeric:tabular-nums}

/* sections */
section.sec{padding:56px 0 6px;scroll-margin-top:calc(56px + 40px)}
.secnum{font-family:var(--mono);font-size:10.5px;letter-spacing:.19em;color:var(--ac)}
.secline{height:1px;background:linear-gradient(90deg,var(--ac),transparent 42%);margin:10px 0 0;
  transform-origin:left}
html.js .sec.rv .secline{transform:scaleX(0)}
html.js .sec.rv.in .secline{transform:none;transition:transform 1s .1s cubic-bezier(.2,.8,.25,1)}
h2{font-family:var(--serif);font-weight:400;font-size:clamp(26px,3.5vw,40px);line-height:1.12;
  letter-spacing:-.018em;margin:8px 0 4px}
h2 .hl{position:relative;display:inline-block;z-index:1}
h2 .hl::after{content:'';position:absolute;left:-.05em;right:-.05em;bottom:.04em;height:.26em;
  background:var(--ac);opacity:.11;border-radius:1px;z-index:-1;transform:scaleX(0);transform-origin:left;
  transition:transform .9s cubic-bezier(.2,.8,.25,1)}
section.sec.in h2 .hl::after{transform:scaleX(1)}
h3{font-weight:600;font-size:17px;margin:32px 0 10px;padding-left:13px;border-left:2px solid var(--ac)}
p{margin:12px 0;color:var(--fg2)}
p,ul,ol{max-width:730px}
strong,b{color:var(--fg);font-weight:600}
hr{border:0;border-top:1px solid var(--line);margin:36px 0}

ul,ol{margin:12px 0;padding-left:22px;color:var(--fg2)}
li{margin:7px 0}
li::marker{color:var(--ac);font-family:var(--mono);font-size:.85em}
ul.clean{list-style:none;padding-left:0}
ul.clean li{position:relative;padding-left:20px}
ul.clean li::before{content:'';position:absolute;left:2px;top:.72em;width:5px;height:5px;
  border-radius:50%;background:var(--ac);box-shadow:0 0 8px var(--ac)}
code{font-family:var(--mono);font-size:.855em;background:rgba(255,255,255,.055);
  border:1px solid var(--line);border-radius:5px;padding:1.5px 6px;color:#9df5e3;
  white-space:normal;overflow-wrap:anywhere}

table{border-collapse:collapse;width:100%;font-size:13.2px;min-width:560px}
.tw{margin:18px 0;border:1px solid var(--line);border-radius:12px;overflow:hidden;
  background:linear-gradient(180deg,rgba(255,255,255,.022),transparent)}
.scroll{overflow-x:auto;scrollbar-width:thin}
thead th{background:rgba(255,255,255,.035);font-family:var(--mono);font-size:10px;
  letter-spacing:.1em;text-transform:uppercase;color:var(--fg3);text-align:left;padding:11px 13px;
  font-weight:400;white-space:nowrap;border-bottom:1px solid var(--line2)}
tbody td{padding:10px 13px;border-bottom:1px solid rgba(255,255,255,.05);color:var(--fg2);
  vertical-align:top}
tbody tr:last-child td{border-bottom:0}
tbody tr{transition:background .25s}
tbody tr:hover{background:rgba(255,255,255,.032)}
tbody tr:hover td:first-child{box-shadow:inset 2px 0 0 var(--ac)}
tbody td:first-child{color:var(--fg);font-weight:500}
td b,td strong{color:var(--fg)}
td code{font-size:.9em}

blockquote{margin:18px 0;padding:14px 17px;border-left:2px solid var(--ac);
  background:linear-gradient(90deg,rgba(255,255,255,.04),transparent);border-radius:0 10px 10px 0;
  color:var(--fg2);font-size:14.8px;max-width:none}
blockquote p{margin:6px 0;max-width:none}
blockquote.warn{border-left-color:#fb7185;
  background:linear-gradient(90deg,rgba(251,113,133,.08),transparent)}
blockquote.warn p{color:#e8d5d5}
blockquote.tip{border-left-color:#5eead4;
  background:linear-gradient(90deg,rgba(94,234,212,.08),transparent)}
a.src{color:var(--fg2);text-decoration:none;border-bottom:1px solid var(--line2);
  font-family:var(--mono);font-size:12px;word-break:break-word;transition:color .25s,border-color .25s}
a.src:hover{color:var(--ac);border-color:var(--ac)}

html.js .rv{opacity:0;transform:translateY(20px)}
html.js .rv.in{opacity:1;transform:none;transition:opacity .8s cubic-bezier(.2,.8,.25,1),
  transform .8s cubic-bezier(.2,.8,.25,1)}
html.js h1 .w.rv{opacity:0;transform:translateY(.4em) rotate(1.5deg)}
html.js h1 .w.rv.in{opacity:1;transform:none;transition:opacity .75s cubic-bezier(.2,.8,.25,1),
  transform .75s cubic-bezier(.2,.8,.25,1)}
html.js tr.rv{transform:translateY(8px)}

footer{margin-top:64px;padding:30px 0 68px;border-top:1px solid var(--line);color:var(--fg3);font-size:12.5px}
footer .fl{display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between}
#up{position:fixed;right:22px;bottom:22px;z-index:55;width:44px;height:44px;border-radius:50%;
  border:1px solid var(--line2);background:rgba(0,0,0,.72);-webkit-backdrop-filter:blur(12px);
  backdrop-filter:blur(12px);color:var(--fg);cursor:pointer;display:grid;place-items:center;
  opacity:0;pointer-events:none;transition:opacity .4s,transform .4s;font-size:15px}
#up.show{opacity:1;pointer-events:auto}
#up:hover{transform:translateY(-3px);border-color:var(--accent)}

.tw.wide table{font-size:12.7px}
.tw.wide thead th{padding:10px 11px;white-space:normal;line-height:1.45}
.tw.wide tbody td{padding:9px 11px}
.tw.wide tbody td:first-child{text-align:center;color:var(--fg3);font-family:var(--mono);font-weight:400}
@media (max-width:900px){
  .kpi{grid-template-columns:repeat(2,minmax(0,1fr))}
  .lrow{grid-template-columns:150px minmax(0,1fr) 168px;gap:12px;padding:11px 14px}
}
@media (max-width:720px){
  body{font-size:16px}
  /* vw-sized blobs shrink to nothing on a phone — pin them to a legible size */
  .aur .a1,.aur .a2,.aur .a3,.aur .a4{width:132vw;height:118vw;max-width:none;max-height:none}
  header.hero{padding:58px 0 20px}
  .wrap{padding:0 18px}
  .qc{grid-template-columns:1fr}
  section.sec{padding:42px 0 6px}
  .lrow{grid-template-columns:minmax(0,1fr);gap:6px;padding:13px 14px}
  .lnum{text-align:left;display:flex;gap:14px}
  .brow{grid-template-columns:118px minmax(0,1fr) 64px;gap:9px}
  .brow .nm{font-size:12px}
}
@media (prefers-reduced-motion:reduce){
  *{animation:none !important;transition:none !important}
  html.js .rv{opacity:1 !important;transform:none !important}
}

/* checklist */
ul.check{list-style:none;padding-left:0;max-width:none;margin:16px 0 20px}
ul.check li{position:relative;margin:0;padding:9px 0 9px 32px;list-style:none;
  border-bottom:1px dashed rgba(255,255,255,.06);color:var(--fg2);font-size:14.8px}
ul.check li:last-child{border-bottom:0}
ul.check li::before{content:'';position:absolute;left:2px;top:10px;width:13px;height:13px;
  border:1.5px solid var(--ac);border-radius:3px;background:rgba(255,255,255,.02)}
ul.check li::after{content:'';position:absolute;left:6.5px;top:13px;width:4px;height:7px;display:none}
/* fenced code */
pre.code{margin:18px 0;padding:15px 17px;border:1px solid var(--line);border-radius:12px;
  background:rgba(255,255,255,.028);overflow-x:auto;font-family:var(--mono);font-size:12.6px;
  line-height:1.75;color:var(--fg);max-width:none}
pre.code code{background:none;border:0;padding:0;color:var(--fg);font-size:inherit;
  white-space:pre;overflow-wrap:normal}
"""
JS = r"""
(function(){
  document.documentElement.className = 'js';
  document.querySelectorAll('h1 .w').forEach(function(w,i){
    w.style.transitionDelay = (0.10 + i*0.07).toFixed(3)+'s';
  });
  var trs = [].slice.call(document.querySelectorAll('.tw tbody tr'));
  trs.forEach(function(tr,i){
    tr.classList.add('rv');
    tr.style.transitionDelay = Math.min(i*28,320)+'ms';
  });
  var lrs = [].slice.call(document.querySelectorAll('.lrow'));
  lrs.forEach(function(r,i){ r.classList.add('rv'); r.style.transitionDelay = (i*70)+'ms'; });
  // ONE rAF-throttled rect sweep. Test "entered OR passed" only: an element already
  // scrolled above the viewport must still reveal, or a jump to the footer strands it.
  var pending = [].slice.call(document.querySelectorAll('.rv'));
  function sweep(){
    var lim = window.innerHeight * 1.02;
    for (var i = pending.length - 1; i >= 0; i--){
      var el = pending[i], r = el.getBoundingClientRect();
      if (r.top < lim){ el.classList.add('in'); pending.splice(i,1); }
    }
  }
  var squeue = false;
  window.addEventListener('scroll', function(){
    if (squeue) return; squeue = true;
    requestAnimationFrame(function(){ sweep(); squeue = false; });
  }, {passive:true});
  window.addEventListener('resize', function(){ requestAnimationFrame(sweep); });
  sweep(); setTimeout(sweep, 80); setTimeout(sweep, 500);
  var tick = setInterval(function(){ sweep(); if (!pending.length) clearInterval(tick); }, 600);
  // backstop reveals only what is already on screen, never the whole page
  setTimeout(function(){
    var lim = window.innerHeight * 1.1;
    pending.slice().forEach(function(el){
      if (el.getBoundingClientRect().top < lim) el.classList.add('in');
    });
  }, 4200);

  function fmt(v, dec){
    var s = v.toFixed(dec), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return p.join(',');
  }
  function runCount(el){
    var target = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-dec')||'0',10);
    var pre = el.getAttribute('data-pre')||'', suf = el.getAttribute('data-suf')||'';
    var dur = 1100, t0 = Date.now();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      el.textContent = pre + fmt(target, dec) + suf; return;
    }
    function step(){
      var k = Math.min(1,(Date.now()-t0)/dur), e = 1-Math.pow(1-k,3);
      el.textContent = pre + fmt(target*e, dec) + suf;
      if (k<1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    setTimeout(function(){ el.textContent = pre + fmt(target, dec) + suf; }, dur+180);
  }
  var cs = [].slice.call(document.querySelectorAll('[data-count]'));
  var seen = [];
  function fire(){
    cs.forEach(function(c){
      if (seen.indexOf(c)>=0) return;
      var r = c.getBoundingClientRect();
      if (r.top < window.innerHeight*1.02){ seen.push(c); runCount(c); }
    });
  }
  window.addEventListener('scroll', fire, {passive:true});
  fire();

  (function(){
    var row = document.querySelector('nav#nav .in');
    if (!row) return;
    function fit(){ row.classList.toggle('fade', row.scrollWidth - row.clientWidth > 2); }
    fit(); window.addEventListener('resize', fit);
  })();

  var bar = document.getElementById('bar'), up = document.getElementById('up');
  var secs = [].slice.call(document.querySelectorAll('section[id]'));
  var navlinks = [].slice.call(document.querySelectorAll('nav#nav a'));
  function onScroll(){
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h>0 ? Math.min(100,(window.scrollY/h)*100) : 0).toFixed(2)+'%';
    up.classList.toggle('show', window.scrollY > 700);
    var cur = null;
    secs.forEach(function(s){ if (s.getBoundingClientRect().top <= 130) cur = s; });
    navlinks.forEach(function(a){ a.classList.toggle('on', !!cur && a.getAttribute('href') === '#'+cur.id); });
  }
  var queued = false;
  window.addEventListener('scroll', function(){
    if (queued) return; queued = true;
    requestAnimationFrame(function(){ onScroll(); queued = false; });
  }, {passive:true});
  onScroll();
  up.addEventListener('click', function(){ window.scrollTo({top:0,behavior:'smooth'}); });
  window.addEventListener('resize', onScroll);
})();
"""


def esc(t: str) -> str:
    return html.escape(t, quote=False)


def inline(t: str) -> str:
    t = esc(t)
    t = re.sub(r"`([^`]+)`", lambda m: f"<code>{m.group(1)}</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![\w*])\*([^*\n]+)\*(?![\w*])", r"<em>\1</em>", t)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^\s)]+)\)",
               r'<a class="src" href="\2" target="_blank" rel="noopener">\1</a>', t)
    t = re.sub(r"(?<![\"'>=])(https?://[^\s<)]+)",
               r'<a class="src" href="\1" target="_blank" rel="noopener">\1</a>', t)
    return t


def table(rows):
    head, body = rows[0], rows[1:]
    cls = "tw wide" if len(head) >= 7 else "tw"
    out = [f'<div class="{cls}"><div class="scroll"><table>', "<thead><tr>"]
    out += [f"<th>{inline(c)}</th>" for c in head]
    out.append("</tr></thead><tbody>")
    for r in body:
        out.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
    out.append("</tbody></table></div></div>")
    return "".join(out)


# ---------------------------------------------------------------- generated blocks
KPI = [
    ("12", "12", "", TEAL, "Setup x&#225;c su&#7845;t cao &#183; b&#7843;ng m&#7909;c 4"),
    ("2", "2", 'data-pre="&#8805;" data-suf="R"', PERI, "TP1 t&#7889;i thi&#7875;u &#183; d&#432;&#7899;i m&#7913;c n&#224;y b&#7887;"),
    ("10", "10", "", VIOLET, "L&#7879;nh thua li&#234;n ti&#7871;p &#273;&#7875; ch&#7841;m s&#224;n ng&#224;y 5% &#183; r&#7911;i ro 0,5%/l&#7879;nh"),
    ("50", "50", 'data-suf="%"', ROSE, "Ch&#7863;ng gi&#225; ph&#7843;i h&#7891;i l&#7841;i &#273;&#7875; h&#242;a khi DCA &#273;&#7873;u lot"),
]


def block_kpi() -> str:
    cells = []
    for raw, shown, attrs, col, label in KPI:
        cells.append(
            f'<div class="kcell rv" style="--ac:{col}">'
            f'<span class="kv" data-count="{raw}" {attrs}>{shown}</span>'
            f'<span class="kl">{label}</span></div>')
    return f'<div class="kpi">{"".join(cells)}</div>'


BARS = {
    "rr": {
        "title": "Winrate ho\u00e0 v\u1ed1n theo R:R",
        "cap": "B\u1ecf qua ph\u00ed v\u00e0 slippage \u00b7 t\u1eeb b\u1ea3ng m\u1ee5c 3.5 \u2014 R:R c\u00e0ng cao, winrate c\u1ea7n c\u00e0ng th\u1ea5p",
        "max": 50.0,
        "items": [
            ("R:R 1 : 1", 50.0, "50,0%", ROSE),
            ("R:R 1,5 : 1", 40.0, "40,0%", "#f472b6"),
            ("R:R 2 : 1", 33.3, "33,3%", VIOLET),
            ("R:R 2,5 : 1", 28.6, "28,6%", PERI),
            ("R:R 3 : 1", 25.0, "25,0%", TEAL),
            ("R:R 4 : 1", 20.0, "20,0%", TEAL),
        ],
    },
    "dca": {
        "title": "L\u1ec7nh DCA \u0111\u1ec1u 0,10 lot v\u00e0ng, c\u00e1ch 5 USD/l\u1ea7n \u2014 t\u00e0i kho\u1ea3n 10.000 $",
        "cap": "L\u1ed7 n\u1ed5i t\u1ea1i \u0111\u00e1y \u00b7 12 l\u1ec7nh = gi\u00e1 \u0111\u00e3 tr\u01b0\u1ee3t 55 USD \u00b7 b\u1ea3ng m\u1ee5c 3.7",
        "max": 33.0,
        "items": [
            ("2 l\u1ec7nh \u00b7 0,20 lot", 0.5, "0,5%", TEAL),
            ("4 l\u1ec7nh \u00b7 0,40 lot", 3.0, "3,0%", TEAL),
            ("6 l\u1ec7nh \u00b7 0,60 lot", 7.5, "7,5%", PERI),
            ("8 l\u1ec7nh \u00b7 0,80 lot", 14.0, "14,0%", VIOLET),
            ("10 l\u1ec7nh \u00b7 1,00 lot", 22.5, "22,5%", ROSE),
            ("12 l\u1ec7nh \u00b7 1,20 lot", 33.0, "33,0%", ROSE),
        ],
    },
}


def block_bars(key: str) -> str:
    spec = BARS[key]
    mx = float(spec["max"])
    rows = []
    for name, v, label, col in spec["items"]:
        pct = max(1.5, min(100.0, v / mx * 100))
        rows.append(
            f'<div class="brow"><span class="nm"><i style="--bc:{col}"></i>{esc(name)}</span>'
            f'<span class="track"><span class="fill" style="width:{pct:.1f}%;--bc:{col}"></span></span>'
            f'<span class="vl">{esc(label)}</span></div>')
    return (f'<div class="panel rv" style="--ac:{TEAL}"><h4>{esc(spec["title"])}</h4>'
            f'<div class="cap">{esc(spec["cap"])}</div>{"".join(rows)}</div>')


def directive(s: str) -> str:
    """`::name` or `::name:arg` — the whole token decides, never a substring."""
    tok = s[2:].split()
    body = tok[0] if tok else ""
    name, _, arg = body.partition(":")
    if name == "kpi":
        return block_kpi()
    if name == "bars" and arg in BARS:
        return block_bars(arg)
    raise SystemExit(f"unknown directive: {s}")


CALLOUT = {"NOTE": "", "TIP": "tip", "WARNING": "warn"}


def md_to_html(md: str) -> str:
    lines = md.split("\n")
    out, i = [], 0
    in_ul = in_ol = in_chk = False
    while i < len(lines):
        s = lines[i].strip()

        # fenced code
        if s.startswith("```"):
            if in_ul:
                out.append("</ul>"); in_ul = False
            if in_ol:
                out.append("</ol>"); in_ol = False
            if in_chk:
                out.append("</ul>"); in_chk = False
            i += 1
            buf = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                buf.append(lines[i].rstrip())
                i += 1
            i += 1
            out.append('<pre class="code"><code>' + esc("\n".join(buf)) + "</code></pre>")
            continue

        # pipe table
        if s.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            if in_ul:
                out.append("</ul>"); in_ul = False
            if in_ol:
                out.append("</ol>"); in_ol = False
            if in_chk:
                out.append("</ul>"); in_chk = False
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                raw = lines[i].strip().strip("|")
                cells = [c.strip() for c in re.split(r"(?<!\\)\|", raw)]
                if not re.match(r"^[\s:|-]+$", raw):
                    rows.append(cells)
                i += 1
            if rows:
                out.append(table(rows))
            continue

        is_chk = s.startswith("- [ ]") or s.startswith("- [x]")
        is_ul = (s.startswith("- ") or s.startswith("* ")) and not is_chk
        is_ol = bool(re.match(r"^\d+\.\s", s))
        if in_ul and not is_ul:
            out.append("</ul>"); in_ul = False
        if in_chk and not is_chk:
            out.append("</ul>"); in_chk = False
        if in_ol and not is_ol:
            out.append("</ol>"); in_ol = False

        if not s:
            i += 1
            continue
        if s.startswith("::"):
            out.append(directive(s))
        elif s.startswith("> [!"):
            km = re.match(r">\s*\[!(\w+)\]", s)
            kind = km.group(1) if km else "NOTE"
            cls = CALLOUT.get(kind, "")
            attrs = f' class="{cls}"' if cls else ""
            out.append(f"<blockquote{attrs}>")
            i += 1
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip().lstrip(">").strip())
                i += 1
            out.append(f"<p>{inline(' '.join(buf))}</p></blockquote>")
            continue
        elif s.startswith(">"):
            buf = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                t = lines[i].strip().lstrip(">").strip()
                if t:
                    buf.append(inline(t))
                i += 1
            out.append("<blockquote>" + "".join(f"<p>{b}</p>" for b in buf) + "</blockquote>")
            continue
        elif is_chk:
            if not in_chk:
                out.append('<ul class="check">'); in_chk = True
            out.append(f"<li>{inline(s[5:].strip())}</li>")
        elif is_ul:
            if not in_ul:
                out.append('<ul class="clean">'); in_ul = True
            out.append(f"<li>{inline(s[2:])}</li>")
        elif is_ol:
            if not in_ol:
                out.append("<ol>"); in_ol = True
            out.append(f"<li>{inline(re.sub(r'^\d+\.\s', '', s))}</li>")
        elif s.startswith("#### "):
            out.append(f"<h4>{inline(s[5:])}</h4>")
        elif s.startswith("### "):
            out.append(f"<h3>{inline(s[4:])}</h3>")
        elif s.startswith("## "):
            out.append(f"@@H2@@{inline(s[3:])}")
        elif s.startswith("# "):
            out.append(f"@@H1@@{inline(s[2:])}")
        elif re.match(r"^(---+|\*\*\*+)$", s):
            out.append("<hr>")
        else:
            out.append(f"<p>{inline(s)}</p>")
        i += 1
    if in_ul:
        out.append("</ul>")
    if in_ol:
        out.append("</ol>")
    if in_chk:
        out.append("</ul>")
    return "\n".join(out)


def slug(t: str) -> str:
    t = html.unescape(re.sub(r"<[^>]+>", "", t)).lower()
    for accented, plain in [("àáạảãâầấậẩẫăằắặẳẵ", "a"), ("èéẹẻẽêềếệểễ", "e"),
                            ("ìíịỉĩ", "i"), ("òóọỏõôồốộổỗơờớợởỡ", "o"),
                            ("ùúụủũưừứựửữ", "u"), ("ỳýỵỷỹ", "y"), ("đ", "d")]:
        for ch in accented:
            t = t.replace(ch, plain)
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-") or "sec"


DATA = {
    "kicker": "Knowledge base · Price Action & Market Structure",
    "lede": ("Bốn mục, một chương trình: đọc cấu trúc thị trường và thanh khoản, dựng kịch bản "
             "từ khung lớn xuống điểm vào ở khung nhỏ, rồi canh lệnh bằng checklist — kèm bảng "
             "12 setup với điều kiện kích hoạt và điểm vô hiệu hoá cho từng cái."),
    "chips": ["BOS · CHoCH · MSS", "BSL / SSL · Sweep", "OB · FVG · CE 50%",
              "12 setup + invalidation", "R:R tối thiểu 2R", "Futures · CFD · Perp"],
    "quick": [
        ("Cấu trúc", "Đọc thị trường bằng nến đóng", [
            ("BOS", "Đóng nến qua SH/SL cũ"),
            ("CHoCH", "Đóng nến ngược chiều đầu tiên"),
            ("MSS", "CHoCH + displacement"),
            ("Bias", "HTF trước, LTF sau"),
        ]),
        ("Thanh khoản", "Nơi stop nằm", [
            ("BSL / SSL", "Trên đỉnh / dưới đáy"),
            ("EQH / EQL", "Cụm thanh khoản rõ nhất"),
            ("Sweep", "Xuyên level rồi đóng lại trong biên độ"),
            ("IDM", "Mồi nằm trước POI thật"),
        ]),
        ("Vùng giá", "POI để chờ giá về", [
            ("Order Block", "Nến cuối trước displacement"),
            ("FVG", "3 nến, bóng 1–3 rời nhau"),
            ("CE", "50% FVG — điểm vào"),
            ("Breaker", "OB bị phá, đảo vai trò"),
        ]),
        ("Rủi ro", "Luật cứng trước khi bấm", [
            ("R:R tối thiểu", "TP1 ≥ 2R"),
            ("Thi prop", "0,5% / lệnh · 10 lệnh thua = sàn ngày"),
            ("Stop-loss", "Ngoài cấu trúc + buffer ATR"),
            ("DCA đều lot", "Max 4 lệnh · ≤ 3% lỗ nổi"),
        ]),
    ],
    "nav_labels": ["Quy ước", "Nền tảng", "Top-Down", "Kỷ luật", "12 setup", "Phụ lục"],
    "footer_left": "Price Action & Market Structure · knowledge base nội bộ · futures / CFD / perp",
    "footer_right": "Không phải lời khuyên đầu tư",
}


def build() -> None:
    body = md_to_html(MD.read_text(encoding="utf-8"))
    parts = body.split("@@H2@@")
    intro_html = parts[0]
    sections = []
    for p in parts[1:]:
        title, _, rest = p.partition("\n")
        sections.append((title.strip(), rest.strip()))

    m = re.search(r"@@H1@@(.*)", intro_html)
    title = m.group(1) if m else "Price Action & Market Structure"
    rest_intro = intro_html.replace(m.group(0), "").strip() if m else intro_html
    # drop the leading emoji from the H1 title used for the word-reveal headline
    title_plain = re.sub(r"^[^\w]+", "", re.sub(r"<[^>]+>", "", title)).strip()

    labels = DATA["nav_labels"]
    assert len(labels) == len(sections), f"nav_labels={len(labels)} sections={len(sections)}"

    nav, sec_html = [], []
    for idx, (t, body_html) in enumerate(sections, start=1):
        num_m = re.match(r"^(\d+)\.\s+", t)
        num = num_m.group(1) if num_m else f"{idx:02d}"
        head = re.sub(r"^\d+\.\s+", "", t)
        sid = slug(f"{num}-{head}")
        plain = re.sub(r"<[^>]+>", "", head)
        ac = ACCENTS[(idx - 1) % len(ACCENTS)]
        lab = labels[idx - 1]
        nav.append(f'<a href="#{sid}" title="{esc(html.unescape(plain))}">{esc(lab)}</a>')
        sec_html.append(
            f'<section class="sec rv" id="{sid}" style="--ac:{ac}">'
            f'<div class="secnum">§{num} · {esc(lab)}</div>'
            f'<h2><span class="hl">{head}</span></h2><div class="secline"></div>{body_html}</section>')

    qc = ""
    qcols = [TEAL, PERI, VIOLET, ROSE]
    for k, (name, sub, rows) in enumerate(DATA["quick"]):
        body_rows = "".join(
            f'<div class="qrow"><span>{esc(a)}</span><b>{esc(b)}</b></div>' for a, b in rows)
        qc += (f'<div class="qcard rv" style="--ac:{qcols[k % 4]}">'
               f'<span class="qname">{esc(name)}</span>'
               f'<div class="qsub">{esc(sub)}</div>{body_rows}</div>')

    words = []
    for w in title_plain.split(" "):
        if not w:
            continue
        is_em = (w.startswith("*") and w.endswith("*")) or (w.startswith("<em>") and w.endswith("</em>"))
        tw = re.sub(r"</?em>", "", w).strip("*")
        # `title` came out of inline() already escaped — escaping again prints "&amp;amp;"
        words.append(f'<span class="w rv">{f"<em>{tw}</em>" if is_em else tw}</span>')

    out_html = f"""<!doctype html>
<html lang="vi"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(html.unescape(title_plain))}</title>
<meta name="description" content="Price Action &amp; Market Structure: BOS/CHoCH, BSL/SSL, Order Block, FVG; quy trình top-down; checklist kỷ luật và bảng 12 setup kèm invalidation.">
<style>{CSS}</style>
</head><body>
<div class="aur" aria-hidden="true"><i class="a1"></i><i class="a2"></i><i class="a3"></i><i class="a4"></i><i class="a5"></i><div class="grid-bg"></div></div>
<div class="grain" aria-hidden="true"></div>
<div id="bar"></div>
<nav id="nav"><div class="in"><span class="brand">PA · MS</span>{''.join(nav)}</div></nav>
<div class="wrap">
<header class="hero">
  <span class="kick"><span class="dot"></span>{esc(DATA['kicker'])}</span>
  <h1>{''.join(words)}</h1>
  <p class="lede">{esc(DATA['lede'])}</p>
  <div class="metarow">{''.join(f'<span class="chip">{esc(c)}</span>' for c in DATA['chips'])}</div>
  <div class="qc">{qc}</div>
</header>
<main>
{rest_intro}
{''.join(sec_html)}
</main>
<footer><div class="fl"><span>{esc(DATA['footer_left'])}</span>
<span>{esc(DATA['footer_right'])}</span></div></footer>
</div>
<button id="up" aria-label="Lên đầu trang">↑</button>
<script>{JS}</script>
</body></html>
"""
    out_html = out_html.replace(" %", "\u00a0%")
    OUT.write_text(out_html, encoding="utf-8")
    print(f"wrote {OUT} ({len(out_html)/1024:.0f} KB) — {len(sections)} sections, "
          f"{len(BARS)} bar panels, {len(KPI)} kpi cells")


if __name__ == "__main__":
    if "--out" in sys.argv:
        OUT = Path(sys.argv[sys.argv.index("--out") + 1])
    build()
