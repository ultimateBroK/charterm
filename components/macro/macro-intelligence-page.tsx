"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarIcon,
  ClockIcon,
  GitCompareArrowsIcon,
  SparklesIcon,
} from "lucide-react";

import { SessionsPage } from "@/components/desk/sessions-page";
import { CalendarPage } from "@/components/desk/calendar-page";
import { CorrelationPage } from "@/components/desk/correlation-page";
import { useI18n } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/desk/page-header";
import { Button } from "@/components/ui/button";

export function MacroIntelligencePage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<string>("sessions");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "calendar" || tab === "events") {
      setActiveTab("calendar");
    } else if (tab === "correlation" || tab === "matrix") {
      setActiveTab("correlation");
    } else if (tab === "sessions" || tab === "killzones") {
      setActiveTab("sessions");
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-3 pb-6">
      {/* Top Page Header */}
      <PageHeader
        title={t.nav.macro || (isVi ? "Vĩ Mô & Phiên (Macro)" : "Macro & Intelligence")}
        description={
          isVi
            ? "Bối cảnh thị trường toàn diện: Đồng hồ phiên UTC/ICT Killzones, Lịch kinh tế và Ma trận tương quan"
            : "Complete market intelligence: UTC/ICT session clocks, economic calendar, and correlation matrix"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/chat?q=economic_calendar+today+high_impact">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs text-primary glass-chip border-transparent hover:bg-primary/10"
              >
                <SparklesIcon className="size-3.5 text-primary animate-pulse" />
                <span>{t.common.askChat}</span>
              </Button>
            </Link>
          </div>
        }
      />

      {/* Multi-Tab Workspace: Sessions vs Calendar vs Correlation */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
          <TabsList className="glass-chip p-1 rounded-xl">
            <TabsTrigger value="sessions" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <ClockIcon className="size-3.5 text-emerald-400" />
              <span>{isVi ? "Phiên & ICT Killzones" : "Sessions & Killzones"}</span>
            </TabsTrigger>

            <TabsTrigger value="calendar" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <CalendarIcon className="size-3.5 text-amber-400" />
              <span>{isVi ? "Lịch Kinh Tế Vĩ Mô" : "Economic Calendar"}</span>
            </TabsTrigger>

            <TabsTrigger value="correlation" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <GitCompareArrowsIcon className="size-3.5 text-cyan-400" />
              <span>{isVi ? "Ma Trận Tương Quan" : "Correlation Matrix"}</span>
            </TabsTrigger>
          </TabsList>

          <span className="text-[11px] font-mono text-muted-foreground hidden sm:inline">
            {isVi ? "Bối cảnh thời gian & vĩ mô" : "Macro Context & Time Dynamics"}
          </span>
        </div>

        {/* Tab 1: Sessions & Killzones */}
        <TabsContent value="sessions" className="space-y-4 m-0">
          <SessionsPage />
        </TabsContent>

        {/* Tab 2: Economic Calendar */}
        <TabsContent value="calendar" className="space-y-4 m-0">
          <CalendarPage />
        </TabsContent>

        {/* Tab 3: Correlation Matrix */}
        <TabsContent value="correlation" className="space-y-4 m-0">
          <CorrelationPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
