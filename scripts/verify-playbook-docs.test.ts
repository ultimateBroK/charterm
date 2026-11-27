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
