"use client";

import { TrophyIcon, CalendarIcon, FlameIcon, ScaleIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useGymStore } from "@/lib/gym/store";
import { format } from "date-fns";

export function WorkoutHistory() {
  const { logs } = useGymStore();

  const totalSessions = logs.length;
  const totalVolume = logs.reduce((acc, curr) => acc + curr.totalVolumeKg, 0);
  const totalMinutes = logs.reduce((acc, curr) => acc + curr.durationMinutes, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Overview KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <TrophyIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Tổng số buổi tập</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalSessions} Buổi</span>
          </div>
        </Card>

        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
            <ScaleIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Khối lượng tích lũy</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalVolume.toLocaleString()} kg</span>
          </div>
        </Card>

        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <FlameIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Tổng thời gian tập</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalMinutes} phút</span>
          </div>
        </Card>
      </div>

      {/* Logs Table */}
      {logs.length === 0 ? (
        <Card className="glass-surface p-8 text-center border border-dashed border-border/60 rounded-2xl">
          <p className="text-sm text-muted-foreground">Chưa có lịch sử buổi tập nào. Hãy hoàn thành buổi tập đầu tiên của bạn!</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Lịch sử tập gần đây</h3>
          {logs.map((log) => (
            <Card key={log.id} className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-bold text-foreground truncate">{log.routineTitle}</h4>
                  {log.feelingRating && (
                    <span className="text-amber-400 text-xs font-mono">{"★".repeat(log.feelingRating)}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="size-3" />
                    {format(new Date(log.completedAt), "dd/MM/yyyy HH:mm")}
                  </span>
                  <span>• {log.durationMinutes} phút</span>
                  <span>• {log.totalVolumeKg} kg tổng volume</span>
                </div>
                {log.notes && (
                  <p className="text-xs text-muted-foreground/80 italic mt-0.5">&quot;{log.notes}&quot;</p>
                )}
              </div>
              <Badge variant="outline" className="text-xs shrink-0 border-emerald-500/30 text-emerald-500 bg-emerald-500/10">
                Hoàn thành
              </Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
