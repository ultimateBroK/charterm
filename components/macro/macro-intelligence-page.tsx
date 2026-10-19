"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ClockIcon, CalendarIcon, GitCompareArrowsIcon } from "lucide-react";
import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";
import { cn } from "@/lib/utils";

const MACRO_TABS = [
  { id: "sessions", label: "Phiên Giao Dịch (ICT)", href: "/macro", icon: ClockIcon },
  { id: "calendar", label: "Lịch Tin Đỏ (News)", href: "/macro?tab=calendar", icon: CalendarIcon },
  { id: "correlation", label: "Ma Trận Tương Quan", href: "/macro?tab=correlation", icon: GitCompareArrowsIcon },
];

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
      {/* Subtab Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl border border-border/50 bg-card/60 backdrop-blur-md w-fit">
        {MACRO_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                isActive
                  ? "bg-primary text-black shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {activeTab === "sessions" && <SessionsPage />}
      {activeTab === "calendar" && <CalendarPage />}
      {activeTab === "correlation" && <CorrelationPage />}
    </div>
  );
}
