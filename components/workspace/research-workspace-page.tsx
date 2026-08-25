"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpenIcon,
  NetworkIcon,
  SparklesIcon,
  FileTextIcon,
  WorkflowIcon,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/desk/page-header";
import { useI18n } from "@/lib/i18n";
import { NotebookPage } from "@/components/notebook/notebook-page";
import { CanvasPage } from "@/components/canvas/canvas-page";
import { Button } from "@/components/ui/button";

export function ResearchWorkspacePage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<string>("notebook");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "canvas" || tab === "mindmap") {
      setActiveTab("canvas");
    } else if (tab === "notebook" || tab === "journal") {
      setActiveTab("notebook");
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-3 pb-6">
      {/* Top Page Header */}
      <PageHeader
        title={t.nav.workspace || (isVi ? "Ghi Chép & Canvas" : "Research Workspace")}
        description={
          isVi
            ? "Không gian sáng tạo & nghiên cứu: Sổ tay ghi chép Markdown Journal và Sơ đồ tư duy Canvas dạng node kéo thả"
            : "Creative & research workspace: Markdown strategy notebook and interactive flowchart node canvas"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/chat?q=Xuất+nhật+ký+giao+dịch+ra+Markdown+Notebook">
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

      {/* Main Mode Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
          <TabsList className="glass-chip p-1 rounded-xl">
            <TabsTrigger value="notebook" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <BookOpenIcon className="size-3.5 text-purple-400" />
              <span>{isVi ? "Sổ Tay Markdown (Notebook)" : "Markdown Notebook"}</span>
            </TabsTrigger>

            <TabsTrigger value="canvas" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <NetworkIcon className="size-3.5 text-emerald-400" />
              <span>{isVi ? "Sơ Đồ Tư Duy (Canvas)" : "Mindmap Canvas"}</span>
            </TabsTrigger>
          </TabsList>

          <span className="text-[11px] font-mono text-muted-foreground hidden sm:inline">
            {isVi ? "Không gian nghiên cứu & chiến lược" : "Strategy & Research Space"}
          </span>
        </div>

        {/* Tab 1: Notebook */}
        <TabsContent value="notebook" className="m-0 space-y-4">
          <NotebookPage />
        </TabsContent>

        {/* Tab 2: Canvas */}
        <TabsContent value="canvas" className="m-0 space-y-4">
          <CanvasPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
