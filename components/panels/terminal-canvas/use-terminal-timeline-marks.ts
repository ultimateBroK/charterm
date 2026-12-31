"use client";

import { useMemo } from "react";
import type { TimelineMark } from "@/lib/charts/types";
import type { DeskCalendarResponse } from "@/lib/desk";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { matchesNewsPriority, type TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { formatDateTimeSeparated } from "@/lib/time/display";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { formatTradeVolume } from "@/lib/propr/volume-unit";
import { formatCurrency } from "@/lib/mt5/format";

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
  accountSourceLabel?: string;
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
  accountSourceLabel,
}: UseTerminalTimelineMarksParams) {
  const tz = useDisplayTimezone();
  const resolvedSourceLabel = accountSourceLabel?.trim() || (isTrackingPropr ? "Propr" : "Account");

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

  // Vela-style Timeline Marks: 1. Economic News (priority-filtered) -> 2. Closed Trades -> 3. Prop Reset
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
            tooltip: `Độ ảnh hưởng: ${ev.impact.toUpperCase()}${ev.forecast ? `, Dự báo: ${ev.forecast}` : ""}${ev.actual ? `, Thực tế: ${ev.actual}` : ""}`,
            detail: `Tiền tệ: ${ev.currency}\nThời gian: ${formatDateTimeSeparated(ev.at, { timeZone: tz.iana })} ${tz.label}\nTrước đó: ${ev.previous || "N/A"}\nDự báo: ${ev.forecast || "N/A"}\nThực tế: ${ev.actual || "Chưa công bố"}`,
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

    // 2. Closed Trades (account-source aware)
    if (showTimelineTrades) {
      for (const h of currentSymbolHistory) {
        const tradeTime = h.closeTime
          ? Math.floor(new Date(h.closeTime).getTime() / 1000)
          : h.openTime
            ? Math.floor(new Date(h.openTime).getTime() / 1000)
            : 0;
        if (tradeTime > 0) {
          const isBuy = h.type === "BUY";
          const grossProfit = typeof h.profit === "number" ? h.profit : 0;
          const commission = typeof h.commission === "number" ? h.commission : 0;
          const swap = typeof h.swap === "number" ? h.swap : 0;
          const netProfit = grossProfit + commission + swap;
          const isWin = netProfit >= 0;
          const formattedNet = formatCurrency(netProfit, { showSign: true, currencySymbol: "$" });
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
            tooltip: `PnL: ${formattedNet}, Giá vào: ${h.openPrice.toFixed(decimals)}`,
            detail: `Nguồn: ${resolvedSourceLabel}\nMã vé: #${h.ticket}\nKhối lượng: ${volDisplay}\nGiá mở: ${h.openPrice.toFixed(decimals)}\nGiá đóng: ${h.closePrice ? h.closePrice.toFixed(decimals) : "N/A"}\nLợi nhuận ròng: ${formattedNet}`,
            data: {
              ticket: h.ticket,
              symbol: h.symbol,
              type: h.type,
              volume: h.volume,
              volumeDisplay: volDisplay,
              ...(isTrackingPropr ? { unitLabel: volDisplay.split(" ").slice(1).join(" ") } : {}),
              sourceLabel: resolvedSourceLabel,
              openPrice: h.openPrice,
              closePrice: h.closePrice,
              openTime: h.openTime,
              closeTime: h.closeTime || h.openTime,
              profit: formattedNet,
              netProfit,
              grossProfit,
              commission,
              swap,
              ...(typeof h.sl === "number" && h.sl > 0 ? { sl: h.sl } : {}),
              ...(typeof h.tp === "number" && h.tp > 0 ? { tp: h.tp } : {}),
              ...(h.comment ? { comment: h.comment } : {}),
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
    isTrackingPropr,
    resolvedSourceLabel,
    tz.iana,
    tz.label,
  ]);

  return {
    filteredNewsEvents,
    timelineMarks,
  };
}
