import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "..");
export const MD_PATH = path.join(ROOT, "docs/trading-guide/price-action-playbook-2026.md");
export const HTML_PATH = path.join(ROOT, "docs/trading-guide/price-action-playbook-2026.html");

export function readPlaybookFiles() {
  return {
    md: readFileSync(MD_PATH, "utf8"),
    html: readFileSync(HTML_PATH, "utf8"),
  };
}

describe("Task 1: Chapters 1-4 domain accuracy (MD & HTML)", () => {
  test("fixes typos and casing (retail, ICT)", () => {
    const { md, html } = readPlaybookFiles();
    expect(md).not.toContain("retaill");
    expect(html).not.toContain("retaill");
    expect(md).not.toMatch(/\bIct\b/);
    expect(html).not.toMatch(/\bIct\b/);
  });

  test("removes Ch 1.2 self-contradiction praising 3-touch demand zone", () => {
    const { md, html } = readPlaybookFiles();
    expect(md).not.toContain("vùng cầu đã phản ứng 3 lần");
    expect(html).not.toContain("vùng cầu đã phản ứng 3 lần");
  });

  test("states Lo-Mamaysky-Wang & Osler SR 125 accurately with year 2001 / JoF 2003", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("nhưng không phải cây nến nào cũng vậy");
      expect(doc).toContain("10 mẫu hình biểu đồ");
      expect(doc).toContain("2001");
      expect(doc).toContain("2003");
      expect(doc).toContain("chốt lời");
      expect(doc).toContain("ngay phía ngoài");
    }
  });

  test("requires body dominance for displacement and fixes HTML Step 2 50% body rule", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).toContain("thân ≥ 60");
    }
    expect(html).not.toContain("Thân quanh 50%: cân bằng, chờ");
  });

  test("replaces broken 3/5 structure-break vote with 2 mandatory gates + 3 quality checks", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("Chỉ khi 3/5 trở lên");
      expect(doc).not.toContain("3/5 câu hỏi");
      expect(doc).toContain("2 điều kiện bắt buộc");
      expect(doc).toContain("body close");
    }
  });

  test("fixes OTE taxonomy (2 halves + OTE 0,62 – 0,705 – 0,79)", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("Chia range làm ba vùng");
      expect(doc).toContain("0,62 – 0,705 – 0,79");
    }
  });

  test("fixes Inversion FVG invalidation column, OB MT weakening vs invalidation, and Breaker vs Mitigation", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("| Chỉ dùng sau khi có close xác nhận qua vùng |");
      expect(doc).not.toContain("<td>Chỉ dùng sau khi có close xác nhận qua vùng</td>");
      expect(doc).toContain("Mitigation Block");
      expect(doc).toContain("biên xa");
    }
  });
});

describe("Task 2: Chapters 5-7 sessions, setups & execution (MD & HTML)", () => {
  test("syncs NY AM killzone to 08:30-11:00 NY (19:30-22:00 VN), includes NY Lunch & EST winter +1h note", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).toContain("08:30 – 11:00");
      expect(doc).toContain("19:30 – 22:00");
      expect(doc).toContain("NY Lunch");
      expect(doc).toContain("EST");
      expect(doc).toContain("+1 giờ");
    }
    expect(html).toContain("left:81.250%;width:10.417%");
  });

  test("unifies high-impact news blackout to 30 minutes before and fixes Ch 6.7 units", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("Đứng ngoài 5–15 phút");
      expect(doc).toContain("30 phút trước");
      expect(doc).not.toContain("chỉ 30 điểm là BSL");
      expect(doc).not.toContain("tin CPI ra sau đó 40 phút");
    }
  });

  test("fixes MD/HTML setup count and 6.5 Bối cảnh / 6.6 TIP parity", () => {
    const { md, html } = readPlaybookFiles();
    expect(html).not.toContain("5 setup, 3 model");
    expect(html).toContain("6 setup, 3 model");
    const md65 = md.slice(md.indexOf("### 6.5"), md.indexOf("### 6.6"));
    expect(md65).toContain("| Bối cảnh |");
    expect(html).toContain("Mẹo thực chiến OTE");
  });

  test("fixes Confirmation model stop-order contradiction and Short Bid/Ask spread buffer", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("Chờ nến đóng cửa qua đỉnh/đáy nến tín hiệu rồi vào bằng stop order");
      expect(doc).not.toContain("Chờ nến đóng cửa vượt đỉnh/đáy nến tín hiệu rồi vào bằng stop order");
      expect(doc).not.toContain("cộng 0,1–0,3 × spread hiện tại");
      expect(doc).toContain("1,0–1,5 × spread");
      expect(doc).toContain("Ask");
    }
  });
});

describe("Task 3: Chapters 8-10 risk, sizing, DCA, scorecard & SOP (MD & HTML)", () => {
  test("fixes IEEE-754 rounding in Table 8.2 (+0,13R and +0,58R)", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("+0,12R");
      expect(doc).not.toContain("+0,57R");
      expect(doc).toContain("+0,13R");
      expect(doc).toContain("+0,58R");
    }
  });

  test("removes backwards < 0.01 lot stop-widening advice and clarifies USD vs MT5 point", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("chọn stop rộng hơn để lot khớp");
      expect(doc).not.toContain("giá trị điểm");
      expect(doc).toContain("1 point MT5");
      expect(doc).toContain("Kích thước hợp đồng");
    }
  });

  test("reconciles 8.7 DCA intro (0,125 lot = 200 USD = 0,40%) and adds prop-firm warning", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("risk 0,5% = 250 USD, entry 4.160, stop 4.144 (16 USD) → **0,125 lot**");
      expect(doc).not.toContain("risk 0,5% = 250 USD, entry 4.160, stop 4.144 (16 USD) → <strong>0,125 lot</strong>");
      expect(doc).toContain("200 USD");
      expect(doc).toContain("0,40%");
      expect(doc).toContain("martingale");
    }
  });

  test("adds hard-veto gates & 2-touch rule to 9.2, fixes 9.6 daily -2R & PSH typo in 10.1", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).toContain("Điều kiện bắt buộc");
      expect(doc).toContain("giá tại đúng vùng đã đánh dấu");
      expect(doc).not.toContain("đã test 1 lần = 1, đã test 3+ = 0");
      expect(doc).toContain("đã test 2+ lần = 0");
      expect(doc).not.toContain("2 lệnh thua hoặc −1R");
      expect(doc).toContain("2 lệnh thua hoặc −2R");
      expect(doc).not.toContain("PSH/PDH/PDL");
    }
    expect(html).toContain("≥ 7 điểm VÀ đủ 5 điều kiện bắt buộc (vùng/SL/2R/size/tin): vào lệnh.");
  });
});

describe("Task 4: Chapters 11-14 scenarios, metrics, hubs & glossary (MD & HTML)", () => {
  test("fixes Scenario A stop outside supply (4.220), entry 4.190, floored 0,08 lot, and valid partial 4.155 -> 4.160", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("4.212");
      expect(doc).not.toContain("chỉ về 4.150 rồi đảo: chốt partial 50% ở 1R (4.148)");
      expect(doc).toContain("4.220");
      expect(doc).toContain("4.190");
      expect(doc).toContain("0,08 lot");
      expect(doc).toContain("4.155");
    }
  });

  test("fixes Scenario B to score Grade A (sideways D1 + no red news) with floored 0,15 lot", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("do dữ liệu việc làm Mỹ, giá đóng cửa dưới 4.094");
      expect(doc).toContain("0,15 lot");
      expect(doc).toContain("giá giảm chạm 4.094");
    }
  });

  test("fixes Max Drawdown, MAE/MFE, Profit Factor, Expectancy, off-killzone hours & glossary terms", () => {
    const { md, html } = readPlaybookFiles();
    for (const doc of [md, html]) {
      expect(doc).not.toContain("Đáy tài khoản sâu nhất");
      expect(doc).toContain("đỉnh vốn");
      expect(doc).not.toContain("trước khi đạt target");
      expect(doc).not.toContain("Lệnh lúc 22h–01h");
      expect(doc).not.toContain("tương quan lãi–rủi ro");
      expect(doc).toContain("tỉ lệ lợi nhuận/rủi ro");
      expect(doc).not.toContain("kèm khái niệm chỉ báo cổ điển");
      expect(doc).toContain("/macro?tab=calendar");
      expect(doc).toContain("/portfolio?tab=backtest");
      expect(doc).toContain("/playbook");
    }
    expect(md).toContain("\\|Tổng lỗ\\|");
    expect(md).toContain("\\|R_lỗ_TB\\|");
    expect(html).toContain("|Tổng lỗ|");
    expect(html).toContain("|R_lỗ_TB|");
    const renderedMd = Bun.markdown.html(md);
    expect(renderedMd).toContain("Lãi/lỗ kỳ vọng trung bình mỗi lệnh");
    expect(renderedMd).toContain("&gt; 1,3 là dùng được");
  });
});

function createClassList() {
  const set = new Set<string>();
  return {
    add: (...cls: string[]) => cls.forEach((c) => set.add(c)),
    remove: (...cls: string[]) => cls.forEach((c) => set.delete(c)),
    toggle: (c: string, force?: boolean) => {
      if (force === undefined) {
        if (set.has(c)) set.delete(c);
        else set.add(c);
      } else if (force) {
        set.add(c);
      } else {
        set.delete(c);
      }
    },
    contains: (c: string) => set.has(c),
  };
}

function createMockElement(initialValue = "") {
  const listeners: Record<string, Array<() => void>> = {};
  return {
    value: initialValue,
    checked: false,
    innerHTML: "",
    textContent: "",
    style: {} as Record<string, string>,
    classList: createClassList(),
    addEventListener(ev: string, fn: () => void) {
      (listeners[ev] ??= []).push(fn);
    },
    dispatch(ev: string) {
      for (const fn of listeners[ev] ?? []) fn();
    },
  };
}

describe("Task 5: HTML links, Ch 8 bar charts, calculator & checklist JS", () => {
  test("has zero stray &gt; in href attributes and all relative repo links exist on disk", () => {
    const { html } = readPlaybookFiles();
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
    for (const h of hrefs) {
      expect(h).not.toContain("&gt;");
      expect(h).not.toContain(">");
      if (!h.startsWith("#") && !h.startsWith("http://") && !h.startsWith("https://")) {
        const cleanHref = h.split(/[?#]/)[0]!;
        if (cleanHref) {
          const resolved = path.resolve(path.dirname(HTML_PATH), cleanHref);
          expect(existsSync(resolved)).toBe(true);
        }
      }
    }
  });

  test("fixes Ch 8 HTML bar chart caption, adds 1:2,5, and does not draw -0,10R as positive bar", () => {
    const { html } = readPlaybookFiles();
    expect(html).not.toContain("Dưới 40% là vùng nguy hiểm");
    expect(html).toContain("Trên 40%");
    const panel2Start = html.indexOf("Kỳ vọng mỗi lệnh ở tỉ lệ thắng 45%");
    const panel2End = html.indexOf("Thiệt hại khi nhồi lệnh đều lot");
    const panel2 = html.slice(panel2Start, panel2End);
    expect(panel2).toContain("1:2,5");
    expect(panel2).toContain("+0,58R");
    expect(panel2).not.toContain('width:8.0%;--bc:#ff6b81');
  });

  test("calculator JS computes 2R from actual floored risk, keeps <small> units, and fixes <0.01 warning", () => {
    const { html } = readPlaybookFiles();
    expect(html).not.toContain("Hãy nới stop theo cấu trúc hoặc giảm rủi ro");
    expect(html).not.toContain("out2R.textContent = (riskUsd*2)");
    expect(html).toContain("actual*2");
    expect(html).toContain("<small>lot</small>");
    expect(html).toContain("<small>USD</small>");
  });

  test("interactive 10.2 checklist enforces hard-veto gates on mandatory questions", () => {
    const { html } = readPlaybookFiles();
    expect(html).toContain('data-veto="1"');
    expect(html).toContain("vetoFail");
  });

  test("executes embedded position size calculator JS with default and tiny accounts", () => {
    const { html } = readPlaybookFiles();
    const start = html.indexOf("/* ---------- position size calculator ---------- */");
    const end = html.indexOf("/* ---------- interactive 9-point checklist ---------- */");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const calcScript = html.slice(start, end);

    const bal = createMockElement("50000");
    const risk = createMockElement("0.5");
    const stop = createMockElement("16");
    const contract = createMockElement("100");
    const outLot = createMockElement();
    const outRisk = createMockElement();
    const out2R = createMockElement();
    const outActual = createMockElement();
    const warn = createMockElement();
    const hot = createMockElement();

    const selectors: Record<string, ReturnType<typeof createMockElement>> = {
      '[data-in="balance"]': bal,
      '[data-in="risk"]': risk,
      '[data-in="stop"]': stop,
      '[data-in="contract"]': contract,
      '[data-out="lot"]': outLot,
      '[data-out="risk"]': outRisk,
      '[data-out="2r"]': out2R,
      '[data-out="actual"]': outActual,
      ".calc-warn": warn,
      ".co.hot": hot,
    };
    const mockBox = { querySelector: (sel: string) => selectors[sel] ?? null };
    const mockDoc = {
      querySelectorAll: (sel: string) => (sel === "[data-calc]" ? [mockBox] : []),
    };

    new Function("document", calcScript)(mockDoc);

    expect(outLot.innerHTML).toBe("0.15<small>lot</small>");
    expect(outRisk.innerHTML).toBe("250<small>USD</small>");
    expect(outActual.innerHTML).toBe("240<small>USD</small>");
    expect(out2R.innerHTML).toBe("480<small>USD</small>");
    expect(hot.classList.contains("hot")).toBe(true);
    expect(warn.classList.contains("on")).toBe(false);

    bal.value = "500";
    bal.dispatch("input");
    expect(outLot.innerHTML).toBe("0.00<small>lot</small>");
    expect(outActual.innerHTML).toBe("0<small>USD</small>");
    expect(out2R.innerHTML).toBe("0<small>USD</small>");
    expect(warn.classList.contains("on")).toBe(true);
    expect(warn.textContent).toContain("0,01");
    expect(warn.textContent).not.toContain("nới stop theo cấu trúc");

    bal.value = "29000";
    risk.value = "1";
    stop.value = "10";
    contract.value = "100";
    bal.dispatch("input");
    expect(outLot.innerHTML).toBe("0.29<small>lot</small>");
  });

  test("executes embedded 10.2 checklist JS and enforces hard-veto gates", () => {
    const { html } = readPlaybookFiles();
    const checkHtmlStart = html.indexOf('<div class="check" data-check');
    const checkHtmlEnd = html.indexOf("<h3>10.3", checkHtmlStart);
    const checkHtml = html.slice(checkHtmlStart, checkHtmlEnd);
    const labelAttrs = [...checkHtml.matchAll(/<label class="ck"([^>]*)>/g)].map((m) => m[1]!);
    expect(labelAttrs).toHaveLength(9);

    const start = html.indexOf("/* ---------- interactive 9-point checklist ---------- */");
    const end = html.indexOf("})();", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const checkScript = html.slice(start, end);

    const meter = createMockElement();
    const verdict = createMockElement();
    const reset = createMockElement();
    const checkboxes = labelAttrs.map((attrs) => {
      const wMatch = attrs.match(/data-w="([^"]+)"/);
      const vetoMatch = attrs.match(/data-veto="([^"]+)"/);
      const row = {
        getAttribute: (name: string) => {
          if (name === "data-w") return wMatch ? wMatch[1]! : null;
          if (name === "data-veto") return vetoMatch ? vetoMatch[1]! : null;
          return null;
        },
      };
      return Object.assign(createMockElement(), {
        closest: (sel: string) => (sel === ".ck" ? row : null),
      });
    });

    const mockBox = {
      getAttribute: (name: string) => {
        if (name === "data-total") return "9";
        if (name === "data-pass") return "7";
        return null;
      },
      querySelectorAll: (sel: string) => (sel === 'input[type="checkbox"]' ? checkboxes : []),
      querySelector: (sel: string) => {
        if (sel === ".meter i") return meter;
        if (sel === ".verdict") return verdict;
        if (sel === ".reset") return reset;
        return null;
      },
    };
    const mockDoc = {
      querySelectorAll: (sel: string) => (sel === "[data-check]" ? [mockBox] : []),
    };

    new Function("document", checkScript)(mockDoc);

    // Check 7 boxes while leaving mandatory veto #6 (SL, index 5) and #7 (>=2R, index 6) unchecked
    for (const idx of [0, 1, 2, 3, 4, 7, 8]) {
      checkboxes[idx]!.checked = true;
    }
    checkboxes[0]!.dispatch("change");
    expect(verdict.innerHTML).toContain("BỎ — thiếu điều kiện bắt buộc");
    expect(verdict.innerHTML).not.toContain("VÀO LỆNH");
    expect(verdict.classList.contains("no")).toBe(true);
    expect(verdict.classList.contains("ok")).toBe(false);

    // Reset, then check all 5 veto boxes (#2,#6,#7,#8,#9 -> indices 1,5,6,7,8) + 2 non-veto (0,2) = 7/9
    reset.dispatch("click");
    for (const idx of [0, 1, 2, 5, 6, 7, 8]) {
      checkboxes[idx]!.checked = true;
    }
    checkboxes[1]!.dispatch("change");
    expect(verdict.innerHTML).toContain("VÀO LỆNH");
    expect(verdict.classList.contains("ok")).toBe(true);
  });
});

describe("Task 6: HTML SVG geometry & domain accuracy", () => {
  test("Ch 2 candle SVG uses green bullish gradient matching 'tô xanh'", () => {
    const { html } = readPlaybookFiles();
    const sec2 = html.slice(html.indexOf('id="sec-2-giai-phau-cay-nen"'), html.indexOf('id="sec-3-cau-truc-thi-truong"'));
    expect(sec2).toContain('stop-color="#3ddc97"');
    expect(sec2).not.toContain('id="cg2" x1="0" y1="0" x2="1" y2="0">\n      <stop offset="0" stop-color="#8b7bff"');
  });

  test("Ch 3 structure SVG does not mislabel initial swing as HH or final pullback as confirmed HL", () => {
    const { html } = readPlaybookFiles();
    const sec3 = html.slice(html.indexOf('id="sec-3-cau-truc-thi-truong"'), html.indexOf('id="sec-4-vung-gia-thanh-khoan"'));
    expect(sec3).not.toContain('<text x="126" y="108" text-anchor="middle">HH</text>');
    expect(sec3).not.toContain('<text x="490" y="140" text-anchor="middle">HL</text>');
    expect(sec3).not.toContain('x="624"');
    expect(sec3).not.toContain("nếu đóng cửa dưới Protected HL");
    expect(sec3).toContain('x1="280" y1="92" x2="399" y2="92"');
  });

  test("Ch 4 S/R band SVG probes inside y=132..166 band rather than hovering above y=132", () => {
    const { html } = readPlaybookFiles();
    const sec4 = html.slice(html.indexOf('id="sec-4-vung-gia-thanh-khoan"'), html.indexOf('id="sec-5-thoi-diem-phien"'));
    expect(sec4).not.toContain('cy="130"');
  });

  test("Ch 5 London SVG has valid non-overlapping bullish FVG (y=118..138, CE=128) and visual R:R >= 2.0", () => {
    const { html } = readPlaybookFiles();
    const sec5 = html.slice(html.indexOf('id="sec-5-thoi-diem-phien"'), html.indexOf('id="sec-6-bo-setup-cot-loi"'));
    expect(sec5).toContain('y="118" width="42" height="20"');
    expect(sec5).toContain('y1="128" x2="348" y2="128"');
    expect(sec5).toContain('y1="16" x2="620" y2="16"');
    expect(sec5).toContain('y2="184"');
    expect((128 - 16) / (184 - 128)).toBeGreaterThanOrEqual(2.0);
  });

  test("Ch 6.6 SMC 'A' SVG draws EQH at y=84 and true wick-to-wick bearish FVG at y=112..138 (CE=125)", () => {
    const { html } = readPlaybookFiles();
    const sec6 = html.slice(html.indexOf('id="sec-6-bo-setup-cot-loi"'), html.indexOf('id="sec-7-ba-cach-vao-lenh"'));
    expect(sec6).toContain('y1="84" x2="660" y2="84"');
    expect(sec6).toContain('y="112" width="72" height="26"');
    expect(sec6).toContain('y1="125" x2="424" y2="125"');
  });

  test("Ch 7 Entry Models SVG strictly orders stop distance Model 3 < Model 2 < Model 1 and touches resistance y=136", () => {
    const { html } = readPlaybookFiles();
    const sec7 = html.slice(html.indexOf('id="sec-7-ba-cach-vao-lenh"'), html.indexOf('id="sec-8-stop-loss-quan-tri-von"'));
    const m1 = sec7.match(/data-only="0"[\s\S]*?y1="(\d+)"[\s\S]*?y1="(\d+)"/);
    const m2 = sec7.match(/data-only="1"[\s\S]*?y1="(\d+)"[\s\S]*?y1="(\d+)"/);
    const m3 = sec7.match(/data-only="2"[\s\S]*?y1="(\d+)"[\s\S]*?y1="(\d+)"/);
    expect(m1 && m2 && m3).toBeTruthy();
    const r1 = Number(m1![2]) - Number(m1![1]);
    const r2 = Number(m2![2]) - Number(m2![1]);
    const r3 = Number(m3![2]) - Number(m3![1]);
    expect(r3).toBeLessThan(r2);
    expect(r2).toBeLessThan(r1);
    expect(sec7).toContain('x1="278" y1="106" x2="278" y2="142"');
  });
});
