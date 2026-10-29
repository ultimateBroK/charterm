import { tool, zodSchema } from "ai";
import { z } from "zod";

import { getMt5DataForTools } from "@/lib/mt5/service";

export const ExportTradeJournalInputSchema = z.object({
  period: z
    .enum(["today", "this_week", "this_month", "all"])
    .default("today")
    .describe("Khoảng thời gian cần xuất nhật ký: 'today' (hôm nay), 'this_week' (tuần này), 'this_month' (tháng này)."),
  title: z
    .string()
    .optional()
    .describe("Tiêu đề tùy chọn cho báo cáo nhật ký (vd: Nhật ký Trade Vàng ngày 11/08)."),
});

export type ExportTradeJournalInput = z.infer<typeof ExportTradeJournalInputSchema>;

export const exportTradeJournalTool = tool({
  description:
    "Tổng hợp danh sách các lệnh đã đóng trên MT5 trong khoảng thời gian chỉ định và tạo Báo cáo Nhật ký Giao dịch (Trading Journal) hoàn chỉnh ở định dạng Markdown.",
  inputSchema: zodSchema(ExportTradeJournalInputSchema),
  execute: async ({ period = "today", title }: ExportTradeJournalInput) => {
    try {
      const mt5Res = await getMt5DataForTools();
      let history = mt5Res.history || [];
      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];

      if (period === "today") {
        history = history.filter((h) => h.closeTime.startsWith(todayStr) || Boolean(h.openTime?.startsWith(todayStr)));
      } else if (period === "this_week") {
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7;
        startOfWeek.setDate(startOfWeek.getDate() - day + 1);
        startOfWeek.setHours(0, 0, 0, 0);
        history = history.filter((h) => {
          const t = new Date(h.closeTime || h.openTime || "").getTime();
          return t >= startOfWeek.getTime();
        });
      } else if (period === "this_month") {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        history = history.filter((h) => {
          const t = new Date(h.closeTime || h.openTime || "").getTime();
          return t >= startOfMonth.getTime();
        });
      }

      if (history.length === 0) {
        return {
          period,
          totalTrades: 0,
          tradeCount: 0,
          totalPnl: 0,
          totalNetProfit: 0,
          winRate: 0,
          trades: [],
          journalMarkdown: `### 📓 NHẬT KÝ GIAO DỊCH (${period.toUpperCase()})\n\nKhông có vị thế nào được hoàn tất trong khoảng thời gian được chọn.`,
        };
      }

      let totalPnl = 0;
      let winningCount = 0;

      const structuredTrades: Array<{
        ticket: number;
        symbol: string;
        type: "BUY" | "SELL";
        volume: number;
        openPrice: number;
        closePrice: number;
        profit: number;
        openTime?: string;
        closeTime?: string;
        comment?: string;
      }> = [];

      const tradeRows = history.map((h) => {
        const netPnl = (h.profit || 0) + (h.swap || 0) + (h.commission || 0);
        totalPnl += netPnl;
        if (netPnl > 0) winningCount++;

        structuredTrades.push({
          ticket: h.ticket,
          symbol: h.symbol,
          type: h.type,
          volume: h.volume,
          openPrice: h.openPrice,
          closePrice: h.closePrice,
          profit: parseFloat(netPnl.toFixed(2)),
          openTime: h.openTime,
          closeTime: h.closeTime,
          comment: h.comment,
        });

        const icon = netPnl >= 0 ? "🟢" : "🔴";
        const formattedNet = `${netPnl >= 0 ? "+" : ""}$${netPnl.toFixed(2)}`;
        const openTimeFormatted = h.openTime ? h.openTime.split("T")[1]?.slice(0, 5) || h.openTime : "-";
        const closeTimeFormatted = h.closeTime ? h.closeTime.split("T")[1]?.slice(0, 5) || h.closeTime : "-";

        return `| #${h.ticket} | ${h.symbol} | ${h.type} | ${h.volume} | ${h.openPrice} | ${h.closePrice} | ${icon} **${formattedNet}** | ${openTimeFormatted} → ${closeTimeFormatted} | ${h.comment || "-"} |`;
      });

      const winRate = ((winningCount / history.length) * 100).toFixed(1);
      const journalTitle = title || `BÁO CÁO NHẬT KÝ GIAO DỊCH (${todayStr})`;

      const journalMarkdown =
        `# 📓 ${journalTitle}\n\n` +
        `**Tài khoản**: ${mt5Res.account.login} (${mt5Res.account.server}) | **Số dư**: $${mt5Res.account.balance.toLocaleString()}\n\n` +
        `### 📊 TỔNG QUAN HIỆU SUẤT\n` +
        `- **Tổng số lệnh**: ${history.length} lệnh\n` +
        `- **Tỷ lệ thắng (Win Rate)**: **${winRate}%** (${winningCount}/${history.length})\n` +
        `- **Tổng Lợi Nhuận Ròng (Net PnL)**: **${totalPnl >= 0 ? "+" : ""}$${totalPnl.toFixed(2)}**\n\n` +
        `### 📋 DANH SÁCH VỊ THẾ ĐÃ THỰC THI\n\n` +
        `| Ticket | Symbol | Type | Volume | Entry | Close | Net PnL | Giờ (MT5) | Ghi chú |\n` +
        `|---|---|---|---|---|---|---|---|---|\n` +
        tradeRows.join("\n") +
        `\n\n` +
        `---\n` +
        `*Nhật ký được tự động trích xuất từ MT5 MCP Client lúc ${now.toLocaleTimeString("vi-VN")}.*`;

      return {
        period,
        totalTrades: history.length,
        tradeCount: history.length,
        totalPnl: parseFloat(totalPnl.toFixed(2)),
        totalNetProfit: parseFloat(totalPnl.toFixed(2)),
        winRate: parseFloat(winRate),
        trades: structuredTrades,
        journalMarkdown,
      };
    } catch (e: any) {
      return { error: `Lỗi khi xuất nhật ký giao dịch: ${e?.message || e}` };
    }
  },
  toModelOutput: ({ output }) => {
    if (!output || typeof output !== "object") {
      return { type: "text", value: String(output ?? "No data") };
    }
    if ("error" in output && typeof output.error === "string") {
      return {
        type: "text",
        value: `Lỗi xuất nhật ký: ${output.error}`,
      };
    }
    const total = "totalTrades" in output && typeof output.totalTrades === "number" ? output.totalTrades : 0;
    const pnl = "totalPnl" in output && typeof output.totalPnl === "number" ? output.totalPnl : 0;
    const wr = "winRate" in output && typeof output.winRate === "number" ? output.winRate : 0;
    return {
      type: "text",
      value: `Đã xuất nhật ký giao dịch: ${total} lệnh, Winrate ${wr}%, Net PnL $${pnl}. Chi tiết nhật ký đầy đủ hiển thị trong thẻ UI bên dưới.`,
    };
  },
});
