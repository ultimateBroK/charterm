"use client";

import { useSearchParams } from "next/navigation";

import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";

export function MacroIntelligencePage() {
  const searchParams = useSearchParams();

  // Legacy tab alias (events) kept for old bookmarked ?tab= URLs
  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "calendar" || tabParam === "events") return "calendar";
    if (tabParam === "correlation" || tabParam === "matrix") return "correlation";
    return "sessions";
  })();

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly without redundant secondary tabs */}
      {activeTab === "sessions" && <SessionsPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "correlation" && <CorrelationPage />}
    </div>
  );
}
