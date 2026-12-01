"use client";

import { useMemo } from "react";
import { BookOpenIcon, SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Canvas } from "@/components/panelui/canvas";
import { Frame } from "@/components/panelui/frame";
import { Progress, type ProgressSegment } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Stat } from "@/components/panelui/stat";
import { BLOG_CATEGORIES } from "./blog-categories";

interface BlogMastheadProps {
  totalPosts: number;
  filteredCount: number;
  totalReadMinutes: number;
  categoryCounts: Record<string, number>;
  onOpenCommand: () => void;
}

export function BlogMasthead({
  totalPosts,
  filteredCount,
  totalReadMinutes,
  categoryCounts,
  onOpenCommand,
}: BlogMastheadProps) {
  const activeCategories = useMemo(
    () => BLOG_CATEGORIES.filter((c) => c.id !== "all" && (categoryCounts[c.id] ?? 0) > 0),
    [categoryCounts],
  );

  const categorySegments = useMemo<ProgressSegment[]>(() => {
    const safeTotal = Math.max(1, totalPosts);
    return activeCategories.map((cat) => ({
      value: ((categoryCounts[cat.id] ?? 0) / safeTotal) * 100,
      color: cat.progressColor,
      label: `${cat.label}: ${categoryCounts[cat.id] ?? 0}`,
    }));
  }, [activeCategories, categoryCounts, totalPosts]);

  const approxHours = Math.max(1, Math.round(totalReadMinutes / 60));

  return (
    <Canvas className="relative w-full min-h-[180px] border-b border-border-subtle bg-background">
      <Canvas.Pattern variant="dots" gap={16} fade="bottom" />
      <Canvas.Spotlight radius={190} />

      <Canvas.Content className="relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="success" dot size="sm" className="font-mono tabular-nums">
                  {totalPosts} bài viết
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  <BookOpenIcon className="size-3.5 text-primary" />
                  <span>Charterm Research Monographs</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.12] text-balance">
                  Khảo Cứu &amp; Chuyên Đề
                </h1>
                <p className="text-sm sm:text-[15px] text-muted-foreground max-w-2xl leading-relaxed font-serif text-pretty">
                  Lưu trữ chuyên khảo về cấu trúc thị trường tài chính, tâm lý hành vi, kiến trúc AI
                  và phân tích thể chế — thiết kế cho việc đọc sâu và đối chiếu dữ liệu.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onOpenCommand}
                  className="gap-2 bg-card/85 hover:bg-card"
                >
                  <SearchIcon className="size-3.5 text-primary" />
                  <span className="text-foreground/85 font-medium">
                    Mở tìm kiếm nhanh
                  </span>
                  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-muted/60 px-1.5 font-mono text-[11px] font-medium leading-none text-muted-foreground">
                    /
                  </kbd>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Frame variant="band">
                <Frame.Header className="py-2 px-3.5">
                  <Frame.Title className="text-micro font-mono uppercase tracking-wider text-muted-foreground">
                    Chỉ số thư viện
                  </Frame.Title>
                  <Frame.Action className="text-micro font-mono tabular-nums text-muted-foreground">
                    {activeCategories.length} chuyên mục
                  </Frame.Action>
                </Frame.Header>

                <Frame.Panel className="p-3.5 sm:p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <Stat>
                      <Stat.Content>
                        <Stat.Label className="text-micro font-mono uppercase">Đang hiển thị</Stat.Label>
                        <Stat.Value size="sm">
                          <RollingNumber value={filteredCount} locales="en-US" />
                          <Stat.Unit>bài</Stat.Unit>
                        </Stat.Value>
                      </Stat.Content>
                    </Stat>

                    <Stat>
                      <Stat.Content>
                        <Stat.Label className="text-micro font-mono uppercase">Tổng thời lượng</Stat.Label>
                        <Stat.Value size="sm" title={`Khoảng ${approxHours} giờ đọc`}>
                          <RollingNumber value={totalReadMinutes} locales="en-US" />
                          <Stat.Unit>phút (~{approxHours}h)</Stat.Unit>
                        </Stat.Value>
                      </Stat.Content>
                    </Stat>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-border-subtle">
                    <Progress
                      size="sm"
                      segments={categorySegments}
                      aria-label="Phân bổ bài viết theo chuyên mục"
                    />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-micro font-mono text-muted-foreground">
                      {activeCategories.map((cat) => (
                        <span key={cat.id} className="inline-flex items-center gap-1.5 tabular-nums">
                          <span aria-hidden="true" className={cn("size-1.5 rounded-full shrink-0", cat.dotClass)} />
                          <span>{cat.shortLabel}</span>
                          <strong className="text-foreground">{categoryCounts[cat.id]}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </Frame.Panel>
              </Frame>
            </div>
          </div>
        </div>
      </Canvas.Content>
    </Canvas>
  );
}
