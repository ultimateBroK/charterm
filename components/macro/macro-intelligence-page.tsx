"use client";

import { useSearchParams } from "next/navigation";

import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";

export function MacroIntelligencePage() {
  const searchParams = useSearchParams();

  // By default, render a unified 2-column Macro Intelligence view (Sessions + Calendar)
  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "sessions") return "sessions";
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "unified";
  })();

  return (
    <div className="flex flex-col space-y-3 pb-4">
      {activeTab === "unified" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          <div className="min-w-0 space-y-3">
            <SessionsPage />
          </div>
          <div className="min-w-0 space-y-3">
            <CalendarPage />
          </div>
        </div>
      )}
      {activeTab === "sessions" && <SessionsPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "correlation" && <CorrelationPage />}
    </div>
  );
}
