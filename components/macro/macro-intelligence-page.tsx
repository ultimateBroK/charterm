"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";

export function MacroIntelligencePage() {
  const pathname = usePathname() || "/macro";
  const searchParams = useSearchParams();

  const activeTab = useMemo(() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "calendar" || tabParam === "events" || pathname === "/calendar") {
      return "calendar";
    }
    if (tabParam === "correlation" || tabParam === "matrix" || pathname === "/correlation") {
      return "correlation";
    }
    return "sessions";
  }, [pathname, searchParams]);

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly without redundant secondary tabs */}
      {activeTab === "sessions" && <SessionsPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "correlation" && <CorrelationPage />}
    </div>
  );
}
