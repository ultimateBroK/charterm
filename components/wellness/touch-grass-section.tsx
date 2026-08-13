"use client";

import { useState } from "react";
import {
  TreesIcon, FootprintsIcon, SunIcon, PlusIcon,
  Trash2Icon, CalendarIcon, HeartIcon, SparklesIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWellnessStore } from "@/lib/wellness/store";
import type { WalkLog } from "@/lib/wellness/types";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const NATURE_NOTES_PRESETS = [
  "Cảm nhận làn gió mát & không khí trong lành 🌿",
  "Thư thái ngắm mây trời và lá cây xanh 🌤️",
  "Đi dạo thả lỏng cơ thể sau giờ làm việc 🚶‍♂️",
  "Uống một tách trà nóng dưới tán cây 🍵",
];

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
    toast.success("Đã lưu khoảnh khắc hòa mình với thiên nhiên! 🌿");
    setShowAddForm(false);
    setNotes("");
  };

  return (
    <div className="flex flex-col h-full min-h-[400px] gap-2.5 sm:gap-3">
      {/* Vertical-Responsive Stats Header Row */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 shrink-0">
        <div className="glass-surface border border-emerald-500/20 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 flex items-center gap-2 sm:gap-3 shadow-xs">
          <div className="size-7 sm:size-9 rounded-xl sm:rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <TreesIcon className="size-3.5 sm:size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium leading-tight truncate">Lần Ra Ngoài</span>
            <span className="text-xs sm:text-base font-bold text-foreground leading-tight">{totalWalks} lần</span>
          </div>
        </div>

        <div className="glass-surface border border-teal-500/20 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 flex items-center gap-2 sm:gap-3 shadow-xs">
          <div className="size-7 sm:size-9 rounded-xl sm:rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
            <FootprintsIcon className="size-3.5 sm:size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium leading-tight truncate">Thời Gian</span>
            <span className="text-xs sm:text-base font-bold text-foreground leading-tight">{totalMinutesWalked} phút</span>
          </div>
        </div>

        <div className="glass-surface border border-amber-500/20 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3.5 flex items-center gap-2 sm:gap-3 shadow-xs">
          <div className="size-7 sm:size-9 rounded-xl sm:rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <SunIcon className="size-3.5 sm:size-4" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium leading-tight truncate">Năng Lượng</span>
            <span className="text-xs sm:text-base font-bold text-foreground leading-tight truncate">
              {totalWalks > 0 ? "Tuyệt vời 🌿" : "Sẵn sàng"}
            </span>
          </div>
        </div>
      </div>

      {/* Main Journal Card */}
      <div className="flex-1 min-h-0 glass-surface border border-emerald-500/15 rounded-3xl sm:rounded-[2.25rem] flex flex-col overflow-hidden shadow-xs backdrop-blur-3xl">
        {/* Card Top Action Bar */}
        <div className="flex items-center justify-between px-3.5 sm:px-5 py-3 border-b border-border/30 shrink-0 gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5 truncate">
              <span>Nhật Ký Hòa Mình Với Thiên Nhiên</span>
              <SparklesIcon className="size-3.5 text-amber-400 shrink-0" />
            </h3>
            <p className="text-[10px] sm:text-[11px] text-muted-foreground line-clamp-1">
              Dành 15–30 phút ra ngoài hít thở không khí tự nhiên.
            </p>
          </div>
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            size="sm"
            className="gap-1.5 font-semibold text-xs rounded-full bg-emerald-600 hover:bg-emerald-500 text-white shrink-0 h-8 sm:h-9 px-3 sm:px-4 transition-all duration-300 shadow-xs cursor-pointer"
          >
            <PlusIcon className="size-3.5" />
            <span className="hidden sm:inline">{showAddForm ? "Đóng Nhập" : "Ghi Chép Mới"}</span>
            <span className="sm:hidden">{showAddForm ? "Đóng" : "Thêm"}</span>
          </Button>
        </div>

        {/* Collapsible Add Entry Form */}
        {showAddForm && (
          <form onSubmit={handleAddWalk} className="p-3 sm:p-4 border-b border-border/30 bg-emerald-500/[0.03] flex flex-col gap-2.5 shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground">Thời gian ra ngoài (phút):</label>
                <Input
                  type="number"
                  min="5"
                  max="300"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="rounded-xl bg-background/60 border-border/50 text-xs font-bold h-8 sm:h-9"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground">Ước tính số bước đi (tùy chọn):</label>
                <Input
                  type="number"
                  min="0"
                  max="50000"
                  value={stepsCount}
                  onChange={(e) => setStepsCount(Number(e.target.value))}
                  className="rounded-xl bg-background/60 border-border/50 text-xs font-bold h-8 sm:h-9"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] sm:text-[11px] font-semibold text-muted-foreground">Cảm nhận khoảnh khắc của bạn:</label>
              <Input
                type="text"
                placeholder="Ví dụ: Gió thổi mát rượi, cây cối xanh tươi..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-xl bg-background/60 border-border/50 text-xs h-8 sm:h-9"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {NATURE_NOTES_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNotes(preset)}
                    className="text-[9px] sm:text-[10px] bg-background/70 hover:bg-emerald-500/15 border border-border/40 hover:border-emerald-500/40 rounded-full px-2 py-0.5 text-muted-foreground hover:text-emerald-700 dark:hover:text-emerald-300 transition-all duration-200 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="submit" size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 h-8">
                Lưu Nhật Ký 🌿
              </Button>
            </div>
          </form>
        )}

        {/* Walk Logs List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 sm:space-y-2.5">
          {walkLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted-foreground gap-3">
              <div className="size-12 sm:size-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
                <TreesIcon className="size-6 sm:size-7" />
              </div>
              <div className="flex flex-col gap-1 max-w-sm">
                <p className="text-xs sm:text-sm font-bold text-foreground">Chưa có nhật ký dạo chơi nào</p>
                <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed">
                  Bước ra ngoài, hít một hơi thật sâu và ghi lại khoảnh khắc bình yên bạn nhé!
                </p>
              </div>
            </div>
          ) : (
            walkLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between p-3 sm:p-3.5 rounded-xl sm:rounded-2xl border border-border/40 bg-background/40 hover:bg-background/70 transition-all duration-200 group gap-2.5"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="size-9 sm:size-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <TreesIcon className="size-4 sm:size-5" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">{log.durationMinutes} phút đi dạo</span>
                      {log.stepsCount && (
                        <span className="text-[9px] sm:text-[10px] text-muted-foreground font-mono bg-muted/50 px-1.5 py-0.5 rounded-md">
                          ~{log.stepsCount} bước
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-muted-foreground truncate mt-0.5">
                      {log.outdoorNotes}
                    </p>
                    <span className="text-[9px] text-muted-foreground/70 font-mono mt-0.5">
                      {format(new Date(log.timestamp), "HH:mm - dd/MM/yyyy")}
                    </span>
                  </div>
                </div>

                <Button
                  onClick={() => deleteWalkLog(log.id)}
                  variant="ghost"
                  size="icon"
                  className="size-7 sm:size-8 text-muted-foreground/60 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl shrink-0 cursor-pointer"
                  title="Xóa dòng chép"
                >
                  <Trash2Icon className="size-3.5 sm:size-4" />
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
