"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CheckCircle2,
  Circle,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ListTodo,
  Wrench,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { SerializablePlan, SerializablePlanStep } from "./schema";

export interface PlanProps {
  plan: SerializablePlan;
  className?: string;
}

export function PlanView({ plan, className }: PlanProps) {
  const { locale } = useI18n();
  const [isPlanCollapsed, setIsPlanCollapsed] = useState(false);

  const completedCount = plan.steps.filter(
    (s) => s.status === "completed",
  ).length;
  const totalSteps = plan.steps.length;
  const progressPercent =
    totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  return (
    <div
      data-tool-ui-id={plan.id}
      data-slot="plan-tracker"
      className={cn(
        "my-3 rounded-xl border border-border/60 bg-card/80 p-3.5 sm:p-4 shadow-xs backdrop-blur-md transition-all duration-200",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20">
            <ListTodo className="size-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="truncate text-xs font-semibold text-foreground sm:text-sm">
              {plan.title}
            </h4>
            {plan.description ? (
              <p className="truncate text-[11px] text-muted-foreground">
                {plan.description}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="shrink-0 whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold font-mono text-primary border border-primary/20">
            {completedCount}/{totalSteps}{" "}
            {locale === "vi" ? "hoàn tất" : "completed"}
          </span>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setIsPlanCollapsed(!isPlanCollapsed)}
            className="shrink-0 size-7 rounded-md p-1.5 text-muted-foreground hover:not-disabled:bg-accent hover:not-disabled:text-foreground"
            title={
              isPlanCollapsed
                ? locale === "vi"
                  ? "Mở rộng kế hoạch"
                  : "Expand plan"
                : locale === "vi"
                  ? "Thu gọn kế hoạch"
                  : "Collapse plan"
            }
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-300 ease-in-out",
                !isPlanCollapsed && "rotate-180",
              )}
            />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
        <div
          className="h-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Plan Steps Accordion */}
      <AnimatePresence initial={false}>
        {!isPlanCollapsed && (
          <motion.div
            key="plan-steps"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2 pt-0.5">
              {plan.steps.map((step, idx) => (
                <CollapsiblePlanStepItem
                  key={step.id || idx}
                  step={step}
                  index={idx}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CollapsiblePlanStepItem({
  step,
  index,
}: {
  step: SerializablePlanStep;
  index: number;
}) {
  const { locale } = useI18n();
  const [isOpen, setIsOpen] = useState(
    step.status === "in_progress" || step.status === "failed",
  );

  const renderStatusIcon = () => {
    switch (step.status) {
      case "completed":
        return <CheckCircle2 className="size-4 shrink-0 text-bull" />;
      case "in_progress":
        return <Loader2 className="size-4 shrink-0 animate-spin text-primary" />;
      case "failed":
        return <AlertCircle className="size-4 shrink-0 text-destructive" />;
      default:
        return <Circle className="size-4 shrink-0 text-muted-foreground/40" />;
    }
  };

  const getStatusBadge = () => {
    switch (step.status) {
      case "completed":
        return (
          <span className="shrink-0 whitespace-nowrap rounded bg-bull/10 px-2 py-0.5 text-[10px] font-medium text-bull border border-bull/20">
            {locale === "vi" ? "Hoàn thành" : "Completed"}
          </span>
        );
      case "in_progress":
        return (
          <span className="shrink-0 whitespace-nowrap rounded bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary border border-primary/20 animate-pulse">
            {locale === "vi" ? "Đang xử lý..." : "Processing..."}
          </span>
        );
      case "failed":
        return (
          <span className="shrink-0 whitespace-nowrap rounded bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive border border-destructive/20">
            {locale === "vi" ? "Thất bại" : "Failed"}
          </span>
        );
      default:
        return (
          <span className="shrink-0 whitespace-nowrap rounded bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {locale === "vi" ? "Chờ thực hiện" : "Pending"}
          </span>
        );
    }
  };

  return (
    <div
      className={cn(
        "group overflow-hidden rounded-lg border transition-all duration-200",
        step.status === "in_progress"
          ? "border-primary/40 bg-primary/5 shadow-2xs"
          : step.status === "completed"
            ? "border-border/50 bg-card/60"
            : step.status === "failed"
              ? "border-destructive/30 bg-destructive/5"
              : "border-border/30 bg-card/30 opacity-80 hover:opacity-100",
      )}
    >
      {/* Step Header */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between gap-2.5 p-2.5 text-left transition-colors hover:bg-accent/40 cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {renderStatusIcon()}
          <span
            className={cn(
              "truncate text-xs leading-tight",
              step.status === "in_progress"
                ? "font-semibold text-foreground"
                : step.status === "completed"
                  ? "font-medium text-muted-foreground"
                  : "font-normal text-muted-foreground",
            )}
          >
            {locale === "vi" ? `Bước ${index + 1}` : `Step ${index + 1}`}: {step.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {step.tool ? (
            <span className="hidden sm:inline-flex items-center gap-1 rounded bg-secondary/80 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground border border-border/40">
              <Wrench className="size-2.5 text-primary" />
              {step.tool}
            </span>
          ) : null}

          {getStatusBadge()}

          <div className="text-muted-foreground group-hover:text-foreground transition-colors">
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200 ease-in-out",
                isOpen && "rotate-180",
              )}
            />
          </div>
        </div>
      </button>

      {/* Step Body */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="step-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden border-t border-border/30 bg-background/40"
          >
            <div className="p-2.5 text-xs text-muted-foreground space-y-2">
              {step.description ? (
                <p className="text-[11px] leading-relaxed text-foreground/80">
                  {step.description}
                </p>
              ) : null}

              {step.tool ? (
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground pt-1 border-t border-border/20">
                  <Sparkles className="size-3 text-primary/70" />
                  <span>
                    {locale === "vi" ? "Công cụ phụ trách:" : "Assigned tool:"}{" "}
                    <code className="font-mono font-semibold text-primary">{step.tool}</code>
                  </span>
                </div>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
