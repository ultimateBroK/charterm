"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  ZapIcon,
  LayersIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  GitBranchIcon,
  TargetIcon,
  ActivityIcon,
  EyeIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  CompassIcon,
  CheckIcon,
  CopyIcon,
  SearchIcon,
  ListFilterIcon,
  ArrowLeftIcon,
  ClockIcon,
  ChevronRightIcon,
  BoxesIcon,
  CpuIcon,
  FilterIcon,
  GaugeIcon,
  FlameIcon,
  BarChart3Icon,
  ScaleIcon,
  SparklesIcon,
  PlayIcon,
  RotateCcwIcon,
  SlidersIcon,
  GlobeIcon,
  DollarSignIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { MermaidDiagram } from "@/components/blog/diagrams/mermaid-diagram";
import { LatexMath } from "@/components/blog/diagrams/latex-math";
import { InteractiveSmcCandlestickChart } from "@/components/blog/diagrams/interactive-smc-candlestick-chart";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "tong-quan", label: "Tổng quan & Hero", icon: ZapIcon, cat: "Hero" },
  { id: "mo-dau", label: "Bản chất thị trường & IPDA", icon: CpuIcon, cat: "Intro" },
  { id: "bieu-do-smc", label: "Biểu đồ nến tương tác", icon: BarChart3Icon, cat: "Chart" },
  { id: "chuong-1-da-khung", label: "1.1. Cấu trúc Đa khung", icon: GitBranchIcon, cat: "Chương 1" },
  { id: "chuong-1-bos-choch", label: "1.2. Phân biệt BOS & CHoCH", icon: TrendingUpIcon, cat: "Chương 1" },
  { id: "chuong-2-thanh-khoan", label: "2.1. Ma trận BSL & SSL", icon: TargetIcon, cat: "Chương 2" },
  { id: "chuong-2-inducement", label: "2.2. Inducement (Bẫy IDM)", icon: AlertTriangleIcon, cat: "Chương 2" },
  { id: "chuong-3-order-block", label: "3.1. High Probability OB", icon: ShieldCheckIcon, cat: "Chương 3" },
  { id: "chuong-3-fvg", label: "3.2. FVG & Cân bằng CE 50%", icon: BoxesIcon, cat: "Chương 3" },
  { id: "chuong-3-breaker", label: "3.3. Breaker & Mitigation Block", icon: ActivityIcon, cat: "Chương 3" },
  { id: "chuong-4-ipda-amd", label: "4.1. Chu trình Thao túng AMD", icon: ShieldAlertIcon, cat: "Chương 4" },
  { id: "chuong-4-sweep-reclaim", label: "4.2. Kịch bản Sweep & Reclaim", icon: CheckCircle2Icon, cat: "Chương 4" },
  { id: "chuong-5-quy-trinh", label: "5.1. Quy trình 4 Bước Setup", icon: CompassIcon, cat: "Chương 5" },
  { id: "chuong-5-tac-nghen", label: "5.2. Tắc nghẽn & Killzones", icon: ClockIcon, cat: "Chương 5" },
  { id: "chuong-5-checklist", label: "5.3. Checklist Kiểm duyệt Lệnh", icon: CheckIcon, cat: "Checklist" },
] as const;

/* ------------------------------------------------------------------ */
/* Interactive Checklist Items                                        */
/* ------------------------------------------------------------------ */

const SMC_CHECKLIST = [
  {
    id: "sweep",
    title: "Quét Thanh khoản (Liquidity Sweep)",
    desc: "Giá đã quét sạch vùng BSL/SSL hoặc quét Inducement (IDM) trước khi chạm POI chưa?",
    tag: "Bắt buộc",
  },
  {
    id: "zone",
    title: "Vùng Giá Premium / Discount",
    desc: "Vị thế SELL có nằm trong vùng Premium (>50% Fib) hoặc BUY trong Discount (<50% Fib)?",
    tag: "Định giá",
  },
  {
    id: "fvg",
    title: "Động lực Fair Value Gap (FVG)",
    desc: "Có khoảng trống FVG chưa lấp đóng vai trò làm nam châm hút giá hoặc bảo vệ Entry không?",
    tag: "Imbalance",
  },
  {
    id: "choch",
    title: "Tín hiệu Xác nhận Khung nhỏ (LTF CHoCH)",
    desc: "Khung thời gian nhỏ (M1/M5/M15) đã đóng nến dứt khoát xác nhận đảo chiều cấu trúc chưa?",
    tag: "Xác nhận",
  },
  {
    id: "killzone",
    title: "Khung giờ Giao dịch Tổ chức (Killzones)",
    desc: "Lệnh có rơi vào phiên London (14:00 - 17:00 VN) hoặc New York (19:30 - 22:30 VN)?",
    tag: "Thời gian",
  },
  {
    id: "rr",
    title: "Tỷ lệ R:R Tối thiểu (Risk : Reward)",
    desc: "Tỷ lệ Lợi nhuận / Rủi ro có đạt tối thiểu từ 1:3 trở lên với điểm dừng lỗ đặt an toàn?",
    tag: "Quản trị",
  },
];

export function MarketStructureArticle() {
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Interactive Component States
  const [activeStructureTab, setActiveStructureTab] = useState<"macro" | "swing" | "internal">("swing");
  const [activeBreakType, setActiveBreakType] = useState<"bos" | "choch" | "sweep">("bos");
  const [activeAmdPhase, setActiveAmdPhase] = useState<"accumulation" | "manipulation" | "distribution">("manipulation");
  const [isSimulatingIdm, setIsSimulatingIdm] = useState(false);
  const [fvgFillSlider, setFvgFillSlider] = useState(50);
  const [fibHigh, setFibHigh] = useState(100);
  const [fibLow, setFibLow] = useState(50);
  const [currentTestPrice, setCurrentTestPrice] = useState(68);
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [checklistCopied, setChecklistCopied] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Scrollspy & Progress handler
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;

    let scroller: HTMLElement | null = el.parentElement;
    while (scroller && scroller !== document.body) {
      const st = getComputedStyle(scroller);
      if (
        /(auto|scroll)/.test(st.overflowY) &&
        scroller.scrollHeight > scroller.clientHeight + 50
      ) {
        break;
      }
      scroller = scroller.parentElement;
    }
    if (!scroller || scroller === document.body) {
      scroller = document.scrollingElement as HTMLElement;
    }

    scrollerRef.current = scroller;

    let raf = 0;
    const update = () => {
      raf = 0;
      setShowBackToTop(scroller.scrollTop > 200);

      const viewportMid =
        scroller.getBoundingClientRect().top + scroller.clientHeight * 0.3;
      let current: (typeof SECTIONS)[number]["id"] = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const node = document.getElementById(s.id);
        if (node && node.getBoundingClientRect().top <= viewportMid) {
          current = s.id;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const visibleSections = useMemo(() => {
    if (!searchFilter) return SECTIONS;
    return SECTIONS.filter((s) =>
      s.label.toLowerCase().includes(searchFilter.toLowerCase())
    );
  }, [searchFilter]);

  const currentSection = useMemo(() => {
    return SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];
  }, [activeSection]);

  const currentSectionIndex = useMemo(() => {
    const idx = SECTIONS.findIndex((s) => s.id === activeSection);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeSection]);

  // Equilibrium calculation
  const equilibrium = useMemo(() => {
    return (fibHigh + fibLow) / 2;
  }, [fibHigh, fibLow]);

  const priceZone = useMemo(() => {
    if (currentTestPrice > equilibrium) {
      const pct = Math.round(((currentTestPrice - fibLow) / (fibHigh - fibLow)) * 100);
      return { type: "PREMIUM", label: "Vùng Giá Đắt (Premium)", pct, action: "Ưu tiên SELL" };
    } else {
      const pct = Math.round(((currentTestPrice - fibLow) / (fibHigh - fibLow)) * 100);
      return { type: "DISCOUNT", label: "Vùng Giá Rẻ (Discount)", pct, action: "Ưu tiên BUY" };
    }
  }, [currentTestPrice, equilibrium, fibHigh, fibLow]);

  const toggleChecklist = (id: string) => {
    setChecklistState((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const checklistCount = useMemo(() => {
    return Object.values(checklistState).filter(Boolean).length;
  }, [checklistState]);

  const copyChecklistMarkdown = () => {
    const md = `### 📋 SMC Institutional Pre-Flight Checklist
- [${checklistState["sweep"] ? "x" : " "}] 1. Liquidity Sweep: Giá đã quét sạch BSL/SSL hoặc Inducement (IDM).
- [${checklistState["zone"] ? "x" : " "}] 2. Pricing Zone: Vị thế SELL tại Premium (>50%) hoặc BUY tại Discount (<50%).
- [${checklistState["fvg"] ? "x" : " "}] 3. Fair Value Gap: Có FVG chưa lấp đóng vai trò nam châm / bảo vệ Entry.
- [${checklistState["choch"] ? "x" : " "}] 4. LTF Confirmation: Khung M1/M5 đã đóng nến xác nhận CHoCH dứt khoát.
- [${checklistState["killzone"] ? "x" : " "}] 5. Killzone Window: Lệnh thực thi trong phiên London / New York Killzone.
- [${checklistState["rr"] ? "x" : " "}] 6. Risk : Reward: Tỷ lệ R:R tối thiểu đạt 1:3 trở lên.`;

    navigator.clipboard.writeText(md);
    setChecklistCopied(true);
    setTimeout(() => setChecklistCopied(false), 2500);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  };

  return (
    <div ref={pageRef} className="relative space-y-6 pb-4">
      {/* 2-Column Layout with Mirror's Edge Exact Sizing & Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sticky Blog TOC Sidebar (Desktop) — lg:col-span-2 */}
        <aside className="hidden lg:block lg:col-span-2 sticky top-4 space-y-2.5">
          <div className="rounded-xl border border-border/50 bg-card/60 p-3 backdrop-blur-md space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-border/30 pb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500 flex items-center gap-1 font-mono">
                <ListFilterIcon className="size-3" /> Mục lục
              </span>
              <Badge variant="outline" className="text-[9px] font-mono px-1 py-0 border-border/40">
                {SECTIONS.length}
              </Badge>
            </div>

            {/* Sidebar quick search */}
            <div className="relative">
              <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
              <input
                type="text"
                placeholder="Lọc phần..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-6 pr-2 py-1 text-[11px] rounded-lg border border-border/50 bg-background/80 focus:outline-none focus:border-amber-500 transition-colors placeholder:text-muted-foreground"
              />
            </div>

            {/* Section Links */}
            <nav className="space-y-0.5 max-h-[55vh] overflow-y-auto pr-0.5 scrollbar-thin">
              {visibleSections.map((s) => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(s.id);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium transition-all group cursor-pointer",
                      isActive
                        ? "bg-amber-500/10 text-amber-500 font-bold border border-amber-500/25"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("size-3 shrink-0", isActive ? "text-amber-500" : "opacity-70 group-hover:opacity-100")} />
                    <span className="truncate">{s.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-border/30 text-[11px] text-muted-foreground space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Ước tính đọc:</span>
                <span className="font-bold text-foreground">15 phút</span>
              </div>
              <div className="flex justify-between">
                <span>Chủ đề:</span>
                <span className="font-bold text-amber-500">SMC & IPDA</span>
              </div>
            </div>
          </div>

          {/* Back to Top Button */}
          <AnimatePresence>
            {showBackToTop && (
              <motion.button
                key="back-to-top-aside"
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                onClick={() =>
                  scrollerRef.current?.scrollTo({
                    top: 0,
                    behavior: reduce ? "auto" : "smooth",
                  })
                }
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/50 bg-card/70 text-[10px] font-bold font-mono text-muted-foreground hover:text-foreground hover:border-amber-500/40 hover:bg-muted/60 transition-all shadow-xs cursor-pointer"
              >
                <ArrowLeftIcon className="size-3 rotate-90 text-amber-500" />
                <span>Lên đầu trang</span>
              </motion.button>
            )}
          </AnimatePresence>
        </aside>

        {/* Main Article Content — lg:col-span-10 */}
        <main className="lg:col-span-10 space-y-6 sm:space-y-8 text-foreground leading-relaxed">
          {/* Hero Banner */}
          <motion.div
            id="tong-quan"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
          >
            <CpuIcon className="absolute right-3 bottom-3 size-24 text-amber-500/10 pointer-events-none" />
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-amber-500 uppercase">
              <ZapIcon className="size-3.5 animate-pulse text-amber-500" />
              SMC & Quantitative Order Flow
            </div>
            <p className="mt-2.5 text-base sm:text-xl font-serif italic text-foreground font-medium leading-snug">
              “Giá không di chuyển ngẫu nhiên. Nó được thuật toán IPDA dẫn dắt chính xác từ vùng thanh khoản này sang vùng thanh khoản khác.”
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-amber-500/20 pt-3 text-xs text-muted-foreground">
              <span className="font-semibold text-amber-500">Smart Money Concepts (SMC)</span>
              <span className="font-mono">IPDA Delivery & Liquidity Matrix</span>
            </div>
          </motion.div>

          {/* Section: Bản chất thật của thị trường */}
          <section id="mo-dau" className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <CpuIcon className="size-4" /> Mở đầu
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Bản Chất Thật của Thị Trường Tài Chính & Thuật Toán IPDA
              </h2>
            </div>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-muted-foreground">
              <p className="first-letter:text-4xl first-letter:font-extrabold first-letter:text-amber-500 first-letter:mr-2.5 first-letter:float-left first-letter:leading-none">
                Thị trường tài chính (Forex, Crypto, Stock, Indices) không hoạt động hoàn toàn theo quy luật cung cầu ngẫu nhiên của số đông trader cá nhân (Retail Traders). Thực tế, giá được điều phối bởi <strong>IPDA (Interbank Price Delivery Algorithm)</strong> — Thuật toán Phân phối Giá Liên ngân hàng — được các tổ chức tài chính lớn (Smart Money / Institutional Players) vận hành với hai mục tiêu tối thượng:
              </p>
            </div>

            {/* Interactive IPDA Dual-Engine Visualizer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <Card className="p-4 sm:p-5 border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-card to-card gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="size-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                    <TargetIcon className="size-4" />
                  </div>
                  <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30 font-mono text-[10px]">
                    Mục tiêu 01
                  </Badge>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-foreground">Thu Gom & Kích Hoạt Thanh Khoản</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                    Quét sạch các cụm lệnh Stop Loss và Buy/Sell Stop của Retail Traders tại các vùng đỉnh/đáy lộ liễu để hấp thụ khối lượng hợp đồng khổng lồ.
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-card/80 border border-border/50 flex items-center justify-between text-xs font-mono text-amber-500">
                  <span>Pool Target:</span>
                  <span className="font-bold">BSL & SSL Clusters</span>
                </div>
              </Card>

              <Card className="p-4 sm:p-5 border-blue-500/30 bg-gradient-to-br from-blue-500/10 via-card to-card gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="size-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500">
                    <ScaleIcon className="size-4" />
                  </div>
                  <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/30 font-mono text-[10px]">
                    Mục tiêu 02
                  </Badge>
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-foreground">Tái Cân Bằng Thị Trường (Rebalance)</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                    Lấp đầy các khoảng trống giá mất cân bằng (Fair Value Gap - FVG / Inefficiency) trước khi tiếp tục hành trình phân phối giá sang giai đoạn tiếp theo.
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-card/80 border border-border/50 flex items-center justify-between text-xs font-mono text-blue-500">
                  <span>Rebalance Metric:</span>
                  <span className="font-bold">50% CE Level</span>
                </div>
              </Card>
            </div>

            {/* Mermaid Architecture Flow */}
            <MermaidDiagram
              title="Kiến Trúc Thuật Toán Phân Phối Giá IPDA (Interbank Price Delivery Algorithm)"
              chart={`flowchart TD
    IPDA["Thuật Toán IPDA (Smart Money)"] --> LP["1. Tìm Kiếm & Gom Thanh Khoản"]
    IPDA --> REB["2. Tái Cân Bằng Thị Trường (Rebalance)"]
    LP --> BSL["BSL: Buy Side Liquidity (Old Highs / EQH / PDH)"]
    LP --> SSL["SSL: Sell Side Liquidity (Old Lows / EQL / PDL)"]
    REB --> FVG["Fair Value Gap (Khoảng trống FVG)"]
    REB --> CE["Consequent Encroachment (Mức 50% CE)"]
    BSL --> SWP["Quét Thanh Khoản (Liquidity Sweep)"]
    SSL --> SWP
    SWP --> CHOCH["Xác Nhận Đảo Chiều (LTF CHoCH)"]
    CHOCH --> ENTRY["Entry Tối Ưu Tại Unmitigated OB / FVG"]
    ENTRY --> TP["Phân Phối Về Vùng Thanh Khoản Đối Diện"]`}
              description="Thuật toán IPDA liên tục luân chuyển giá qua 2 chu trình: Gom thanh khoản và Tái cân bằng các vùng thiếu hụt thanh khoản."
            />
          </section>

          {/* Interactive TradingView Candlestick Chart */}
          <section id="bieu-do-smc" className="space-y-3.5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <BarChart3Icon className="size-4" /> Trực quan hóa tương tác
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Biểu Đồ Nến Thực Chiến SMC (Live Trading Chart)
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Khám phá trực tiếp toàn bộ chu trình Order Flow trên biểu đồ nến thời gian thực với các vùng BSL Sweep, CHoCH, FVG và Target SSL:
              </p>
            </div>

            <InteractiveSmcCandlestickChart />
          </section>

          {/* CHƯƠNG 1: Cấu trúc Thị trường Chuyên sâu */}
          <div className="space-y-5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <GitBranchIcon className="size-4" /> Chương 1
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Cấu Trúc Thị Trường Chuyên Sâu (Market Structure)
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Cấu trúc thị trường là bản đồ dẫn đường của giá. Xác định sai cấu trúc là nguyên nhân hàng đầu dẫn đến các cú "dừng lỗ ảo" (Stop Hunt).
              </p>
            </div>

            {/* 1.1. Cấu trúc Đa khung thời gian */}
            <section id="chuong-1-da-khung" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  1.1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Cấu Trúc Đa Khung Thời Gian (Multi-Timeframe Structure)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Thị trường hoạt động theo cấu trúc phân hình (Fractal) lồng ghép qua 3 cấp độ khung thời gian:
              </p>

              {/* Interactive Structure Navigator */}
              <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/40 text-xs font-bold font-mono">
                <button
                  onClick={() => setActiveStructureTab("macro")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeStructureTab === "macro"
                      ? "bg-card text-purple-400 shadow-xs border border-purple-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>1. Macro (HTF)</span>
                </button>
                <button
                  onClick={() => setActiveStructureTab("swing")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeStructureTab === "swing"
                      ? "bg-card text-amber-500 shadow-xs border border-amber-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>2. Swing (MTF)</span>
                </button>
                <button
                  onClick={() => setActiveStructureTab("internal")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeStructureTab === "internal"
                      ? "bg-card text-emerald-500 shadow-xs border border-emerald-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>3. Internal (LTF)</span>
                </button>
              </div>

              {/* Dynamic Structure Visual Card */}
              <Card className="p-4 sm:p-5 border-border/60 bg-card gap-3">
                {activeStructureTab === "macro" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-7 rounded-lg bg-purple-500/15 text-purple-400 font-bold flex items-center justify-center font-mono text-xs">HTF</span>
                        <h4 className="text-sm sm:text-base font-bold text-foreground">Macro Structure (D1, W1, MN) — Định Hướng Vĩ Mô</h4>
                      </div>
                      <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/30 text-xs">Order Flow Bias</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Xác định xu hướng lớn của tổ chức. Giúp trader không bao giờ đánh ngược hướng dòng tiền định chế liên ngân hàng.
                    </p>
                    <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/20 font-mono text-xs text-purple-300 flex items-center justify-between">
                      <span>Nhiệm vụ: Tìm Liquidity Pool mục tiêu vĩ mô</span>
                      <span className="font-bold">Độ tin cậy: Rất cao</span>
                    </div>
                  </div>
                )}

                {activeStructureTab === "swing" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-7 rounded-lg bg-amber-500/15 text-amber-500 font-bold flex items-center justify-center font-mono text-xs">MTF</span>
                        <h4 className="text-sm sm:text-base font-bold text-foreground">Swing Structure (H4, H1) — Điểm Vào Tiềm Năng (POI)</h4>
                      </div>
                      <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">Point of Interest</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Xác định các đỉnh/đáy Swing quan trọng, các khối Order Block chưa bị khai thác và đo lường khoảng giá Premium/Discount.
                    </p>
                    <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/20 font-mono text-xs text-amber-300 flex items-center justify-between">
                      <span>Nhiệm vụ: Khoanh vùng Unmitigated OB / FVG</span>
                      <span className="font-bold">Mục tiêu: Đợi giá hồi</span>
                    </div>
                  </div>
                )}

                {activeStructureTab === "internal" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="size-7 rounded-lg bg-emerald-500/15 text-emerald-500 font-bold flex items-center justify-center font-mono text-xs">LTF</span>
                        <h4 className="text-sm sm:text-base font-bold text-foreground">Internal Structure (M15, M5, M1) — Tối Ưu Hóa Điểm Vào</h4>
                      </div>
                      <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30 text-xs">Entry Refinement</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Săn tín hiệu xác nhận đảo chiều (CHoCH), bẫy Inducement ở khung nhỏ để vào lệnh với Stop Loss siêu ngắn và tỷ lệ R:R cao.
                    </p>
                    <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/20 font-mono text-xs text-emerald-300 flex items-center justify-between">
                      <span>Nhiệm vụ: Tìm Confirmation CHoCH + FVG M1/M5</span>
                      <span className="font-bold">Tối ưu: R:R &gt; 1:3</span>
                    </div>
                  </div>
                )}
              </Card>
            </section>

            {/* 1.2. Phân biệt BOS và CHoCH */}
            <section id="chuong-1-bos-choch" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  1.2
                </Badge>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  Phân Biệt BOS, CHoCH & Wick Sweep (Trực Quan Hóa Nến)
                </h3>
              </div>

              {/* Break Type Switcher */}
              <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/40 text-xs font-bold font-mono">
                <button
                  onClick={() => setActiveBreakType("bos")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeBreakType === "bos"
                      ? "bg-card text-emerald-500 shadow-xs border border-emerald-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>1. BOS (Body Close)</span>
                </button>
                <button
                  onClick={() => setActiveBreakType("choch")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeBreakType === "choch"
                      ? "bg-card text-amber-500 shadow-xs border border-amber-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>2. CHoCH (Đảo Chiều)</span>
                </button>
                <button
                  onClick={() => setActiveBreakType("sweep")}
                  className={`py-2 px-3 rounded-xl transition-all cursor-pointer ${
                    activeBreakType === "sweep"
                      ? "bg-card text-rose-500 shadow-xs border border-rose-500/40"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>3. Wick Sweep (Bẫy Nến)</span>
                </button>
              </div>

              {/* Interactive Visual Candlestick Demonstration */}
              <Card className="p-4 sm:p-5 border-border/60 bg-card gap-3.5">
                {activeBreakType === "bos" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm sm:text-base font-bold text-emerald-500 font-mono flex items-center gap-2">
                        <TrendingUpIcon className="size-4" /> BOS (Break of Structure) — Tiếp Diễn Xu Hướng
                      </h4>
                      <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30 text-xs">Nến Đóng Body Vượt Đỉnh</Badge>
                    </div>

                    <div className="relative h-40 rounded-2xl bg-muted/30 border border-border/40 p-3 flex items-center justify-center overflow-hidden">
                      <svg className="w-full h-full max-w-md" viewBox="0 0 300 120">
                        <line x1="20" y1="50" x2="280" y2="50" stroke="#f59e0b" strokeDasharray="4 4" strokeWidth="1.5" />
                        <text x="25" y="44" fill="#f59e0b" fontSize="10" fontFamily="monospace" fontWeight="bold">SWING HIGH</text>
                        <text x="210" y="44" fill="#10b981" fontSize="10" fontFamily="monospace" fontWeight="bold">BOS CONFIRMED</text>

                        <line x1="60" y1="35" x2="60" y2="90" stroke="#10b981" strokeWidth="1.5" />
                        <rect x="53" y="50" width="14" height="30" fill="#10b981" rx="2" />

                        <line x1="120" y1="60" x2="120" y2="105" stroke="#ef4444" strokeWidth="1.5" />
                        <rect x="113" y="65" width="14" height="30" fill="#ef4444" rx="2" />

                        <line x1="190" y1="20" x2="190" y2="85" stroke="#10b981" strokeWidth="1.5" />
                        <rect x="183" y="28" width="14" height="45" fill="#10b981" rx="2" />

                        <circle cx="190" cy="28" r="4" fill="#10b981" />
                      </svg>
                    </div>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      Thân nến xanh <strong>đóng cửa dứt khoát</strong> bên trên đường Swing High. Xác nhận lực mua áp đảo tiếp tục đẩy cấu trúc tăng tiến diễn.
                    </p>
                  </div>
                )}

                {activeBreakType === "choch" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm sm:text-base font-bold text-amber-500 font-mono flex items-center gap-2">
                        <RotateCcwIcon className="size-4" /> CHoCH (Change of Character) — Đảo Chiều Sớm
                      </h4>
                      <Badge className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">Phá Vỡ Đáy Xoay Chiều</Badge>
                    </div>

                    <div className="relative h-40 rounded-2xl bg-muted/30 border border-border/40 p-3 flex items-center justify-center overflow-hidden">
                      <svg className="w-full h-full max-w-md" viewBox="0 0 300 120">
                        <line x1="20" y1="70" x2="280" y2="70" stroke="#f59e0b" strokeDasharray="4 4" strokeWidth="1.5" />
                        <text x="25" y="64" fill="#f59e0b" fontSize="10" fontFamily="monospace" fontWeight="bold">STRUCTURAL HIGHER LOW</text>
                        <text x="200" y="86" fill="#f59e0b" fontSize="10" fontFamily="monospace" fontWeight="bold">CHoCH DETECTED</text>

                        <line x1="70" y1="50" x2="70" y2="90" stroke="#10b981" strokeWidth="1.5" />
                        <rect x="63" y="55" width="14" height="25" fill="#10b981" rx="2" />

                        <line x1="130" y1="15" x2="130" y2="60" stroke="#10b981" strokeWidth="1.5" />
                        <rect x="123" y="20" width="14" height="30" fill="#10b981" rx="2" />

                        <line x1="190" y1="40" x2="190" y2="105" stroke="#ef4444" strokeWidth="1.5" />
                        <rect x="183" y="50" width="14" height="45" fill="#ef4444" rx="2" />

                        <circle cx="190" cy="95" r="4" fill="#ef4444" />
                      </svg>
                    </div>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      Nến giảm đóng cửa <strong>xuyên thủng đáy Higher Low gần nhất</strong> tạo ra đỉnh cao nhất. Báo hiệu dòng tiền thông minh đã bắt đầu đổi hướng từ Mua sang Bán.
                    </p>
                  </div>
                )}

                {activeBreakType === "sweep" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm sm:text-base font-bold text-rose-500 font-mono flex items-center gap-2">
                        <AlertTriangleIcon className="size-4" /> Wick Sweep — Bẫy Quét Thanh Khoản Của Thuật Toán
                      </h4>
                      <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-xs">Chỉ Có Râu Nến Vượt Qua</Badge>
                    </div>

                    <div className="relative h-40 rounded-2xl bg-rose-950/10 border border-rose-500/30 p-3 flex items-center justify-center overflow-hidden">
                      <svg className="w-full h-full max-w-md" viewBox="0 0 300 120">
                        <line x1="20" y1="50" x2="280" y2="50" stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1.5" />
                        <text x="25" y="44" fill="#ef4444" fontSize="10" fontFamily="monospace" fontWeight="bold">LIQUIDITY LEVEL (BSL)</text>
                        <text x="175" y="20" fill="#ef4444" fontSize="10" fontFamily="monospace" fontWeight="bold">WICK SWEEP ONLY ❌</text>

                        <line x1="80" y1="40" x2="80" y2="90" stroke="#10b981" strokeWidth="1.5" />
                        <rect x="73" y="50" width="14" height="30" fill="#10b981" rx="2" />

                        <line x1="180" y1="15" x2="180" y2="95" stroke="#ef4444" strokeWidth="1.5" />
                        <rect x="173" y="55" width="14" height="30" fill="#ef4444" rx="2" />

                        <circle cx="180" cy="15" r="4" fill="#ef4444" />
                      </svg>
                    </div>

                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                      <strong className="text-rose-500">Cực kỳ nguy hiểm:</strong> Râu nến đâm xuyên qua đỉnh để bẫy phe mua Breakout và khớp Stop Loss của phe Bán, nhưng thân nến rút chân đóng bên dưới. <span className="text-foreground font-bold">Đây là tín hiệu đảo chiều giảm, KHÔNG PHẢI BOS!</span>
                    </p>
                  </div>
                )}
              </Card>
            </section>
          </div>

          {/* CHƯƠNG 2: Ma trận Thanh khoản & Bẫy Dừng lỗ */}
          <div className="space-y-5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <TargetIcon className="size-4" /> Chương 2
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Ma Trận Thanh Khoản (Liquidity Matrix) & Bẫy Dừng Lỗ
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Thanh khoản chính là "nhiên liệu" để Smart Money dịch chuyển giá. Giá luôn di chuyển từ vùng thanh khoản này đến vùng thanh khoản khác.
              </p>
            </div>

            {/* 2.1. Phân loại các Vùng Thanh khoản Chính */}
            <section id="chuong-2-thanh-khoan" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  2.1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Phân Loại Các Vùng Thanh Khoản Chính (BSL & SSL)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Card className="p-4 sm:p-5 border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-card gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-rose-500 font-mono flex items-center gap-1.5">
                      <TrendingUpIcon className="size-4" /> BSL (Buy Side Liquidity)
                    </span>
                    <Badge variant="outline" className="text-[10px] text-rose-500 border-rose-500/30">
                      Vùng Phía Trên
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Tập trung các lệnh <strong>Stop Loss của phe Short</strong> và lệnh <strong>Buy Stop</strong> của Retail Breakout Traders.
                  </p>
                  <div className="p-2.5 rounded-xl bg-card border border-border/40 text-xs font-mono text-muted-foreground space-y-1">
                    <span className="text-foreground font-bold block">📍 Vị trí thường gặp:</span>
                    <div>• Đỉnh cũ (Old Highs)</div>
                    <div>• Đỉnh bằng nhau (Equal Highs - EQH)</div>
                    <div>• Đỉnh ngày/tuần/tháng trước (PDH / PWH / PMH)</div>
                  </div>
                </Card>

                <Card className="p-4 sm:p-5 border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 via-card to-card gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-emerald-500 font-mono flex items-center gap-1.5">
                      <TrendingDownIcon className="size-4" /> SSL (Sell Side Liquidity)
                    </span>
                    <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30">
                      Vùng Phía Dưới
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Tập trung các lệnh <strong>Stop Loss của phe Long</strong> và lệnh <strong>Sell Stop</strong> của Retail Breakout Traders.
                  </p>
                  <div className="p-2.5 rounded-xl bg-card border border-border/40 text-xs font-mono text-muted-foreground space-y-1">
                    <span className="text-foreground font-bold block">📍 Vị trí thường gặp:</span>
                    <div>• Đáy cũ (Old Lows)</div>
                    <div>• Đáy bằng nhau (Equal Lows - EQL)</div>
                    <div>• Đáy ngày/tuần/tháng trước (PDL / PWL / PML)</div>
                  </div>
                </Card>
              </div>
            </section>

            {/* 2.2. Inducement - Interactive Dynamic Simulator */}
            <section id="chuong-2-inducement" className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                    2.2
                  </Badge>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Inducement (IDM - Bẫy Dụ Dỗ Thanh Khoản)
                  </h3>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsSimulatingIdm(!isSimulatingIdm)}
                  className="h-7 text-xs font-bold gap-1.5 rounded-full px-3 border-amber-500/40 text-amber-500 hover:bg-amber-500/10"
                >
                  {isSimulatingIdm ? (
                    <>
                      <RotateCcwIcon className="size-3" /> Dừng Mô Phỏng
                    </>
                  ) : (
                    <>
                      <PlayIcon className="size-3" /> Chạy Mô Phỏng Quét IDM
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                <strong>Inducement (IDM)</strong> là các cấu trúc giá giả (Minor High / Low) được thuật toán tạo ra nhằm kích hoạt tâm lý FOMO của Retail Traders trước khi chạm vào vùng POI thực sự của Tổ chức:
              </p>

              {/* Dynamic Interactive Flow Simulation Card */}
              <Card className="p-4 sm:p-5 border-border/60 bg-card gap-3 overflow-hidden relative">
                <div className="relative h-56 rounded-2xl bg-gradient-to-b from-muted/40 via-card to-card border border-border/50 p-3.5 flex flex-col justify-between">
                  {/* Institutional POI Top Level */}
                  <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-500">
                    <span className="font-bold flex items-center gap-1.5">
                      <ShieldCheckIcon className="size-3.5" /> VÙNG KHỐI LỆNH TỔ CHỨC (High Probability OB)
                    </span>
                    <Badge className="bg-emerald-500 text-white font-mono text-[9px]">Chưa Mitigate</Badge>
                  </div>

                  {/* IDM Level in the Middle */}
                  <div className="relative my-auto">
                    <div className="p-2 rounded-xl bg-amber-500/10 border border-dashed border-amber-500/40 text-xs font-mono flex items-center justify-between">
                      <span className="text-amber-500 font-bold flex items-center gap-1.5">
                        <AlertTriangleIcon className="size-3.5" /> [ IDM ] Retail nhảy vào SELL sớm tại đây
                      </span>
                      <span className="text-rose-500 font-bold">Stop Loss của Retail ($$$)</span>
                    </div>

                    {/* Animated Price Pulse Bullet */}
                    <motion.div
                      animate={
                        isSimulatingIdm
                          ? {
                              y: [-15, -55, 30],
                              opacity: [1, 1, 1],
                            }
                          : { y: 0, opacity: 0.5 }
                      }
                      transition={{ duration: 3, repeat: isSimulatingIdm ? Infinity : 0, ease: "easeInOut" }}
                      className="absolute right-12 top-2 size-5 rounded-full bg-amber-500 text-white flex items-center justify-center font-mono text-[10px] font-extrabold shadow-lg shadow-amber-500/50"
                    >
                      $
                    </motion.div>
                  </div>

                  {/* Target Expansion Level */}
                  <div className="flex items-center justify-between p-2 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs font-mono text-blue-500">
                    <span className="font-bold">MỤC TIÊU PHÂN PHỐI DÒNG TIỀN (Target SSL / Old Low)</span>
                    <span className="text-[10px]">Take Profit Khổng Lồ</span>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  Khi Retail Traders đặt lệnh sớm tại IDM, họ vô tình tạo ra một cụm Stop Loss mới. Smart Money sẽ dùng chính lượng Stop Loss này để lấp đầy các hợp đồng lớn của mình với giá tối ưu trước khi đẩy thị trường đi đúng hướng.
                </p>
              </Card>
            </section>
          </div>

          {/* CHƯƠNG 3: Ma trận Order Flow — Dấu chân của Smart Money */}
          <div className="space-y-5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <ShieldCheckIcon className="size-4" /> Chương 3
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Ma Trận Order Flow — Dấu Chân Của Smart Money
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Để đi theo Smart Money, trader cần nhận diện chính xác các dấu chân tổ chức để lại trên biểu đồ giá thông qua các khối lệnh và khoảng trống thanh khoản.
              </p>
            </div>

            {/* 3.1. Order Block */}
            <section id="chuong-3-order-block" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  3.1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Order Block (OB) — Vùng Khối Lệnh Tổ Chức Chất Lượng Cao
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                <strong>Order Block</strong> là cây nến tăng cuối cùng trước một đợt giảm mạnh, hoặc cây nến giảm cuối cùng trước một đợt tăng mạnh mà tại đó các tổ chức lớn đã khớp một lượng hợp đồng cực lớn.
              </p>

              {/* 4 Criteria of High Probability OB */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1 text-xs">
                  <span className="font-bold text-emerald-500 flex items-center gap-1.5 font-mono">
                    <CheckCircle2Icon className="size-3.5" /> 1. Tạo ra FVG rõ ràng
                  </span>
                  <p className="text-muted-foreground leading-relaxed">
                    Phải xuất hiện một Fair Value Gap mất cân bằng ngay liền sau cây nến OB để chứng minh có lực đẩy của tổ chức.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1 text-xs">
                  <span className="font-bold text-emerald-500 flex items-center gap-1.5 font-mono">
                    <CheckCircle2Icon className="size-3.5" /> 2. Quét Thanh Khoản (Sweep)
                  </span>
                  <p className="text-muted-foreground leading-relaxed">
                    Bản thân cây nến OB phải trực tiếp quét sạch đỉnh/đáy của cây nến trước đó (Liquidity Sweep).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1 text-xs">
                  <span className="font-bold text-emerald-500 flex items-center gap-1.5 font-mono">
                    <CheckCircle2Icon className="size-3.5" /> 3. Dẫn đến Phá Vỡ Cấu Trúc
                  </span>
                  <p className="text-muted-foreground leading-relaxed">
                    Cú bung giá từ OB phải tạo ra một đợt BOS (Break of Structure) hoặc CHoCH hợp lệ trên biểu đồ.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1 text-xs">
                  <span className="font-bold text-emerald-500 flex items-center gap-1.5 font-mono">
                    <CheckCircle2Icon className="size-3.5" /> 4. Chưa Bị Khai Thác (Unmitigated)
                  </span>
                  <p className="text-muted-foreground leading-relaxed">
                    Giá chưa từng quay lại chạm vào vùng OB này. Một khi OB đã bị chạm vào (Mitigated), giá trị của nó sẽ giảm mạnh.
                  </p>
                </div>
              </div>
            </section>

            {/* 3.2. FVG Interactive CE (50%) Slider & KaTeX Formula */}
            <section id="chuong-3-fvg" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  3.2
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  FVG (Fair Value Gap) & Công Cụ Trực Quan Hóa Mức CE (50%)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                <strong>FVG</strong> xuất hiện khi thị trường dịch chuyển quá nhanh tạo ra khoảng trống giữa Râu Nến 1 và Râu Nến 3. Kéo thanh trượt để xem quy luật lấp 50% Consequent Encroachment (CE):
              </p>

              {/* KaTeX FVG Formula */}
              <LatexMath
                title="Công Thức Điểm Cân Bằng Khoảng Trống FVG (Consequent Encroachment - CE 50%)"
                math={`\\text{CE (50\\% Level)} = \\frac{\\text{FVG High} + \\text{FVG Low}}{2}`}
                description="Thuật toán IPDA luôn có xu hướng đưa giá quay về kiểm định và lấp đầy ít nhất 50% khoảng trống FVG (Mức CE) trước khi bung mạnh tiếp diễn xu hướng."
              />

              {/* Interactive FVG Retracement Visualizer */}
              <Card className="p-4 sm:p-5 border-border/60 bg-card gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold font-mono text-foreground flex items-center gap-1.5">
                    <SlidersIcon className="size-3.5 text-amber-500" />
                    Mức Độ Hồi Quy Lấp FVG (Fill Ratio): <span className="text-amber-500">{fvgFillSlider}%</span>
                  </span>
                  <Badge
                    className={
                      fvgFillSlider >= 50
                        ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30 font-mono text-xs"
                        : "bg-amber-500/15 text-amber-500 border-amber-500/30 font-mono text-xs"
                    }
                  >
                    {fvgFillSlider >= 50 ? "✓ Đã Chạm Mức 50% CE" : "Chưa Đủ Rebalance (< 50%)"}
                  </Badge>
                </div>

                {/* Slider Input */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={fvgFillSlider}
                  onChange={(e) => setFvgFillSlider(Number(e.target.value))}
                  className="w-full accent-amber-500 h-2 bg-muted rounded-lg cursor-pointer"
                />

                {/* Visual Candlestick FVG Diagram */}
                <div className="relative h-44 rounded-2xl bg-muted/30 border border-border/40 p-3 flex items-center justify-center overflow-hidden">
                  <svg className="w-full h-full max-w-md" viewBox="0 0 300 130">
                    <line x1="70" y1="20" x2="70" y2="80" stroke="#ef4444" strokeWidth="1.5" />
                    <rect x="63" y="30" width="14" height="40" fill="#ef4444" rx="2" />
                    <text x="60" y="95" fill="#888" fontSize="9" fontFamily="monospace">Nến 1</text>

                    <line x1="140" y1="10" x2="140" y2="110" stroke="#10b981" strokeWidth="1.5" />
                    <rect x="133" y="15" width="14" height="85" fill="#10b981" rx="2" />
                    <text x="130" y="125" fill="#888" fontSize="9" fontFamily="monospace">Nến 2 (Đẩy)</text>

                    <line x1="210" y1="15" x2="210" y2="70" stroke="#10b981" strokeWidth="1.5" />
                    <rect x="203" y="20" width="14" height="30" fill="#10b981" rx="2" />
                    <text x="200" y="85" fill="#888" fontSize="9" fontFamily="monospace">Nến 3</text>

                    <rect x="50" y="30" width="180" height="40" fill="rgba(245, 158, 11, 0.15)" stroke="#f59e0b" strokeDasharray="3 3" rx="4" />
                    <text x="55" y="45" fill="#f59e0b" fontSize="9" fontFamily="monospace" fontWeight="bold">VÙNG FVG (IMBALANCE)</text>

                    <line x1="50" y1="50" x2="230" y2="50" stroke="#10b981" strokeWidth="1.5" />
                    <text x="175" y="48" fill="#10b981" fontSize="8" fontFamily="monospace" fontWeight="bold">CE (50% Level)</text>

                    <circle cx="260" cy={70 - (fvgFillSlider * 40) / 100} r="5" fill={fvgFillSlider >= 50 ? "#10b981" : "#f59e0b"} />
                    <text x="250" y="25" fill="#fff" fontSize="8" fontFamily="monospace">
                      Giá: {fvgFillSlider}%
                    </text>
                  </svg>
                </div>
              </Card>
            </section>

            {/* 3.3. Breaker Block & Mitigation Block */}
            <section id="chuong-3-breaker" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  3.3
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Breaker Block (BB) & Mitigation Block (MB)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs sm:text-sm">
                <Card className="p-4 border-border/60 bg-card gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground font-mono">Breaker Block (BB)</span>
                    <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/30">Có Quét Liquidity</Badge>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Là một Order Block bị thất bại do cú quét thanh khoản mạnh mẽ. Khi một OB bị đâm thủng hoàn toàn, vai trò của nó bị đảo ngược (Hỗ trợ ➔ Kháng cự hoặc ngược lại). Smart Money quay lại Breaker Block để hòa vốn (Mitigate) các vị thế ngược chiều.
                  </p>
                </Card>

                <Card className="p-4 border-border/60 bg-card gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground font-mono">Mitigation Block (MB)</span>
                    <Badge variant="outline" className="text-[10px] text-blue-500 border-blue-500/30">Không Quét Liquidity</Badge>
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    Tương tự Breaker Block nhưng cây nến tạo vùng không quét đỉnh/đáy trước đó (không có Liquidity Sweep). Độ uy tín và xác suất phản ứng của Mitigation Block thường thấp hơn Breaker Block.
                  </p>
                </Card>
              </div>
            </section>
          </div>

          {/* CHƯƠNG 4: Cơ chế "Dừng Lỗ Ảo" & Kịch bản Sweep & Reclaim */}
          <div className="space-y-5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <ShieldAlertIcon className="size-4" /> Chương 4
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Cơ Chế "Dừng Lỗ Ảo" (Stop Hunt) & Kịch Bản Sweep & Reclaim
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                "Dừng lỗ ảo" xảy ra khi giá vượt qua điểm Stop Loss của bạn đúng vài pips, khớp lệnh cắt lỗ, sau đó ngay lập tức quay đầu chạy như bay về đích Take Profit dự kiến.
              </p>
            </div>

            {/* 4.1. Chu trình AMD */}
            <section id="chuong-4-ipda-amd" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  4.1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Giải Mã Chu Trình Thao Túng IPDA: Mô Hình AMD
                </h3>
              </div>

              {/* Interactive AMD Phase Switcher */}
              <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-muted/60 border border-border/40 text-xs font-bold font-mono">
                <button
                  onClick={() => setActiveAmdPhase("accumulation")}
                  className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeAmdPhase === "accumulation"
                      ? "bg-card text-foreground shadow-xs border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span>1. Accumulation (A)</span>
                </button>
                <button
                  onClick={() => setActiveAmdPhase("manipulation")}
                  className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeAmdPhase === "manipulation"
                      ? "bg-card text-foreground shadow-xs border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="text-rose-500">2. Manipulation (M)</span>
                </button>
                <button
                  onClick={() => setActiveAmdPhase("distribution")}
                  className={`py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeAmdPhase === "distribution"
                      ? "bg-card text-foreground shadow-xs border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className="text-emerald-500">3. Distribution (D)</span>
                </button>
              </div>

              <Card className="p-4 sm:p-5 border-border/60 bg-card gap-2.5 text-xs sm:text-sm">
                {activeAmdPhase === "accumulation" && (
                  <div className="space-y-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-foreground">Giai Đoạn 1: Accumulation (Tích Lũy)</h4>
                    <p className="text-muted-foreground leading-relaxed">
                      Giá di chuyển trong phạm vi biên độ hẹp (Ranging), tạo ra các đỉnh bằng nhau (EQH) và đáy bằng nhau (EQL). Mục đích của thuật toán là dụ dỗ các trader đặt Stop Loss dày đặc ở hai đầu biên độ.
                    </p>
                  </div>
                )}
                {activeAmdPhase === "manipulation" && (
                  <div className="space-y-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-rose-500">Giai Đoạn 2: Manipulation (Thao Túng / Bẫy Dừng Lỗ)</h4>
                    <p className="text-muted-foreground leading-relaxed">
                      Thuật toán tạo ra một cú đẩy giá cực mạnh vượt ra khỏi phạm vi tích lũy (Judas Swing), kích hoạt toàn bộ lệnh cắt lỗ của phe Retail và bẫy những trader đánh Breakout trước khi đảo chiều đột ngột.
                    </p>
                  </div>
                )}
                {activeAmdPhase === "distribution" && (
                  <div className="space-y-1.5">
                    <h4 className="text-sm sm:text-base font-bold text-emerald-500">Giai Đoạn 3: Distribution / Expansion (Phân Phối & Bùng Nổ)</h4>
                    <p className="text-muted-foreground leading-relaxed">
                      Sau khi đã thu gom đủ thanh khoản, giá bung mạnh theo hướng đi thực sự của Tổ chức và mở rộng biên độ (Expansion) về các mục tiêu POI lớn ở khung thời gian cao hơn.
                    </p>
                  </div>
                )}
              </Card>

              {/* AMD Mermaid Flowchart */}
              <MermaidDiagram
                title="Sơ Đồ Chu Trình Thao Túng IPDA: Mô Hình AMD"
                chart={`flowchart LR
    A["A: Accumulation<br/>(Tích lũy biên hẹp EQH/EQL)"] -->|"Judas Swing (Bẫy giá giả)"| M["M: Manipulation<br/>(Quét sạch Stop Loss 2 đầu)"]
    M -->|"BOS & Expansion"| D["D: Distribution<br/>(Bùng nổ phân phối về POI vĩ mô)"]`}
                description="Mô hình kinh điển lặp đi lặp lại hàng ngày trong các phiên giao dịch: Á (Tích lũy) ➔ Âu (Thao túng) ➔ Mỹ (Phân phối)."
              />
            </section>

            {/* 4.2. Kịch bản Sweep & Reclaim 5 bước */}
            <section id="chuong-4-sweep-reclaim" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  4.2
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Mô Hình Kịch Bản Quét Thanh Khoản 5 Bước (Sweep & Reclaim)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Để tránh bị dính bẫy dừng lỗ, trader cần kiên nhẫn chờ kịch bản xác nhận Sweep & Reclaim hoàn tất:
              </p>

              {/* Sequence Diagram for Sweep & Reclaim */}
              <MermaidDiagram
                title="Kịch Bản Tuần Tự 5 Bước Sweep & Reclaim Theo Dấu Chân Smart Money"
                chart={`sequenceDiagram
    autonumber
    actor Retail as Retail Traders
    participant Market as Thị Trường (Giá)
    participant IPDA as Smart Money / IPDA
    Retail->>Market: Đặt lệnh Breakout & Dừng lỗ tại đỉnh cũ (BSL)
    IPDA->>Market: Đẩy Judas Swing đâm thủng đỉnh cũ (Wick Sweep)
    Market-->>Retail: Kích hoạt toàn bộ Stop Loss & Bẫy mua đuổi
    IPDA->>Market: Rút chân nến dứt khoát đóng cửa bên trong (Reclaim)
    IPDA->>Market: Tạo tín hiệu CHoCH + FVG ở khung nhỏ M1/M5
    Market-->>IPDA: Giá hồi về test 50% CE FVG / OB ➔ Bung mạnh về Target`}
                description="Quy trình chuẩn từng bước giúp nhận diện và tham gia lệnh ngay tại thời điểm Smart Money gom hàng xong."
              />

              <div className="space-y-2 pt-1">
                <div className="p-3.5 rounded-xl border border-border/50 bg-card flex items-start gap-3 text-xs sm:text-sm">
                  <span className="size-6 rounded-full bg-amber-500/15 text-amber-500 font-bold font-mono flex items-center justify-center shrink-0">1</span>
                  <div>
                    <strong className="text-foreground block">Tiếp Cận Vùng Thanh Khoản:</strong>
                    <span className="text-muted-foreground">Giá tiến sát vùng đỉnh/đáy quan trọng (Key Liquidity Level: PDH/PDL, EQH/EQL).</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 flex items-start gap-3 text-xs sm:text-sm">
                  <span className="size-6 rounded-full bg-rose-500/20 text-rose-500 font-bold font-mono flex items-center justify-center shrink-0">2</span>
                  <div>
                    <strong className="text-rose-500 block">Cú Quét Thanh Khoản (Sweep BSL/SSL):</strong>
                    <span className="text-muted-foreground">Râu nến đâm xuyên qua vùng Liquidity nhưng <strong>NẾN KHÔNG ĐƯỢC PHÉP ĐÓNG CỬA</strong> phía trên/dưới.</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 flex items-start gap-3 text-xs sm:text-sm">
                  <span className="size-6 rounded-full bg-emerald-500/20 text-emerald-500 font-bold font-mono flex items-center justify-center shrink-0">3</span>
                  <div>
                    <strong className="text-emerald-500 block">Rút Chân & Đóng Nến Quay Lại (Reclaim):</strong>
                    <span className="text-muted-foreground">Giá rút chân dứt khoát và đóng cửa quay trở lại bên trong phạm vi cấu trúc trước đó.</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-border/50 bg-card flex items-start gap-3 text-xs sm:text-sm">
                  <span className="size-6 rounded-full bg-amber-500/15 text-amber-500 font-bold font-mono flex items-center justify-center shrink-0">4</span>
                  <div>
                    <strong className="text-foreground block">Xác Nhận Đảo Chiều Khung Nhỏ (LTF CHoCH):</strong>
                    <span className="text-muted-foreground">Chuyển sang khung M1/M5, chờ xuất hiện một cú CHoCH dứt khoát xác nhận dòng tiền đã đảo hướng.</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-border/50 bg-card flex items-start gap-3 text-xs sm:text-sm">
                  <span className="size-6 rounded-full bg-emerald-500/20 text-emerald-500 font-bold font-mono flex items-center justify-center shrink-0">5</span>
                  <div>
                    <strong className="text-foreground block">Kích Hoạt Lệnh Tại FVG / OB Mới:</strong>
                    <span className="text-muted-foreground">Đặt lệnh Limit tại vùng FVG hoặc Order Block vừa được tạo ra từ cú CHoCH đó, SL đặt ngay sau râu nến vừa Sweep.</span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* CHƯƠNG 5: Quy trình Giao dịch Thực chiến & Bộ Quy tắc */}
          <div className="space-y-5 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-amber-500">
                <CompassIcon className="size-4" /> Chương 5
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Quy Trình Giao Dịch Thực Chiến & Bộ Quy Tắc
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Chuẩn hóa các bước lập kế hoạch và bộ lọc kiểm duyệt lệnh trước khi nhấn nút giao dịch trên thị trường.
              </p>
            </div>

            {/* 5.1. Interactive Premium vs Discount Range & Position Sizing Calculator */}
            <section id="chuong-5-quy-trinh" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  5.1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Công Cụ Tính Định Giá Cân Bằng (Equilibrium & Premium / Discount)
                </h3>
              </div>

              {/* Fibonacci Premium / Discount Formula Box with LaTeX */}
              <LatexMath
                title="Công Thức Định Giá Cân Bằng (Equilibrium) & Phân Vùng Premium / Discount"
                math={`\\text{Equilibrium (50\\% Level)} = \\frac{\\text{Swing High} + \\text{Swing Low}}{2}`}
                description="Nguyên lý định lượng cốt lõi của Smart Money: Mua sỉ ở vùng Discount (Giá rẻ dưới 50%) và Bán lẻ ở vùng Premium (Giá đắt trên 50%)."
              />

              <LatexMath
                title="Tỷ Lệ Lợi Nhuận / Rủi Ro Tối Thiểu (Risk : Reward Ratio - R:R)"
                math={`\\text{Risk : Reward (R:R)} = \\frac{| \\text{Take Profit} - \\text{Entry Price} |}{| \\text{Entry Price} - \\text{Stop Loss Price} |} \\ge 3.0`}
                description="Luôn đảm bảo tỷ lệ R:R đạt tối thiểu 1:3. Với tỷ lệ này, bạn chỉ cần tỷ lệ thắng 30% vẫn duy trì tăng trưởng vốn bền vững."
              />

              {/* Dynamic Interactive Fibonacci Calculator */}
              <Card className="p-4 sm:p-5 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-card to-card gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="space-y-1 p-2.5 rounded-xl bg-card border border-border/50">
                    <label className="text-muted-foreground block">Swing High (Đỉnh Range):</label>
                    <input
                      type="number"
                      value={fibHigh}
                      onChange={(e) => setFibHigh(Number(e.target.value))}
                      className="w-full p-1 rounded-lg bg-background border border-border/60 text-foreground font-bold text-xs"
                    />
                  </div>

                  <div className="space-y-1 p-2.5 rounded-xl bg-card border border-border/50">
                    <label className="text-muted-foreground block">Swing Low (Đáy Range):</label>
                    <input
                      type="number"
                      value={fibLow}
                      onChange={(e) => setFibLow(Number(e.target.value))}
                      className="w-full p-1 rounded-lg bg-background border border-border/60 text-foreground font-bold text-xs"
                    />
                  </div>

                  <div className="space-y-1 p-2.5 rounded-xl bg-card border border-border/50">
                    <label className="text-muted-foreground block">Giá Hiện Tại (Test Price):</label>
                    <input
                      type="number"
                      value={currentTestPrice}
                      onChange={(e) => setCurrentTestPrice(Number(e.target.value))}
                      className="w-full p-1 rounded-lg bg-background border border-amber-500 text-amber-500 font-bold text-xs"
                    />
                  </div>
                </div>

                {/* Range Bar Indicator */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-500 font-bold">🟢 Discount ({fibLow})</span>
                    <span className="text-amber-500 font-bold">Equilibrium 50% = {equilibrium}</span>
                    <span className="text-rose-500 font-bold">🔴 Premium ({fibHigh})</span>
                  </div>

                  <div className="relative h-5 w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500 p-0.5 overflow-hidden shadow-inner">
                    <div
                      className="absolute top-0 bottom-0 w-2 bg-white rounded-full shadow-lg transition-all"
                      style={{
                        left: `${Math.max(0, Math.min(100, ((currentTestPrice - fibLow) / (fibHigh - fibLow)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-card border border-border/60 flex items-center justify-between flex-wrap gap-2 text-xs sm:text-sm">
                  <div>
                    <span className="text-muted-foreground block">Trạng thái định giá tại mức {currentTestPrice}:</span>
                    <strong className={priceZone.type === "PREMIUM" ? "text-rose-500 text-sm sm:text-base" : "text-emerald-500 text-sm sm:text-base"}>
                      {priceZone.label} ({priceZone.pct}%)
                    </strong>
                  </div>
                  <Badge className={priceZone.type === "PREMIUM" ? "bg-rose-500 text-white text-xs" : "bg-emerald-500 text-white text-xs"}>
                    {priceZone.action}
                  </Badge>
                </div>
              </Card>
            </section>

            {/* 5.2. Các tắc nghẽn & Killzones */}
            <section id="chuong-5-tac-nghen" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-amber-500/10 text-amber-500 border-amber-500/30">
                  5.2
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Các Tắc Nghẽn Cần Tránh & Khung Giờ Killzones
                </h3>
              </div>

              {/* 3 Common Traps */}
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs sm:text-sm space-y-1">
                  <div className="font-bold text-rose-500 flex items-center gap-1.5">
                    <AlertTriangleIcon className="size-3.5" /> ❌ Rủi ro 1: Đặt Stop Loss ngay tại đỉnh/đáy quá lộ liễu
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Khắc phục:</strong> Luôn đặt khoảng đệm (Buffer) phù hợp với độ biến động ATR hoặc đặt Stop Loss an toàn phía sau vùng FVG/OB tiếp theo.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs sm:text-sm space-y-1">
                  <div className="font-bold text-rose-500 flex items-center gap-1.5">
                    <AlertTriangleIcon className="size-3.5" /> ❌ Rủi ro 2: Vào lệnh tại Order Block "yếu"
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Khắc phục:</strong> Bỏ qua các OB không tạo FVG hoặc không quét thanh khoản. Chỉ giao dịch tại OB trực tiếp tham gia phá vỡ cấu trúc.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/5 text-xs sm:text-sm space-y-1.5">
                  <div className="font-bold text-rose-500 flex items-center gap-1.5">
                    <ClockIcon className="size-3.5" /> ❌ Rủi ro 3: Giao dịch ngoài khung giờ thuật toán (Killzones)
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Khắc phục:</strong> Thuật toán IPDA phân phối giá mạnh nhất vào các phiên giao dịch chính:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-xs text-foreground">
                    <div className="p-2.5 rounded-xl bg-card border border-border/40 flex items-center justify-between">
                      <span>🇬🇧 London Killzone:</span>
                      <span className="font-bold text-amber-500">14:00 - 17:00 (VN)</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-card border border-border/40 flex items-center justify-between">
                      <span>🇺🇸 New York Killzone:</span>
                      <span className="font-bold text-amber-500">19:30 - 22:30 (VN)</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 5.3. Checklist Kiểm duyệt Lệnh Thực chiến */}
            <section id="chuong-5-checklist" className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs bg-emerald-500/10 text-emerald-500 border-emerald-500/30">
                    5.3
                  </Badge>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Bảng Tổng Kết Quy Trình Kiểm Duyệt Lệnh (Checklist Before Entry)
                  </h3>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyChecklistMarkdown}
                  className="text-xs h-7 gap-1.5 rounded-full px-3"
                >
                  {checklistCopied ? (
                    <>
                      <CheckIcon className="size-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Đã chép Checklist MD</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      <span>Sao chép Checklist Markdown</span>
                    </>
                  )}
                </Button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-card border border-border/50 text-xs font-mono">
                <span>Tiến độ điều kiện hợp lệ:</span>
                <span className="font-bold text-emerald-500">{checklistCount} / {SMC_CHECKLIST.length} Tiêu chí</span>
              </div>

              {/* Interactive Checklist Box */}
              <div className="space-y-2">
                {SMC_CHECKLIST.map((item, idx) => {
                  const isChecked = !!checklistState[item.id];
                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleChecklist(item.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 text-xs sm:text-sm ${
                        isChecked
                          ? "bg-emerald-500/10 border-emerald-500/40 text-foreground"
                          : "bg-card border-border/50 text-muted-foreground hover:bg-muted/40"
                      }`}
                    >
                      <div className={`mt-0.5 size-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                        isChecked ? "bg-emerald-500 border-emerald-500 text-white" : "border-border"
                      }`}>
                        {isChecked && <CheckIcon className="size-3" />}
                      </div>
                      <div className="space-y-0.5 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-foreground">{idx + 1}. {item.title}</strong>
                          <Badge variant="outline" className="text-[9px] font-mono shrink-0">
                            {item.tag}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Bottom Back-to-Top Button Banner */}
          <div className="pt-4 border-t border-border/30 flex justify-center">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                scrollerRef.current?.scrollTo({
                  top: 0,
                  behavior: reduce ? "auto" : "smooth",
                });
              }}
              className="group relative flex items-center gap-2 rounded-full border border-amber-500/40 bg-card px-5 py-2 text-xs font-bold text-foreground shadow-sm hover:border-amber-500 transition-all cursor-pointer"
            >
              <ArrowLeftIcon className="size-3.5 rotate-90 text-amber-500 transition-transform group-hover:-translate-y-0.5" />
              <span>Trở về đầu trang</span>
            </motion.button>
          </div>
        </main>
      </div>

      {/* Floating Companion TOC Pill & Sheet via React Portal directly to document.body */}
      {mounted &&
        createPortal(
          <>
            <div className="lg:hidden fixed bottom-5 right-3 sm:right-6 z-50 flex items-center gap-2 max-w-[calc(100vw-1.5rem)] pointer-events-auto">
              {/* Back to Top button when scrolled */}
              <AnimatePresence>
                {showBackToTop && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 10 }}
                    transition={{ duration: 0.2 }}
                    onClick={() =>
                      scrollerRef.current?.scrollTo({
                        top: 0,
                        behavior: reduce ? "auto" : "smooth",
                      })
                    }
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/50 bg-card/90 text-muted-foreground hover:text-foreground hover:bg-muted shadow-2xl backdrop-blur-xl transition-all active:scale-95 cursor-pointer"
                    title="Trở về đầu trang"
                    aria-label="Trở về đầu trang"
                  >
                    <ArrowLeftIcon className="size-4 rotate-90" />
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Dynamic Section Tracking Pill with anchored compact Popover */}
              <Popover open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
                <PopoverTrigger asChild>
                  <motion.button
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="group relative flex items-center gap-2 rounded-full border border-amber-500/40 bg-card/95 dark:bg-card/90 p-1.5 pr-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.5),0_0_1px_1px_rgba(245,158,11,0.25)] backdrop-blur-2xl transition-all overflow-hidden cursor-pointer"
                  >
                    <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400/30 to-transparent pointer-events-none" />

                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30">
                      {(() => {
                        const ActiveIcon = currentSection.icon;
                        return <ActiveIcon className="size-3.5" />;
                      })()}
                    </span>

                    <div className="flex flex-col text-left min-w-0 max-w-[130px] sm:max-w-[190px]">
                      <span className="text-[9px] font-mono font-bold text-amber-500 uppercase tracking-wider leading-tight truncate">
                        Phần {currentSectionIndex}/{SECTIONS.length}
                      </span>
                      <span className="text-xs font-bold text-foreground truncate group-hover:text-amber-500 transition-colors leading-tight">
                        {currentSection.label}
                      </span>
                    </div>

                    <div className="h-3.5 w-px bg-border/50 shrink-0" />

                    <div className="flex items-center gap-1 text-[11px] font-bold text-amber-500 shrink-0">
                      <ListFilterIcon className="size-3.5" />
                      <span>Mục lục</span>
                    </div>
                  </motion.button>
                </PopoverTrigger>

                <PopoverContent
                  side="top"
                  align="end"
                  sideOffset={10}
                  className="w-[280px] sm:w-[320px] max-h-[380px] rounded-3xl border border-border/50 bg-card/95 dark:bg-card/95 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-2xl flex flex-col gap-2.5 z-50 overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-border/30 pb-2 px-1">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
                        <ListFilterIcon className="size-3.5" />
                      </span>
                      <span className="text-xs font-extrabold text-foreground">
                        Mục lục bài viết
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[9px] font-mono rounded-full px-2 py-0 border-border/40">
                      {SECTIONS.length} phần
                    </Badge>
                  </div>

                  <div className="relative">
                    <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Lọc phần..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="w-full pl-7 pr-3 py-1 text-[11px] rounded-full border border-border/50 bg-background/80 focus:outline-none focus:border-amber-500 transition-colors placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 scrollbar-thin max-h-[220px]">
                    {visibleSections.map((s) => {
                      const Icon = s.icon;
                      const isActive = activeSection === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            setMobileTocOpen(false);
                            setTimeout(() => {
                              scrollToSection(s.id);
                            }, 100);
                          }}
                          className={cn(
                            "w-full flex items-center justify-between p-2 rounded-xl text-[11px] font-medium transition-all text-left cursor-pointer",
                            isActive
                              ? "bg-amber-500/15 text-amber-500 border border-amber-500/30 shadow-xs font-bold"
                              : "bg-muted/30 text-foreground/80 hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Icon className={cn("size-3.5 shrink-0", isActive ? "text-amber-500" : "text-muted-foreground")} />
                            <span className="truncate">{s.label}</span>
                          </div>
                          <span className="text-[9px] font-mono text-muted-foreground shrink-0 ml-1">
                            {s.cat}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
