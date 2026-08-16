"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import {
  TrendingUpIcon,
  CalculatorIcon,
  LayersIcon,
  BookOpenIcon,
  ClockIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ScoreBin {
  bin: string;
  nationalRate: number; // % toàn quốc
  ctqCount: number;     // Số thí sinh CTQ
  ctqRate: number;      // % CTQ
  socialCount: number;  // 148 học sinh khối Xã hội
  socialRate: number;   // % khối Xã hội
}

const SCORE_DISTRIBUTION_DATA: ScoreBin[] = [
  { bin: "< 5.0 (Dưới TB)", nationalRate: 21.8, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "5.0 - 5.75", nationalRate: 28.4, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "6.0 - 6.75", nationalRate: 25.1, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "7.0 - 7.75", nationalRate: 15.2, ctqCount: 3, ctqRate: 0.9, socialCount: 3, socialRate: 2.0 },
  { bin: "8.0 - 8.75", nationalRate: 7.6, ctqCount: 26, ctqRate: 7.9, socialCount: 22, socialRate: 14.9 },
  { bin: "9.0 - 9.4", nationalRate: 1.6, ctqCount: 82, ctqRate: 25.0, socialCount: 56, socialRate: 37.8 },
  { bin: "9.6 - 9.8", nationalRate: 0.25, ctqCount: 70, ctqRate: 21.3, socialCount: 41, socialRate: 27.7 },
  { bin: "10.0 (Tuyệt đối)", nationalRate: 0.05, ctqCount: 147, ctqRate: 44.8, socialCount: 26, socialRate: 17.6 },
];

export function EvilCtqScoreDistributionChart() {
  const [activeTab, setActiveTab] = useState<"overview" | "social" | "paradox">("overview");
  const [examRooms, setExamRooms] = useState<number>(15);
  const [minutesPerCode, setMinutesPerCode] = useState<number>(30);

  const totalTheoreticalMinutes = examRooms * 24 * (minutesPerCode / 15); // Tổng thời gian lý thuyết
  const claimedMinutes = examRooms * 3; // 2-3 phút mỗi phòng theo lời khai

  return (
    <div className="my-6 rounded-2xl border border-rose-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-500">
            <TrendingUpIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Biểu Đồ &quot;Dị Tật Cây Thông Ngược&quot; — Kỳ Thi Tốt Nghiệp 2026
            </h4>
            <p className="text-xs text-muted-foreground">
              Đối sánh 328 thí sinh Chuyên Tuyên Quang (dải SBD 0801631x – 0801664x) vs Phổ điểm chuẩn Toàn quốc
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-600 dark:text-rose-400 font-semibold">
          <span className="size-1.5 rounded-full bg-rose-500" />
          <span>PHÂN TÍCH DỮ LIỆU • PHỔ ĐIỂM</span>
        </div>
      </div>

      {/* Mode Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "overview"
              ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <LayersIcon className="size-3.5" />
          <span>1. Tổng Thể CTQ vs Toàn Quốc (147 Điểm 10)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("social")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "social"
              ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <BookOpenIcon className="size-3.5" />
          <span>2. 148 Thí Sinh Khối Xã Hội (TB 9.0 Toán)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("paradox")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "paradox"
              ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ClockIcon className="size-3.5" />
          <span>3. Nghịch Lý Thời Gian 24 Mã Đề (720 Phút vs 2 Phút)</span>
        </button>
      </div>

      {/* Main Content Area */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Key KPI Anomalies */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-center">
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">147 / 328</div>
              <div className="text-[11px] font-bold text-foreground">Điểm 10 Môn Toán (44.8%)</div>
              <div className="text-[10px] text-muted-foreground">Toàn quốc chỉ 0.05%</div>
            </div>
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-center">
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">299 / 328</div>
              <div className="text-[11px] font-bold text-foreground">Thí sinh đạt &ge; 9.0 (91.2%)</div>
              <div className="text-[10px] text-muted-foreground">Toàn quốc chỉ ~1.9%</div>
            </div>
            <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10 text-center">
              <div className="text-xl font-black text-blue-600 dark:text-blue-400">9.58</div>
              <div className="text-[11px] font-bold text-foreground">Điểm Trung Bình Toán</div>
              <div className="text-[10px] text-muted-foreground">Cao nhất toàn quốc (Sàn 6.0)</div>
            </div>
            <div className="p-3 rounded-xl border border-purple-500/30 bg-purple-500/10 text-center">
              <div className="text-xl font-black text-purple-600 dark:text-purple-400">P &lt; 10⁻¹⁵</div>
              <div className="text-[11px] font-bold text-foreground">Xác Suất Ngẫu Nhiên</div>
              <div className="text-[10px] text-muted-foreground">Z-Score lệch &gt; 8.8σ</div>
            </div>
          </div>

          {/* Composed Chart */}
          <div className="h-[320px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={SCORE_DISTRIBUTION_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b20" />
                <XAxis
                  dataKey="bin"
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  unit="%"
                  domain={[0, 50]}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as ScoreBin;
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            Phân Khúc: {label}
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Toàn quốc (%):</span>
                            <span className="font-bold text-blue-400">{data.nationalRate}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Chuyên Tuyên Quang (%):</span>
                            <span className="font-bold text-rose-400">{data.ctqRate}% ({data.ctqCount} em)</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", paddingTop: "12px", fontFamily: "var(--font-mono)" }}
                />
                <Bar
                  dataKey="ctqRate"
                  name="Tỷ lệ CTQ (%) — Đột biến vọt đỉnh tại 9.0–10.0"
                  fill="#f43f5e"
                  radius={[6, 6, 0, 0]}
                >
                  {SCORE_DISTRIBUTION_DATA.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.bin.includes("10.0") ? "#e11d48" : entry.bin.includes("9.") ? "#f43f5e" : "#fb7185"}
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="nationalRate"
                  name="Phổ chuẩn Toàn Quốc (%) — Hình chuông Gauss"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#3b82f6" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {activeTab === "social" && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs leading-relaxed text-amber-900 dark:text-amber-300">
            ⚖️ <strong>Nghịch lý Ban Xã hội:</strong> Có 148 học sinh chuyên Sử, Địa, GDCD (không học chuyên sâu Lý, Hóa) nhưng điểm trung bình môn Toán vẫn đạt <strong>9,0 điểm</strong>. 123/148 em (~83%) đạt từ 9.0 đến 10.0 điểm Toán trong một đề thi có độ phân hóa cao nhất lịch sử.
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={SCORE_DISTRIBUTION_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b20" />
                <XAxis
                  dataKey="bin"
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  unit="%"
                  domain={[0, 45]}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as ScoreBin;
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            Phân Khúc: {label}
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Khối Xã Hội CTQ:</span>
                            <span className="font-bold text-amber-400">{data.socialRate}% ({data.socialCount} em)</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-muted-foreground">
                            <span>Chuẩn Toàn Quốc:</span>
                            <span className="font-bold text-blue-400">{data.nationalRate}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "12px", fontFamily: "var(--font-mono)" }} />
                <Bar
                  dataKey="socialRate"
                  name="Khối Xã Hội CTQ (%) — 148 Học sinh Sử/Địa"
                  fill="#f59e0b"
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="nationalRate"
                  name="Chuẩn Toàn Quốc (%)"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {activeTab === "paradox" && (
        <div className="space-y-4 font-mono text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Simulation controls */}
            <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-3">
              <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
                <CalculatorIcon className="size-4 text-rose-500" />
                Mô Phỏng Thực Tế 24 Mã Đề Gốc
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-muted-foreground">
                  <span>Số phòng thi càn quét:</span>
                  <span className="font-bold text-foreground">{examRooms} phòng</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={examRooms}
                  onChange={(e) => setExamRooms(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-muted-foreground">
                  <span>Thời gian giải câu khó/mã đề:</span>
                  <span className="font-bold text-foreground">{minutesPerCode} phút</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={45}
                  step={5}
                  value={minutesPerCode}
                  onChange={(e) => setMinutesPerCode(Number(e.target.value))}
                  className="w-full accent-rose-500"
                />
              </div>
            </div>

            {/* Time comparison cards */}
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10">
                <div className="text-muted-foreground text-[11px]">Thời gian toán học cần thiết:</div>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
                  {Math.round(totalTheoreticalMinutes)} Phút ({Math.round(totalTheoreticalMinutes / 60 * 10) / 10} Tiếng)
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  24 mã đề đảo lộn hoàn toàn &times; 5-10 câu phân hóa &ge; 9.0
                </div>
              </div>

              <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10">
                <div className="text-muted-foreground text-[11px]">Thời gian theo lời khai bị cáo Duy:</div>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
                  {claimedMinutes} Phút (~{claimedMinutes / 60 >= 1 ? `${Math.round(claimedMinutes / 60 * 10) / 10} tiếng` : "Nửa hiệp thi"})
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Khai &quot;vào phòng 2-3 phút đứng góc phòng gợi ý cách làm&quot;
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-900 dark:text-rose-300 leading-relaxed">
            🚨 <strong>Kết luận điều tra:</strong> Tốc độ gợi ý 2-3 phút cho 24 mã đề là bất khả thi về mặt vật lý và logic toán học. Chỉ có 2 kịch bản xảy ra: <strong>(1) Lộ đề từ trước</strong> (giải sẵn ma trận đáp án 24 mã từ phòng tối bên ngoài) hoặc <strong>(2) Can thiệp trực tiếp phiếu trả lời trắc nghiệm</strong> sau giờ thi.
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <span>Nguồn dữ liệu: Dữ liệu công bố điểm thi THPT 2026 &amp; Báo Thanh Niên, Lao Động</span>
        <span className="font-mono text-rose-500">Mã định danh SBD: 0801631x – 0801664x</span>
      </div>
    </div>
  );
}
