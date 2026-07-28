"use client";

import { useState } from "react";
import { DumbbellIcon, SparklesIcon, PlayIcon, HistoryIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoutineCard } from "./routine-card";
import { AiWorkoutBuilder } from "./ai-workout-builder";
import { ActiveWorkoutRunner } from "./active-workout-runner";
import { WorkoutHistory } from "./workout-history";
import { useGymStore } from "@/lib/gym/store";
import type { WorkoutRoutine } from "@/lib/gym/types";

type GymPageProps = {
  hideHero?: boolean;
};

export function GymPage({ hideHero = false }: GymPageProps) {
  const { routines, activeSession, startSession } = useGymStore();
  const [activeTab, setActiveTab] = useState<string>(activeSession ? "active" : "routines");

  const handleStartRoutine = (routine: WorkoutRoutine) => {
    startSession(routine);
    setActiveTab("active");
  };

  const handleAiGenerated = (routine: WorkoutRoutine) => {
    startSession(routine);
    setActiveTab("active");
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      {/* Hero Banner (Only shown if hideHero is false) */}
      {!hideHero && (
        <div className="glass-surface p-6 sm:p-8 rounded-3xl border border-border/60 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 size-60 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="flex flex-col gap-2 max-w-2xl relative z-10">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                TRADER FITNESS & DISCIPLINE
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Gym Workout Companion 🏋️‍♂️
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Rèn luyện thể lực và duy trì kỷ luật đỉnh cao. Tạo bài tập thông minh với AI Question Flow hoặc giãn cơ giải xả mỏi vai lưng ngay giữa phiên giao dịch.
            </p>
          </div>

          {activeSession && (
            <button
              type="button"
              onClick={() => setActiveTab("active")}
              className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-semibold text-xs shadow-md animate-pulse cursor-pointer shrink-0"
            >
              <div className="size-3 rounded-full bg-emerald-500" />
              <span>Đang diễn ra: {activeSession.routine?.title}</span>
            </button>
          )}
        </div>
      )}

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex flex-col gap-6">
        <TabsList className="glass-surface p-1.5 border border-border/60 rounded-2xl flex flex-wrap justify-start gap-1 h-auto shadow-sm">
          <TabsTrigger value="routines" className="gap-2 rounded-xl text-xs font-semibold py-2 px-4">
            <DumbbellIcon className="size-4" />
            Danh sách Bài tập ({routines.length})
          </TabsTrigger>
          <TabsTrigger
            value="ai-builder"
            className="gap-2 rounded-xl text-xs font-semibold py-2 px-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 data-[state=active]:bg-emerald-500 data-[state=active]:text-white"
          >
            <SparklesIcon className="size-4 text-amber-400" />
            AI Question Flow Builder
          </TabsTrigger>
          <TabsTrigger value="active" className="gap-2 rounded-xl text-xs font-semibold py-2 px-4">
            <PlayIcon className="size-4" />
            Phiên tập Đang diễn ra
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2 rounded-xl text-xs font-semibold py-2 px-4">
            <HistoryIcon className="size-4" />
            Lịch sử Tập
          </TabsTrigger>
        </TabsList>

        <TabsContent value="routines" className="flex flex-col gap-6 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {routines.map((r) => (
              <RoutineCard key={r.id} routine={r} onStart={handleStartRoutine} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="ai-builder" className="mt-0">
          <AiWorkoutBuilder onSuccess={handleAiGenerated} />
        </TabsContent>

        <TabsContent value="active" className="mt-0">
          <ActiveWorkoutRunner />
        </TabsContent>

        <TabsContent value="history" className="mt-0">
          <WorkoutHistory />
        </TabsContent>
      </Tabs>
    </div>
  );
}
