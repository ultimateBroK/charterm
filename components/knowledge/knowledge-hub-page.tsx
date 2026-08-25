"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpenIcon,
  GraduationCapIcon,
  NewspaperIcon,
  SparklesIcon,
  LayersIcon,
  BrainIcon,
  ScaleIcon,
  Gamepad2Icon,
  ArrowRightIcon,
  SearchIcon,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/desk/page-header";
import { useI18n } from "@/lib/i18n";
import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";
import { BlogHubPage } from "@/components/blog/blog-hub-page";
import { Button } from "@/components/ui/button";

export function KnowledgeHubPage() {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<string>("blog");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "academy" || tab === "courses") {
      setActiveTab("academy");
    } else if (tab === "blog" || tab === "articles") {
      setActiveTab("blog");
    }
  }, [searchParams]);

  return (
    <div className="flex flex-col space-y-3 pb-6">
      {/* Top Header */}
      <PageHeader
        title={t.nav.knowledge || (isVi ? "Thư Viện Tri Thức" : "Knowledge Hub")}
        description={
          isVi
            ? "Trung tâm tài liệu cẩm nang: Khóa học Academy, Khảo cứu vĩ mô, Tâm lý giao dịch và Biểu đồ tương tác"
            : "Complete research library: Academy curriculum, macro essays, trading psychology, and interactive diagrams"
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/chat?q=Học+về+cấu+trúc+SMC+và+ICT+Killzones">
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

      {/* Main Tab Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2">
          <TabsList className="glass-chip p-1 rounded-xl">
            <TabsTrigger value="blog" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <NewspaperIcon className="size-3.5 text-emerald-400" />
              <span>{isVi ? "Khảo Cứu Vĩ Mô & Blog" : "Research Blog & Essays"}</span>
            </TabsTrigger>

            <TabsTrigger value="academy" className="text-xs gap-1.5 px-3.5 py-1.5 rounded-lg">
              <GraduationCapIcon className="size-3.5 text-cyan-400" />
              <span>{isVi ? "Giáo Trình Trading Academy" : "Trading Academy"}</span>
            </TabsTrigger>
          </TabsList>

          <span className="text-[11px] font-mono text-muted-foreground hidden sm:inline">
            {isVi ? "Tri thức & Phân tích chuyên sâu" : "Deep Knowledge & Analysis"}
          </span>
        </div>

        {/* Tab 1: Blog & Research Hub */}
        <TabsContent value="blog" className="m-0 space-y-4">
          <BlogHubPage />
        </TabsContent>

        {/* Tab 2: Trading Academy Hub */}
        <TabsContent value="academy" className="m-0 space-y-4">
          <AcademyHubPage />
        </TabsContent>
      </Tabs>
    </div>
  );
}
