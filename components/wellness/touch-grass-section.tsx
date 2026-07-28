"use client";

import { useState } from "react";
import { TreesIcon, FootprintsIcon, SunIcon, PlusIcon, Trash2Icon, TrophyIcon, CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Top Banner Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
            <TreesIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Lần Chạm Cỏ</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalWalks} Lần</span>
          </div>
        </Card>

        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500 shrink-0">
            <FootprintsIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Tổng số phút đi dạo</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalMinutesWalked} Phút</span>
          </div>
        </Card>

        <Card className="glass-surface p-4 border border-border/60 rounded-2xl flex items-center gap-3">
          <div className="size-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
            <SunIcon className="size-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium">Chuỗi ngày liên tiếp</span>
            <span className="text-xl font-bold font-mono text-foreground">{totalWalks > 0 ? `${totalWalks} Ngày 🌿` : "0 Ngày"}</span>
          </div>
        </Card>
      </div>

      {/* Main Content Card & Check-in button */}
      <Card className="glass-surface p-6 border border-border/60 rounded-3xl flex flex-col gap-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <h3 className="text-xl font-bold text-foreground">Nhật ký Đi dạo Outdoor & Touch Grass</h3>
            <p className="text-xs text-muted-foreground">
              Bước ra khỏi phòng máy điều hòa, nhìn cây xanh và đi dạo 15-30 phút giúp giải tỏa trí óc cực kỳ hiệu quả.
            </p>
          </div>
          <Button
            onClick={() => setShowAddForm(!showAddForm)}
            className="gap-1.5 font-semibold text-xs rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
          >
            <PlusIcon className="size-4" />
            Check-in Đi dạo
          </Button>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <form onSubmit={handleAddWalk} className="p-4 rounded-2xl bg-card/60 border border-emerald-500/40 flex flex-col gap-4 animate-in fade-in-0 duration-200">
            <h4 className="text-sm font-bold text-emerald-600 dark:text-emerald-400">Ghi lại phiên đi dạo vừa xong</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-muted-foreground">Thời gian đi dạo (phút)</label>
                <Input
                  type="number"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(parseInt(e.target.value) || 15)}
                  className="h-10 text-sm"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-muted-foreground">Số bước chân ước tính</label>
                <Input
                  type="number"
                  value={stepsCount}
                  onChange={(e) => setStepsCount(parseInt(e.target.value) || 1000)}
                  className="h-10 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-muted-foreground">Ghi chú khoảnh khắc outdoor / Cảm nhận</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ví dụ: Đã đi dạo công viên gần nhà, cảm giác rất thoáng đầu..."
                className="h-10 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                Hủy
              </Button>
              <Button type="submit" size="sm" className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold">
                Lưu Check-in
              </Button>
            </div>
          </form>
        )}

        {/* Walk History List */}
        {walkLogs.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-border/60 rounded-2xl">
            <TreesIcon className="size-10 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Chưa có lượt check-in đi dạo nào. Hãy ra ngoài 15 phút và bấm &quot;Check-in Đi dạo&quot; nhé!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {walkLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-2xl border border-border/60 bg-card/40 flex items-center justify-between gap-4 transition-all hover:bg-card/60"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground">{log.outdoorNotes}</span>
                    <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30">
                      🌿 Touch Grass
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <CalendarIcon className="size-3" />
                      {format(new Date(log.timestamp), "dd/MM/yyyy HH:mm")}
                    </span>
                    <span>• {log.durationMinutes} phút</span>
                    {log.stepsCount && <span>• ~{log.stepsCount.toLocaleString()} bước</span>}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => deleteWalkLog(log.id)}
                  className="text-muted-foreground/60 hover:text-destructive p-1 transition-colors"
                >
                  <Trash2Icon className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
