"use client";

import Link from "next/link";
import { ArrowLeftIcon, CandlestickChartIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ReturnToChartLabButtonProps = {
  className?: string;
  variant?: "outline" | "ghost" | "default";
};

export function ReturnToChartLabButton({ className, variant = "outline" }: ReturnToChartLabButtonProps) {
  const handleReturnToChartLab = () => {
    try {
      sessionStorage.setItem("chart-lab:trigger-intro", "1");
      sessionStorage.removeItem("blog-space:played-intro");
    } catch {
      /* ignore */
    }
  };

  return (
    <Link href="/" onClick={handleReturnToChartLab}>
      <Button
        variant={variant}
        size="sm"
        className={cn(
          "gap-1.5 rounded-xl sm:rounded-2xl px-2.5 sm:px-3 py-1.5 text-xs font-semibold bg-background/60 hover:bg-background/90 text-foreground border-border/50 transition-all duration-300 shadow-xs shrink-0 h-8 cursor-pointer hover:scale-[1.01]",
          className
        )}
      >
        <ArrowLeftIcon className="size-3.5 text-muted-foreground" />
        <CandlestickChartIcon className="size-3.5 text-emerald-500" />
        <span className="hidden sm:inline">Chart Lab</span>
      </Button>
    </Link>
  );
}
