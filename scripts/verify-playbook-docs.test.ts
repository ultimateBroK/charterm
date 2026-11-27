import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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
