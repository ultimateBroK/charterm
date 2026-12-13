"use client";

import { useMemo } from "react";
import type { TimelineMark } from "@/lib/charts/types";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { matchesNewsPriority, type TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { formatTradeVolume } from "@/lib/propr/volume-unit";

export type UseTerminalTimelineMarksParams = {
  calendarData: DeskCalendarResponse | null | undefined;
  symbol: string;
  newsPriorityFilter: TradeOverlayConfig["newsPriorityFilter"];
  showTimelineNews: boolean;
  showTimelineTrades: boolean;
  currentSymbolHistory: Mt5HistoryTrade[];
  isDark: boolean;
  decimals: number;
  isTrackingPropr: boolean;
};

export function useTerminalTimelineMarks({
  calendarData,
  symbol,
  newsPriorityFilter,
  showTimelineNews,
  showTimelineTrades,
  currentSymbolHistory,
  isDark,
  decimals,
  isTrackingPropr,
}: UseTerminalTimelineMarksParams) {
  const filteredNewsEvents = useMemo(() => {
    if (!calendarData?.events) return [];
    const baseCcy = symbol.slice(0, 3).toUpperCase();
    const quoteCcy = symbol.slice(3, 6).toUpperCase();
    return calendarData.events
      .filter((ev) => {
        const evCcy = ev.currency?.toUpperCase();
        if (evCcy !== baseCcy && evCcy !== quoteCcy && evCcy !== "USD") {
          return false;
        }
        return matchesNewsPriority(ev.impact, newsPriorityFilter);
      })
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [calendarData?.events, symbol, newsPriorityFilter]);

  // Vela-style Timeline Marks: 1. Economic News (priority-filtered) -> 2. MT5 Closed Trades -> 3. Prop Reset
  const timelineMarks = useMemo<TimelineMark[]>(() => {
    const chartIsDark = isDark;
    const list: TimelineMark[] = [];

    // 1. Economic News Events (filtered by showTimelineNews & newsPriorityFilter, default High/Red)
    if (showTimelineNews && filteredNewsEvents.length > 0) {
      for (const ev of filteredNewsEvents) {
        const evTime = Math.floor(new Date(ev.at).getTime() / 1000);
        if (evTime > 0) {
          const isHigh = ev.impact === "high";
          const isMed = ev.impact === "medium";
          list.push({
            id: `news-${ev.title}-${evTime}`,
            time: evTime,
            group: "news",
            glyph: {
              shape: isHigh ? "circle" : "square",
              color: isHigh
                ? (chartIsDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (chartIsDark ? "#f59e0b" : "#d97706")
                  : (chartIsDark ? "#38bdf8" : "#0284c7"),
              textColor: isHigh
                ? (chartIsDark ? "#ff4660" : "#dc2626")
                : isMed
                  ? (chartIsDark ? "#f59e0b" : "#d97706")
                  : (chartIsDark ? "#38bdf8" : "#0284c7"),
              label: isHigh ? "!" : "N",
            },
            title: `[${ev.currency}] ${ev.title}`,
            tooltip: `Độ ảnh hưởng: ${ev.impact.toUpperCase()}${ev.forecast ? ` | Dự báo: ${ev.forecast}` : ""}${ev.actual ? ` | Thực tế: ${ev.actual}` : ""}`,
            detail: `Tiền tệ: ${ev.currency}\nThời gian: ${formatDateTimeSeparated(ev.at)}\nTrước đó: ${ev.previous || "N/A"}\nDự báo: ${ev.forecast || "N/A"}\nThực tế: ${ev.actual || "Chưa công bố"}`,
            data: {
              currency: ev.currency,
              impact: ev.impact,
              forecast: ev.forecast || "-",
              actual: ev.actual || "-",
              previous: ev.previous || "-",
              at: ev.at,
            },
          });
        }
      }
    }

    // 2. MT5 Closed Trades
    if (showTimelineTrades) {
      for (const h of currentSymbolHistory) {
        const tradeTime = h.closeTime
          ? Math.floor(new Date(h.closeTime).getTime() / 1000)
          : h.openTime
            ? Math.floor(new Date(h.openTime).getTime() / 1000)
            : 0;
        if (tradeTime > 0) {
          const isBuy = h.type === "BUY";
          const profit = typeof h.profit === "number" ? h.profit : 0;
          const isWin = profit >= 0;
          const volDisplay = formatTradeVolume(h.volume, h.symbol, isTrackingPropr, "lots");
          const titleVolDisplay = formatTradeVolume(h.volume, h.symbol, isTrackingPropr, "lot");
          list.push({
            id: `trade-${h.ticket}`,
            time: tradeTime,
            group: "trade",
            glyph: {
              shape: "pin",
              color: isWin ? (chartIsDark ? "#00d67d" : "#16a34a") : (chartIsDark ? "#ff4660" : "#dc2626"),
              textColor: isWin ? (chartIsDark ? "#00d67d" : "#16a34a") : (chartIsDark ? "#ff4660" : "#dc2626"),
              label: isBuy ? "B" : "S",
            },
            title: `Lệnh #${h.ticket} (${h.type} ${titleVolDisplay})`,
            tooltip: `PnL: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$ | Giá vào: ${h.openPrice.toFixed(decimals)}`,
            detail: `Mã vé: #${h.ticket}\nKhối lượng: ${volDisplay}\nGiá mở: ${h.openPrice.toFixed(decimals)}\nGiá đóng: ${h.closePrice ? h.closePrice.toFixed(decimals) : "N/A"}\nLợi nhuận: ${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
            data: {
              ticket: h.ticket,
              type: h.type,
              volume: h.volume,
              ...(isTrackingPropr ? { unitLabel: volDisplay.split(" ").slice(1).join(" ") } : {}),
              openPrice: h.openPrice,
              closePrice: h.closePrice,
              closeTime: h.closeTime || h.openTime,
              profit: `${profit >= 0 ? "+" : ""}${profit.toFixed(2)}$`,
            },
          });
        }
      }
    }

    // 3. Prop Firm Daily Reset Mark (00:00 UTC)
    const now = new Date();
    const utcMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0) / 1000;
    list.push({
      id: `prop-reset-${utcMidnight}`,
      time: utcMidnight,
      group: "prop_reset",
      glyph: {
        shape: "diamond",
        color: chartIsDark ? "#a855f7" : "#7c3aed",
        textColor: chartIsDark ? "#a855f7" : "#7c3aed",
        label: "R",
      },
      title: "Mốc Reset Daily Drawdown (00:00 UTC)",
      tooltip: "Thời điểm reset chỉ số lỗ tối đa ngày của quỹ Prop Firm và giãn spread qua đêm.",
      detail: "Mốc 00:00 UTC: Broker tính phí Swap qua đêm (Rollover). Thận trọng giãn spread trong 15 phút đầu phiên.",
    });

    return list;
  }, [
    filteredNewsEvents,
    currentSymbolHistory,
    showTimelineNews,
    showTimelineTrades,
    isDark,
    decimals,
  ]);

  return {
    filteredNewsEvents,
    timelineMarks,
  };
}
