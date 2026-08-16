"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
  Legend,
} from "recharts";
import {
  CompassIcon,
  ActivityIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  GlobeIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TransitionMetric {
  factor: string;
  spain1975: number;   // Tây Ban Nha 1975
  korea1987: number;   // Hàn Quốc 1987
  syria2011: number;   // Syria 2011 (Thất bại / Nội chiến)
}

const TRANSITION_RADAR_DATA: TransitionMetric[] = [
  { factor: "Tầng Lớp Trung Lưu", spain1975: 85, korea1987: 90, syria2011: 25 },
  { factor: "Rạn Nứt Nội Bộ / Phe Cải Cách", spain1975: 95, korea1987: 85, syria2011: 15 },
  { factor: "Quân Đội Đứng Trung Lập", spain1975: 90, korea1987: 80, syria2011: 10 },
  { factor: "Xã Hội Dân Sự Có Tổ Chức", spain1975: 75, korea1987: 95, syria2011: 30 },
  { factor: "Áp Lực / Sức Hút Quốc Tế", spain1975: 95, korea1987: 85, syria2011: 20 },
];

const VACUUM_SCENARIOS = [
  {
    title: "1. Nội Chiến Đẫm Máu (Civil War)",
    desc: "Các phe phái quân sự, sắc tộc, tôn giáo lao vào tranh giành cái xác của chế độ cũ. Bài học nhãn tiền từ Syria, Libya.",
    risk: "Cực kỳ cao khi thiếu xã hội dân sự và quân đội bị chia rẽ phe phái.",
    badgeColor: "border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10",
  },
  {
    title: "2. Bạo Chúa Mới / Vòng Lặp Trật Tự (New Tyrant)",
    desc: "Một vị tướng từ chế độ cũ bước ra, dùng bàn tay sắt 'khôi phục trật tự' khi đám đông kiệt quệ vì hỗn loạn. Vòng lặp bạo quyền tái sinh.",
    risk: "Phổ biến nhất khi dân chúng vẫn mang tâm lý thèm khát 'Người cầm đèn'.",
    badgeColor: "border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10",
  },
  {
    title: "3. Tan Rã & Vỡ Vụn Lãnh Thổ (Fragmentation)",
    desc: "Đất nước phân mảnh theo lằn ranh địa lý hoặc sắc tộc khi quyền lực trung ương biến mất (Liên Xô 1991, Nam Tư).",
    risk: "Xảy ra khi cấu trúc liên bang hoặc mâu thuẫn vùng miền chưa từng được hòa giải.",
    badgeColor: "border-purple-500/30 text-purple-600 dark:text-purple-400 bg-purple-500/10",
  },
];

export function EvilDemocraticTransitionChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "scenarios">("radar");

  return (
    <div className="my-6 rounded-2xl border border-emerald-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
            <CompassIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Ma Trận 5 Điều Kiện Chuyển Đổi Dân Chủ Hòa Bình (Tây Ban Nha &amp; Hàn Quốc)
            </h4>
            <p className="text-xs text-muted-foreground">
              Công thức hội tụ cực hiếm để thoát khỏi bẫy khoảng trống quyền lực và nội chiến
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>CHUYỂN ĐỔI THỂ CHẾ • MA TRẬN THỰC THI</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "radar"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <ActivityIcon className="size-3.5" />
          <span>1. Radar 5 Trục: Tây Ban Nha 1975 vs Hàn Quốc 1987 vs Syria</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("scenarios")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "scenarios"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <AlertTriangleIcon className="size-3.5" />
          <span>2. 3 Kịch Bản Khoảng Trống Quyền Lực (Power Vacuum)</span>
        </button>
      </div>

      {activeTab === "radar" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-center">
              <div className="text-xs font-bold text-foreground">Tây Ban Nha (1975)</div>
              <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">Hiệp Ước Lãng Quên</div>
              <div className="text-[10px] text-muted-foreground">Vua Juan Carlos + Củ cà rốt EU</div>
            </div>

            <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10 text-center">
              <div className="text-xs font-bold text-foreground">Hàn Quốc (1987)</div>
              <div className="text-sm font-black text-blue-600 dark:text-blue-400 font-mono">Cách Mạng Tháng 6</div>
              <div className="text-[10px] text-muted-foreground">Roh Tae-woo nhượng bộ + Olympic 1988</div>
            </div>

            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-center">
              <div className="text-xs font-bold text-foreground">Syria (2011)</div>
              <div className="text-sm font-black text-rose-600 dark:text-rose-400 font-mono">Hỗn Loạn Nội Chiến</div>
              <div className="text-[10px] text-muted-foreground">Thiếu trung lưu + Quân đội độc quyền</div>
            </div>
          </div>

          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={TRANSITION_RADAR_DATA} outerRadius="70%">
                <PolarGrid stroke="#52525b30" />
                <PolarAngleAxis
                  dataKey="factor"
                  stroke="#a1a1aa"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  stroke="#71717a"
                  fontSize={9}
                  fontFamily="var(--font-mono)"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            {payload[0]?.payload?.factor}
                          </div>
                          <div className="text-emerald-400 py-0.5">
                            Tây Ban Nha 1975: <span className="font-bold">{payload[0]?.payload?.spain1975}/100</span>
                          </div>
                          <div className="text-blue-400 py-0.5">
                            Hàn Quốc 1987: <span className="font-bold">{payload[0]?.payload?.korea1987}/100</span>
                          </div>
                          <div className="text-rose-400 py-0.5">
                            Syria 2011 (Thất bại): <span className="font-bold">{payload[0]?.payload?.syria2011}/100</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px", fontFamily: "var(--font-mono)" }} />
                <Radar
                  name="Tây Ban Nha 1975 (Thành công)"
                  dataKey="spain1975"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
                <Radar
                  name="Hàn Quốc 1987 (Thành công)"
                  dataKey="korea1987"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Radar
                  name="Syria 2011 (Bẫy Nội Chiến)"
                  dataKey="syria2011"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.2}
                  strokeWidth={1.5}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        /* Scenarios */
        <div className="space-y-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 leading-relaxed">
            ⚠️ <strong>Sự thật tàn nhẫn:</strong> Sự sụp đổ của một bạo chúa không tự động tạo ra nền dân chủ. Khi con hổ già chết đi, khu rừng biến thành bãi chiến trường nơi sói và linh cẩu lao vào xâu xé nếu thiếu vắng 5 điều kiện nền tảng.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {VACUUM_SCENARIOS.map((item, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2">
                <div className="font-bold text-foreground text-sm flex items-center justify-between">
                  <span>{item.title}</span>
                </div>
                <div className="text-foreground/90 text-[11.5px] leading-relaxed">
                  {item.desc}
                </div>
                <div className={cn("text-[10.5px] p-2 rounded border font-semibold", item.badgeColor)}>
                  👉 {item.risk}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono">
        <span>Bản chất: Sự thỏa hiệp thực dụng giữa các phe tinh hoa vì sợ cùng sụp đổ</span>
        <span className="text-emerald-700 dark:text-emerald-300 font-bold">Không có phép màu "Thức tỉnh tập thể"</span>
      </div>
    </div>
  );
}
