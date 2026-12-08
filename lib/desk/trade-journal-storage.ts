import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { formatTradePrice } from "@/lib/common/formatting";
import { getMigratedLocalStorageItem, safeJsonParse } from "@/lib/common/storage";

export type TradeJournalGrade = "A+" | "A" | "B" | "C" | "D";
export type TradeJournalEmotion =
  | "Disciplined"
  | "Patient"
  | "FOMO"
  | "Chased"
  | "Revenge"
  | "EarlyExit";

export type TradeJournalEntry = {
  ticket: number;
  tags: string[];
  grade?: TradeJournalGrade;
  emotion?: TradeJournalEmotion;
  notes?: string;
  updatedAt: string;
};

export const COMMON_SMC_TAGS = [
  "FVG (Fair Value Gap)",
  "Order Block (OB)",
  "Liquidity Sweep",
  "MSS / BOS",
  "London Killzone",
  "New York Killzone",
  "Asia Range Sweep",
  "Silver Bullet",
  "Trend Follow",
  "Breakout",
  "Mean Reversion",
  "News Volatility",
] as const;

export const COMMON_EMOTIONS: { id: TradeJournalEmotion; labelVi: string; labelEn: string; color: string }[] = [
  { id: "Disciplined", labelVi: "Kỷ luật", labelEn: "Disciplined", color: "emerald" },
  { id: "Patient", labelVi: "Kiên nhẫn", labelEn: "Patient", color: "cyan" },
  { id: "FOMO", labelVi: "FOMO / Vào vội", labelEn: "FOMO", color: "amber" },
  { id: "Chased", labelVi: "Đuổi giá", labelEn: "Chased", color: "orange" },
  { id: "EarlyExit", labelVi: "Chốt non", labelEn: "Early Exit", color: "yellow" },
  { id: "Revenge", labelVi: "Cay cú / Gỡ gạc", labelEn: "Revenge", color: "rose" },
];

const STORAGE_KEY = "charterm:trade-journal-notes";
const LEGACY_STORAGE_KEY = "chat-lab:trade-journal-notes";

export function getJournalEntries(): Record<number, TradeJournalEntry> {
  if (typeof window === "undefined") return {};
  const raw = getMigratedLocalStorageItem(STORAGE_KEY, LEGACY_STORAGE_KEY);
  return safeJsonParse<Record<number, TradeJournalEntry>>(raw, {});
}

export function saveJournalEntry(
  ticket: number,
  data: Partial<Omit<TradeJournalEntry, "ticket" | "updatedAt">>
): TradeJournalEntry {
  const current = getJournalEntries();
  const existing = current[ticket] || {
    ticket,
    tags: [],
    updatedAt: new Date().toISOString(),
  };

  const updated: TradeJournalEntry = {
    ...existing,
    ...data,
    ticket,
    updatedAt: new Date().toISOString(),
  };

  current[ticket] = updated;

  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(current);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.dispatchEvent(
        new CustomEvent("trade-journal-updated", {
          detail: { ticket, entry: updated },
        })
      );

      // Asynchronous background sync to server storage kv
      fetch("/api/storage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: STORAGE_KEY, value: serialized }),
      }).catch(() => {
        // Silently ignore if offline or LAN storage unreachable
      });
    } catch {
      // ignore storage quota issues
    }
  }

  return updated;
}

export function deleteJournalEntry(ticket: number): void {
  const current = getJournalEntries();
  if (!current[ticket]) return;
  delete current[ticket];

  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(current);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      window.dispatchEvent(
        new CustomEvent("trade-journal-updated", { detail: { ticket, deleted: true } })
      );
      fetch("/api/storage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: STORAGE_KEY, value: serialized }),
      }).catch(() => {});
    } catch {}
  }
}

/**
 * Export journal trades & reflections to CSV file
 */
export function exportJournalToCsv(
  trades: Mt5HistoryTrade[],
  entries: Record<number, TradeJournalEntry>
): void {
  if (typeof window === "undefined") return;

  const headers = [
    "Ticket",
    "Symbol",
    "Type",
    "Volume",
    "Open Price",
    "Close Price",
    "SL",
    "TP",
    "Profit",
    "Swap",
    "Commission",
    "Open Time",
    "Close Time",
    "Grade",
    "Emotion",
    "Tags",
    "Notes",
  ];

  const rows = trades.map((t) => {
    const entry = entries[t.ticket];
    const cleanNotes = (entry?.notes || "").replace(/"/g, '""');
    const cleanTags = (entry?.tags || []).join("; ").replace(/"/g, '""');

    return [
      t.ticket,
      t.symbol,
      t.type,
      t.volume,
      t.openPrice,
      t.closePrice,
      t.sl ?? "",
      t.tp ?? "",
      t.profit,
      t.swap,
      t.commission,
      t.openTime || "",
      t.closeTime,
      entry?.grade || "",
      entry?.emotion || "",
      `"${cleanTags}"`,
      `"${cleanNotes}"`,
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = `trade-journal-${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export journal trades & reflections to formatted Markdown file
 */
export function exportJournalToMarkdown(
  trades: Mt5HistoryTrade[],
  entries: Record<number, TradeJournalEntry>,
  isVi = true
): void {
  if (typeof window === "undefined") return;

  const dateStr = new Date().toISOString().slice(0, 10);
  let md = isVi
    ? `# Nhật Ký Giao Dịch MT5 (Trade Journal)\n\n*Ngày xuất dữ liệu: ${new Date().toLocaleString("vi-VN")}*\n\n`
    : `# MT5 Trade Journal & Reflections\n\n*Export Date: ${new Date().toLocaleString("en-US")}*\n\n`;
  // Summary statistics
  const totalTrades = trades.length;
  const wins = trades.filter((t) => t.profit > 0).length;
  const totalProfit = trades.reduce((sum, t) => sum + t.profit, 0);
  const winRate = totalTrades > 0 ? ((wins / totalTrades) * 100).toFixed(1) : "0.0";

  if (isVi) {
    md += `## 1. Tổng Quan Hiệu Suất\n\n`;
    md += `- **Tổng số lệnh:** ${totalTrades}\n`;
    md += `- **Số lệnh thắng:** ${wins} (${winRate}%)\n`;
    md += `- **Lợi nhuận ròng:** ${totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)} USD\n\n`;

    md += `## 2. Bảng Danh Sách Lệnh\n\n`;
    md += `| Ticket | Cặp | Loại | Volume | Giá Vào | Giá Thoát | P/L ($) | Grade | Setup Tags | Trạng thái tâm lý |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
  } else {
    md += `## 1. Performance Overview\n\n`;
    md += `- **Total Trades:** ${totalTrades}\n`;
    md += `- **Winning Trades:** ${wins} (${winRate}%)\n`;
    md += `- **Net Profit:** ${totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)} USD\n\n`;

    md += `## 2. Trade Log Table\n\n`;
    md += `| Ticket | Symbol | Type | Volume | Entry Price | Exit Price | P/L ($) | Grade | Setup Tags | Psychological State |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
  }

  for (const t of trades) {
    const entry = entries[t.ticket];
    const tags = entry?.tags?.length ? entry.tags.join(", ") : "-";
    const grade = entry?.grade || "-";
    const emotion = entry?.emotion || "-";
    const pnl = `${t.profit >= 0 ? "+" : ""}${t.profit.toFixed(2)}`;
    md += `| #${t.ticket} | ${t.symbol} | ${t.type} | ${t.volume} | ${formatTradePrice(t.openPrice, t.symbol)} | ${formatTradePrice(t.closePrice, t.symbol)} | ${pnl} | ${grade} | ${tags} | ${emotion} |\n`;
  }

  md += isVi
    ? `\n## 3. Chi Tiết Bài Học & Phản Tư (Reflections)\n\n`
    : `\n## 3. Detailed Lessons & Reflections\n\n`;
  for (const t of trades) {
    const entry = entries[t.ticket];
    if (entry?.notes || (entry?.tags && entry.tags.length > 0)) {
      if (isVi) {
        md += `### Lệnh #${t.ticket} — ${t.symbol} (${t.type} ${t.volume} Lot)\n\n`;
        md += `- **Thời gian:** ${t.openTime || "N/A"} → ${t.closeTime}\n`;
        md += `- **Kết quả:** ${t.profit >= 0 ? "+" : ""}${t.profit.toFixed(2)} USD\n`;
        if (entry.grade) md += `- **Đánh giá (Grade):** ${entry.grade}\n`;
        if (entry.emotion) md += `- **Tâm lý:** ${entry.emotion}\n`;
        if (entry.tags && entry.tags.length > 0) md += `- **Setup Tags:** ${entry.tags.join(", ")}\n`;
        if (entry.notes) {
          md += `\n**Ghi chú phản tư:**\n\n> ${entry.notes.replace(/\n/g, "\n> ")}\n`;
        }
        md += `\n---\n\n`;
      } else {
        md += `### Trade #${t.ticket} — ${t.symbol} (${t.type} ${t.volume} Lot)\n\n`;
        md += `- **Execution Window:** ${t.openTime || "N/A"} → ${t.closeTime}\n`;
        md += `- **Outcome:** ${t.profit >= 0 ? "+" : ""}${t.profit.toFixed(2)} USD\n`;
        if (entry.grade) md += `- **Execution Grade:** ${entry.grade}\n`;
        if (entry.emotion) md += `- **Psychological State:** ${entry.emotion}\n`;
        if (entry.tags && entry.tags.length > 0) md += `- **Setup Tags:** ${entry.tags.join(", ")}\n`;
        if (entry.notes) {
          md += `\n**Reflections & Rationale:**\n\n> ${entry.notes.replace(/\n/g, "\n> ")}\n`;
        }
        md += `\n---\n\n`;
      }
    }
  }

  const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `trade-journal-${dateStr}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
