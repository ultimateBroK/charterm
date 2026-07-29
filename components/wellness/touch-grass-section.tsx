"use client";

import { useState } from "react";
import {
  TreesIcon, FootprintsIcon, SunIcon, PlusIcon,
  Trash2Icon, CalendarIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useWellnessStore } from "@/lib/wellness/store";
import type { WalkLog } from "@/lib/wellness/types";
import { format } from "date-fns";
import { toast } from "sonner";

export function TouchGrassSection() {
  const { walkLogs, addWalkLog, deleteWalkLog } = useWellnessStore();

  const [durationMinutes, setDurationMinutes] = useState(20);
  const [stepsCount, setStepsCount] = useState(2500);
  const [notes, setNotes] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const totalWalks = walkLogs.length;
  const totalMinutesWalked = walkLogs.reduce((acc, curr) => acc + curr.durationMinutes, 0);

  const handleAddWalk = (e: React.FormEvent) => {
    e.preventDefault();
    const newLog: WalkLog = {
      id: `walk-${Date.now()}`,
      timestamp: new Date().toISOString(),
      durationMinutes,
      stepsCount,
      outdoorNotes: notes || "Đi dạo hít thở không khí tự nhiên",
      energyRating: 5,
    };
    addWalkLog(newLog);
    toast.success("Đã ghi lại khoảnh khắc Chạm cỏ & Đi dạo! 🌿");
    setShowAddForm(false);
    setNotes("");
  };

  return (
    <div className="flex flex-col h-full gap-2.5">
      {/* Stats Row — compact 3-col */}
      <div className="grid grid-cols-3 gap-2 shrink-0">
        <div className="glass-surface border border-border/40 rounded-xl p-2.5 flex items-center gap-2">
          <div className="size-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
            <TreesIcon className="size-3.5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] text-muted-foreground font-medium leading-tight">Lần Chạm Cỏ</span>
            <span className="text-base font-bold font-mono text-foreground leading-tight">{totalWalks}</span>
          </div>
        </div>

        <div className="glass-surface border border-border/40 rounded-xl p-2.5 flex items-center gap-2">
          <div className="size-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500 shrink-0">
            <FootprintsIcon className="size-3.5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] text-muted-foreground font-medium leading-tight">Tổng phút</span>
            <span className="text-base font-bold font-mono text-foreground leading-tight">{totalMinutesWalked}</span>
          </div>
        </div>

        <div className="glass-surface border border-border/40 rounded-xl p-2.5 flex items-center gap-2">
          <div className="size-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <SunIcon className="size-3.5" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] text-muted-foreground font-medium leading-tight">Chuỗi ngày</span>
            <span className="text-base font-bold font-mono text-foreground leading-tight">
              {totalWalks > 0 ? `${totalWalks} 🌿` : "0"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Log Card — fills remaining height */}
      <div className="flex-1 min-h-0 glass-surface border border-border/40 rounded-2xl flex flex-col overflow-hidden">
        {/* Card Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/30 shrink-0">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="text-sm font-bold text-foreground">Nhật ký Đi dạo & Touch Grass</h3>
            <p className="text-[10px] text-muted-foreground">
              Ra ngoài 15–30 phút để giải tỏa trí óc trader.
            </p>
          </div>
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            size="sm"
            className="gap-1.5 font-semibold text-xs rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 h-8"
          >
            <PlusIcon className="size-3.5" />
            Check-in
          </Button>
        </div>

        {/* Add Form (collapsible) */}
        {showAddForm && (
          <form
            onSubmit={handleAddWalk}
            className="px-4 py-3 border-b border-border/30 bg-emerald-500/5 flex flex-col gap-3 shrink-0 animate-in fade-in-0 duration-200"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                  Thời gian (phút)
                </label>
                <Input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 15)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                  Số bước ước tính
                </label>
                <Input
                  type="number"
                  value={stepsCount}
                  onChange={(e) => setStepsCount(parseInt(e.target.value) || 1000)}
                  className="h-8 text-sm"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                Ghi chú / Cảm nhận
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Đi dạo công viên gần nhà, cảm giác thoáng đầu..."
                className="h-8 text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)} className="h-7 text-xs">
                Hủy
              </Button>
              <Button type="submit" size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                Lưu Check-in
              </Button>
            </div>
          </form>
        )}

        {/* Walk History — scrollable within card */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 scrollbar-thin">
          {walkLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-border/40 rounded-xl">
              <TreesIcon className="size-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">
                Chưa có lượt check-in nào.<br />Ra ngoài 15 phút rồi bấm &quot;Check-in&quot; nhé! 🌿
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {walkLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border border-border/40 bg-card/40 flex items-center justify-between gap-3 transition-all hover:bg-card/60"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-foreground truncate">{log.outdoorNotes}</span>
                      <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30 shrink-0">
                        🌿 Touch Grass
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarIcon className="size-2.5" />
                        {format(new Date(log.timestamp), "dd/MM/yy HH:mm")}
                      </span>
                      <span>• {log.durationMinutes} phút</span>
                      {log.stepsCount && <span>• ~{log.stepsCount.toLocaleString()} bước</span>}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteWalkLog(log.id)}
                    className="text-muted-foreground/40 hover:text-destructive p-1 transition-colors shrink-0"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
