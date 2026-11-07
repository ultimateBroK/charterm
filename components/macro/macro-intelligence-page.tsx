"use client";

import { useMemo, lazy, Suspense } from "react";
import { useLocation } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";

const SessionsPage = lazy(() =>
  import("@/components/desk/sessions-page").then((m) => ({
    default: m.SessionsPage,
  }))
);
const CalendarPage = lazy(() =>
  import("@/components/desk/calendar-page").then((m) => ({
    default: m.CalendarPage,
  }))
);
const CorrelationPage = lazy(() =>
  import("@/components/desk/correlation-page").then((m) => ({
    default: m.CorrelationPage,
  }))
);

type MacroTab = "sessions" | "calendar" | "correlation";

export function MacroIntelligencePage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const location = useLocation();

  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

  const activeTab: MacroTab = useMemo(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "sessions";
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-3 pb-4">
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8 text-xs text-muted-foreground animate-pulse">
            {isVi ? "Đang tải dữ liệu..." : "Loading data..."}
          </div>
        }
      >
        {activeTab === "sessions" && <SessionsPage showHeader={false} />}
        {activeTab === "calendar" && <CalendarPage showHeader={false} />}
        {activeTab === "correlation" && <CorrelationPage showHeader={false} />}
      </Suspense>
    </div>
  );
}
