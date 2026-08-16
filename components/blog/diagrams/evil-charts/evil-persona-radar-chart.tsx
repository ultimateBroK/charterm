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
  UsersIcon,
  SearchIcon,
  ShieldCheckIcon,
  CoinsIcon,
  FlameIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface PersonaMetric {
  subject: string;
  sheep: number;     // Cừu Ngoan
  outlaw: number;    // Phá Luật Ngu Dốt
  predator: number;  // Sói Mặc Vest (Kẻ Săn Mồi Thận Trọng)
}

const PERSONA_RADAR_DATA: PersonaMetric[] = [
  { subject: "Khả Năng Sinh Tồn", sheep: 15, outlaw: 25, predator: 95 },
  { subject: "Tỉnh Táo Phản Biện", sheep: 5, outlaw: 20, predator: 95 },
  { subject: "Dự Trữ Nguồn Lực & Vàng", sheep: 20, outlaw: 15, predator: 90 },
  { subject: "Tuân Thủ Mù Quáng", sheep: 98, outlaw: 5, predator: 35 },
  { subject: "Rủi Ro Bị Triệt Hạ", sheep: 90, outlaw: 95, predator: 15 },
];

const CUI_BONO_CASES = [
  {
    policy: "1. Đề xuất cấm xe máy nội đô (Vành Đai 1)",
    sheepView: "“Ủng hộ! Để đường phố văn minh, sạch đẹp như bên Tây!”",
    cuiBono: "Doanh nghiệp sản xuất xe điện độc quyền, liên danh bãi đỗ xe ngầm.",
    cashFlow: "Tiền ngân sách hỗ trợ lãi vay, tiền phạt ANPR chảy vào túi sân sau.",
    whyNow: "Giải cứu bức tường nợ đáo hạn 2026 và tạo cú sốc doanh thu cưỡng bức.",
  },
  {
    policy: "2. Chiến dịch liên tục đổi phôi thẻ CCCD (ADN/Mống mắt)",
    sheepView: "“Chuyển đổi số hiện đại 4.0, tiện lợi tích hợp giấy tờ!”",
    cuiBono: "Công ty sân sau cung cấp phôi thẻ, thiết bị quét sinh trắc học và máy chủ lưu trữ.",
    cashFlow: "Hàng ngàn tỷ ngân sách giải ngân định kỳ cho các gói thầu chỉ định.",
    whyNow: "Tạo dòng tiền thanh khoản mới và tăng cường năng lực giám sát xã hội.",
  },
];

export function EvilPersonaRadarChart() {
  const [selectedPersona, setSelectedPersona] = useState<"all" | "predator" | "sheep" | "outlaw">("all");
  const [activeTab, setActiveTab] = useState<"radar" | "cuibono">("radar");

  return (
    <div className="my-6 rounded-2xl border border-emerald-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-500">
            <UsersIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Radar 5 Chiều So Sánh 3 Vị Thế Xã Hội &amp; Bộ Lọc Cui Bono
            </h4>
            <p className="text-xs text-muted-foreground">
              Cừu Ngoan (99%) vs Phá Luật Ngu Dốt vs Kẻ Săn Mồi Thận Trọng (Sói Mặc Vest)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>KHẢO CỨU • MA TRẬN VỊ THẾ</span>
        </div>
      </div>

      {/* Mode Switcher */}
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
          <ShieldCheckIcon className="size-3.5" />
          <span>1. Biểu Đồ Radar 5 Chỉ Số Sinh Tồn</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("cuibono")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "cuibono"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <SearchIcon className="size-3.5" />
          <span>2. Bộ Lọc 3 Câu Hỏi &quot;Cui Bono?&quot;</span>
        </button>
      </div>

      {activeTab === "radar" ? (
        <div className="space-y-4">
          {/* Persona Filter Buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedPersona("all")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer",
                selectedPersona === "all" ? "bg-accent text-foreground font-bold" : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              Tất cả 3 Vị Thế
            </button>
            <button
              type="button"
              onClick={() => setSelectedPersona("predator")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer",
                selectedPersona === "predator" ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/40" : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              🕶️ Sói Mặc Vest (Kẻ Săn Mồi)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPersona("sheep")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer",
                selectedPersona === "sheep" ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/40" : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              🐑 Cừu Ngoan (99%)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPersona("outlaw")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer",
                selectedPersona === "outlaw" ? "bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold border border-rose-500/40" : "text-muted-foreground hover:bg-muted/50"
              )}
            >
              🐺 Phá Luật Ngu Dốt
            </button>
          </div>

          {/* Radar Chart */}
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={PERSONA_RADAR_DATA} outerRadius="70%">
                <PolarGrid stroke="#52525b30" />
                <PolarAngleAxis
                  dataKey="subject"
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
                            {payload[0]?.payload?.subject}
                          </div>
                          {payload.map((p, i) => (
                            <div key={i} className="flex items-center justify-between gap-4 py-0.5">
                              <span style={{ color: p.color }}>{p.name}:</span>
                              <span className="font-bold text-foreground">{p.value}/100</span>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px", fontFamily: "var(--font-mono)" }} />
                {(selectedPersona === "all" || selectedPersona === "predator") && (
                  <Radar
                    name="Sói Mặc Vest (Kẻ Săn Mồi)"
                    dataKey="predator"
                    stroke="#f59e0b"
                    fill="#f59e0b"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                )}
                {(selectedPersona === "all" || selectedPersona === "sheep") && (
                  <Radar
                    name="Cừu Ngoan (99% Đám Đông)"
                    dataKey="sheep"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.25}
                    strokeWidth={1.5}
                  />
                )}
                {(selectedPersona === "all" || selectedPersona === "outlaw") && (
                  <Radar
                    name="Phá Luật Ngu Dốt (Trẻ Trâu)"
                    dataKey="outlaw"
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.2}
                    strokeWidth={1.5}
                  />
                )}
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        /* Cui Bono Framework Simulation */
        <div className="space-y-4 font-mono text-xs">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 leading-relaxed">
            🔍 <strong>Nguyên tắc Cui Bono:</strong> Khi thấy một chính sách bất ngờ ra đời, đừng đọc khẩu hiệu. Hãy tự hỏi: <em>(1) Ai có lợi? (2) Dòng tiền chảy về đâu? (3) Tại sao là lúc này?</em>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CUI_BONO_CASES.map((item, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-3">
                <div className="font-bold text-sm text-foreground">{item.policy}</div>

                <div className="space-y-1">
                  <div className="text-muted-foreground text-[11px]">Góc nhìn bầy cừu:</div>
                  <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 italic">
                    {item.sheepView}
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-start gap-1.5 text-foreground">
                    <span className="font-bold text-amber-600 dark:text-amber-400">1. Cui Bono:</span>
                    <span>{item.cuiBono}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-foreground">
                    <span className="font-bold text-blue-600 dark:text-blue-400">2. Dòng tiền:</span>
                    <span>{item.cashFlow}</span>
                  </div>
                  <div className="flex items-start gap-1.5 text-foreground">
                    <span className="font-bold text-rose-600 dark:text-rose-400">3. Thời điểm:</span>
                    <span>{item.whyNow}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono">
        <span>Chiến lược Sinh tồn: &quot;Hòa nhập nhưng không hòa tan&quot;</span>
        <span className="text-amber-600 dark:text-amber-400 font-bold">Logic của Lợi ích &gt; Lời nói hoa mỹ</span>
      </div>
    </div>
  );
}
