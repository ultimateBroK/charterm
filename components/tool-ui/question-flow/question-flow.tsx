"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { QuestionStep } from "@/lib/gym/types";

export type QuestionFlowAnswers = Record<string, string | string[]>;

type QuestionFlowProps = {
  steps: QuestionStep[];
  onComplete: (answers: QuestionFlowAnswers) => void;
  isGenerating?: boolean;
  className?: string;
};

export function QuestionFlow({
  steps,
  onComplete,
  isGenerating = false,
  className,
}: QuestionFlowProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [answers, setAnswers] = useState<QuestionFlowAnswers>({});
  const [customInputText, setCustomInputText] = useState("");

  const currentStep = steps[currentStepIndex];
  const isLastStep = currentStepIndex === steps.length - 1;
  const progressPercent = Math.round(((currentStepIndex + 1) / steps.length) * 100);

  const currentAnswer = answers[currentStep.id];

  const handleSelectOption = (optionId: string) => {
    if (currentStep.type === "single") {
      setAnswers((prev) => ({ ...prev, [currentStep.id]: optionId }));
    } else if (currentStep.type === "multiple") {
      const existing = (answers[currentStep.id] as string[]) || [];
      const updated = existing.includes(optionId)
        ? existing.filter((id) => id !== optionId)
        : [...existing, optionId];
      setAnswers((prev) => ({ ...prev, [currentStep.id]: updated }));
    }
  };

  const handleCustomTextChange = (val: string) => {
    setCustomInputText(val);
    setAnswers((prev) => ({ ...prev, [currentStep.id]: val }));
  };

  const isOptionSelected = (optionId: string) => {
    if (currentStep.type === "single") {
      return currentAnswer === optionId;
    }
    if (currentStep.type === "multiple") {
      return Array.isArray(currentAnswer) && currentAnswer.includes(optionId);
    }
    return false;
  };

  const canProceed = () => {
    if (currentStep.type === "text") return true;
    if (currentStep.type === "single") return Boolean(currentAnswer);
    if (currentStep.type === "multiple") return Array.isArray(currentAnswer) && currentAnswer.length > 0;
    return true;
  };

  const handleNext = () => {
    if (!isLastStep) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      onComplete(answers);
    }
  };

  const handleBack = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  return (
    <div className={cn("w-full max-w-2xl mx-auto flex flex-col gap-6", className)}>
      {/* Organic Progress Header */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span className="px-3.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center gap-1.5 shadow-xs">
            <SparklesIcon className="size-3.5 text-amber-400" />
            Bước {currentStepIndex + 1} / {steps.length}
          </span>
          <span className="text-emerald-400 font-mono">{progressPercent}% Completed</span>
        </div>

        {/* Organic Pill Progress Bar */}
        <div className="h-2 w-full bg-black/60 border border-emerald-500/20 rounded-full p-0.5 overflow-hidden shadow-inner">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 rounded-full shadow-[0_0_12px_rgba(16,185,129,0.6)]"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Main Organic Squircle Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep.id}
          initial={{ opacity: 0, x: 20, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="rounded-[32px] border border-emerald-500/30 bg-gradient-to-b from-[#0a1714]/90 to-[#050c0a]/95 p-7 sm:p-9 shadow-[0_16px_48px_rgba(0,0,0,0.7)] backdrop-blur-2xl flex flex-col gap-7"
        >
          <div className="flex flex-col gap-1.5">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {currentStep.title}
            </h2>
            {currentStep.subtitle && (
              <p className="text-sm text-emerald-100/70">{currentStep.subtitle}</p>
            )}
          </div>

          {/* Options Grid */}
          {currentStep.type !== "text" && currentStep.options && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {currentStep.options.map((opt) => {
                const selected = isOptionSelected(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOption(opt.id)}
                    className={cn(
                      "group flex items-start gap-3.5 p-4 rounded-[22px] border text-left transition-all duration-300",
                      "cursor-pointer touch-manipulation relative overflow-hidden",
                      selected
                        ? "border-emerald-400 bg-emerald-500/15 shadow-[0_0_25px_rgba(16,185,129,0.3)] ring-1 ring-emerald-400/50 text-white"
                        : "border-emerald-500/20 bg-black/40 hover:bg-emerald-500/10 hover:border-emerald-500/40 text-muted-foreground"
                    )}
                  >
                    <div
                      className={cn(
                        "size-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-all duration-300",
                        selected
                          ? "border-emerald-400 bg-emerald-400 text-black scale-110 shadow-[0_0_10px_#10b981]"
                          : "border-emerald-500/30 group-hover:border-emerald-400/60"
                      )}
                    >
                      {selected && <CheckIcon className="size-3 stroke-[3]" />}
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className={cn("text-sm font-bold tracking-wide", selected ? "text-white" : "text-emerald-100/90")}>
                        {opt.label}
                      </span>
                      {opt.description && (
                        <span className="text-xs text-emerald-100/60 leading-relaxed font-normal">
                          {opt.description}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Custom Text Input Step */}
          {currentStep.type === "text" && (
            <div className="flex flex-col gap-3">
              <Input
                value={customInputText}
                onChange={(e) => handleCustomTextChange(e.target.value)}
                placeholder={currentStep.placeholder || "Nhập ghi chú riêng của bạn tại đây..."}
                className="h-13 text-sm bg-black/60 border-emerald-500/30 rounded-full px-5 text-white placeholder:text-muted-foreground/60 focus-visible:ring-emerald-400"
              />
              <p className="text-xs text-emerald-100/60 px-2">
                * Có thể bỏ qua hoặc nhập bất kỳ ghi chú cá nhân nào.
              </p>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-5 border-t border-emerald-500/20 mt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleBack}
              disabled={currentStepIndex === 0 || isGenerating}
              className="gap-1.5 text-xs font-bold text-muted-foreground hover:text-white rounded-full px-5"
            >
              <ChevronLeftIcon className="size-4" />
              Quay lại
            </Button>

            <Button
              type="button"
              onClick={handleNext}
              disabled={!canProceed() || isGenerating}
              className={cn(
                "gap-2 px-7 rounded-full font-extrabold text-xs tracking-wider shadow-lg transition-all duration-300 hover:scale-105",
                isLastStep
                  ? "bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 text-black hover:brightness-110 shadow-[0_0_25px_rgba(16,185,129,0.4)]"
                  : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30"
              )}
            >
              {isGenerating ? (
                <>
                  <SparklesIcon className="size-4 animate-spin text-amber-400" />
                  Đang thiết kế lịch tập...
                </>
              ) : isLastStep ? (
                <>
                  <SparklesIcon className="size-4 text-black" />
                  TẠO LỊCH TẬP NGAY
                </>
              ) : (
                <>
                  Tiếp theo
                  <ChevronRightIcon className="size-4" />
                </>
              )}
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
