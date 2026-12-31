"use client";

import type { ReactNode } from "react";
import { Tabs } from "@/components/panelui/tabs";
import { ChartFromResult } from "../common";
import { CalendarPanel, type CalendarPanelProps } from "./calendar-panel";
import { SessionPanel, type SessionPanelProps } from "./session-panel";
import { SmcPanel, type SmcPanelProps } from "./smc-panel";

export type FullAnalysis = {
  symbol?: string;
  timeframe?: string;
  htfTimeframe?: string;
  source?: string;
  smc?: SmcPanelProps;
  session?: SessionPanelProps;
  calendar?: CalendarPanelProps;
  errors?: string[];
  missing?: string[];
  [key: string]: unknown;
};

export function hasSession(data?: SessionPanelProps): data is SessionPanelProps {
  return !!data && Number.isFinite(data.last) && Array.isArray(data.activeSessions)
    && Array.isArray(data.activeKillzones) && Array.isArray(data.sessionStats)
    && Array.isArray(data.killzoneStats);
}

type Frame = { id: string; smc?: SmcPanelProps; chart?: unknown };

// Old chats may store a non-H1 higher timeframe under smcH1. The payload wins.
export function analysisFrames(data: FullAnalysis) {
  const frames = new Map<string, Frame>();
  const main = (data.smc?.timeframe || data.timeframe || "m15").toUpperCase();
  for (const [key, payload] of Object.entries(data)) {
    const match = /^(smc|ta)((?:[mhdw]\d+|mn)?)$/i.exec(key);
    if (!match || !payload || typeof payload !== "object" || "error" in payload) continue;
    const explicit = "timeframe" in payload && typeof payload.timeframe === "string" && payload.timeframe;
    const id = (explicit || match[2] || main).toUpperCase();
    const frame: Frame = frames.get(id) ?? { id };
    if (match[1].toLowerCase() === "smc") {
      const smc = payload as SmcPanelProps;
      if (!Number.isFinite(smc.last)) continue;
      if (!frame.smc || key === "smc") frame.smc = { ...smc, timeframe: id, symbol: smc.symbol || data.symbol || "" };
    } else {
      if (!("chart" in payload || "snapshot" in payload || "levels" in payload || "data" in payload)) continue;
      frame.chart = payload;
    }
    frames.set(id, frame);
  }
  const order = [main, data.htfTimeframe?.toUpperCase(), "H4", "H1", "M30", "M15", "M5"];
  const rank = (id: string) => order.includes(id) ? order.indexOf(id) : order.length;
  return Array.from(frames.values()).sort((a, b) => rank(a.id) - rank(b.id));
}

export function fullAnalysisBody(data: FullAnalysis, isVi: boolean) {
  const sections: { label: string; id: string; body: ReactNode }[] = analysisFrames(data).map(
    ({ id, smc, chart }) => ({
      id,
      label: id,
      body: (
        <>
          {smc && <SmcPanel {...smc} embedded className="px-1" />}
          {chart != null && <ChartFromResult result={chart} />}
        </>
      ),
    }),
  );

  if (hasSession(data.session)) {
    sections.push({ id: "session", label: isVi ? "Phiên" : "Session", body: <SessionPanel {...data.session} /> });
  }
  if (data.calendar && Array.isArray(data.calendar.events)) {
    sections.push({
      id: "calendar",
      label: isVi ? "Lịch kinh tế" : "Calendar",
      body: <CalendarPanel {...data.calendar} variant="compact" />,
    });
  }
  const missing = [...(data.missing ?? []), ...(data.errors ?? [])].map(
    value => isVi && value === "calendar" ? "lịch kinh tế" : value,
  );
  if (!sections.length && !missing.length) return null;
  const first = sections[0];
  return (
    <div className="min-w-0 space-y-2">
      {missing.length > 0 && (
        <p className="text-xs text-warn [overflow-wrap:anywhere]">
          {isVi ? "Thiếu dữ liệu" : "Unavailable"}: {missing.join(", ")}
        </p>
      )}
      {sections.length <= 1 ? first?.body : (
        <Tabs key={sections.map(s => s.id).join("-")} defaultValue={first.id} variant="underline" className="gap-3.5">
          <Tabs.List aria-label={isVi ? "Phân tích ICT" : "ICT analysis"} className="gap-0.5 rounded-full border border-border/55 bg-muted/35 p-0.5 dark:bg-white/[0.03]">
            {sections.map(s => <Tabs.Trigger key={s.id} value={s.id} className="h-7 px-2.5 text-[11px] @[440px]/tool:h-8 @[440px]/tool:px-3 @[440px]/tool:text-xs">{s.label}</Tabs.Trigger>)}
            <Tabs.Trigger value="all" className="h-7 px-2.5 text-[11px] @[440px]/tool:h-8 @[440px]/tool:px-3 @[440px]/tool:text-xs">{isVi ? "Tất cả" : "All"}</Tabs.Trigger>
          </Tabs.List>
          {sections.map(s => <Tabs.Content key={s.id} value={s.id}>{s.body}</Tabs.Content>)}
          <Tabs.Content value="all" className="space-y-3.5 divide-y divide-border/45">
            {[
              ...sections.filter((s) => s.id === "session"),
              ...sections.filter((s) => s.id === "calendar"),
              ...sections.filter((s) => s.id !== "session" && s.id !== "calendar"),
            ].map((s) => (
              <section key={s.id} aria-label={s.label} className="space-y-2 pt-3.5 first:pt-0">
                <div className="px-0.5 text-micro font-semibold text-muted-foreground">
                  {s.label}
                </div>
                {s.body}
              </section>
            ))}
          </Tabs.Content>
        </Tabs>
      )}
    </div>
  );
}
