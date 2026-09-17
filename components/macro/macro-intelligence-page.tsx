"use client";

import { useSearchParams } from "next/navigation";

import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";

export function MacroIntelligencePage() {
  const searchParams = useSearchParams();

  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "sessions";
  })();

  return (
    <div className="flex flex-col space-y-3 pb-4">
      {activeTab === "sessions" && <SessionsPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "correlation" && <CorrelationPage />}
    </div>
  );
}
