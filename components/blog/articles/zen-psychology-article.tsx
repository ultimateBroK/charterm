"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  BrainIcon,
  HeartIcon,
  ShieldCheckIcon,
  SparklesIcon,
  CheckCircle2Icon,
  FlameIcon,
  QuoteIcon,
  ScaleIcon,
  CompassIcon,
  EyeIcon,
  AlertTriangleIcon,
  RadioIcon,
  ActivityIcon,
  WindIcon,
  BookOpenIcon,
  CopyIcon,
  CheckIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  TrendingUpIcon,
  LightbulbIcon,
  LayersIcon,
  TargetIcon,
  ScrollTextIcon,
  ListFilterIcon,
  SearchIcon,
  ArrowLeftIcon,
  ClockIcon,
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

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "tong-quan", label: "Tổng quan & Hero", icon: SparklesIcon, cat: "Hero" },
  { id: "mo-dau", label: "Đấu trường tâm trí", icon: BrainIcon, cat: "Intro" },
  { id: "ty-le-80-20", label: "Tỷ lệ vàng 80/20", icon: ScaleIcon, cat: "Mindset" },
  { id: "bay-fomo", label: "1. Bẫy FOMO (Đu đỉnh)", icon: FlameIcon, cat: "Traps" },
  { id: "bay-bay-dan", label: "2. Bản năng bầy đàn", icon: RadioIcon, cat: "Traps" },
  { id: "bay-fud", label: "3. Bẫy FUD (Cắt đáy)", icon: ShieldAlertIcon, cat: "Traps" },
  { id: "4-nguyen-ly-zen", label: "4 Nguyên lý Zen cốt lõi", icon: CompassIcon, cat: "Core" },
  { id: "ma-tran-rain", label: "Ma trận R.A.I.N", icon: TargetIcon, cat: "Action" },
  { id: "quan-tri-rui-ro", label: "Quản trị rủi ro tự động", icon: ShieldCheckIcon, cat: "Risk" },
  { id: "pre-market-zen", label: "Thiền thở & 3 Lời thệ", icon: WindIcon, cat: "Ritual" },
  { id: "nhat-ky-chanh-niem", label: "Nhật ký giao dịch Zen", icon: ScrollTextIcon, cat: "Journal" },
  { id: "loi-ket", label: "Con đường Zen Trader", icon: HeartIcon, cat: "Outro" },
] as const;

/* ------------------------------------------------------------------ */
/* RAIN Matrix Data                                                   */
/* ------------------------------------------------------------------ */

const RAIN_STEPS = [
  {
    letter: "R",
    name: "Recognize",
    viName: "Nhận diện",
    tagline: "Gọi tên cảm xúc ngay khi nó khởi sinh",
    zenAction: "Tự nói với chính mình: \"Tâm trí mình đang bị FOMO hoặc Sợ hãi chi phối.\"",
    tradingAction: "Tạm dừng tay trước nút bấm đặt lệnh. Thừa nhận nhịp tim tăng, lòng tham hoặc nỗi hoảng loạn đang xuất hiện thay vì phớt lờ chúng.",
    quote: "Không thể chế ngự kẻ thù nếu bạn không nhìn thấy nó.",
    color: "from-amber-500/20 to-amber-500/5 text-amber-500 border-amber-500/30",
    badgeColor: "bg-amber-500/10 text-amber-500 border-amber-500/30",
  },
  {
    letter: "A",
    name: "Allow",
    viName: "Chấp nhận",
    tagline: "Cho phép cảm xúc tồn tại mà không phán xét",
    zenAction: "Không cố đè nén, không tự trách bản thân: Hãy để sự hồi hộp hay tiếc nuối hiện hữu tự nhiên như một vị khách ghé thăm.",
    tradingAction: "Chấp nhận rằng lòng tham và sợ hãi là phản xạ sinh học tự nhiên của con người trước biến động tiền tệ. Không đánh đổi bằng hành vi bốc đồng.",
    quote: "Sự kháng cự sinh ra đau khổ. Chấp nhận mang lại bình an.",
    color: "from-blue-500/20 to-blue-500/5 text-blue-500 border-blue-500/30",
    badgeColor: "bg-blue-500/10 text-blue-500 border-blue-500/30",
  },
  {
    letter: "I",
    name: "Investigate",
    viName: "Quan sát",
    tagline: "Điều tra nguyên nhân gốc rễ bằng sự tỉnh táo",
    zenAction: "Tự vấn: \"Cảm xúc này đến từ đâu? Từ việc vào volume quá lớn, từ áp lực tiền bạc, hay do thấy người khác khoe lãi?\"",
    tradingAction: "Kiểm tra lại kế hoạch giao dịch: Lệnh này có nằm trong Setup chuẩn hay chỉ là phản xạ trả thù (Revenge Trading) sau một cú Stop-loss?",
    quote: "Khi soi rọi ánh sáng trí tuệ, bóng tối của ảo tưởng sẽ tự tan biến.",
    color: "from-purple-500/20 to-purple-500/5 text-purple-500 border-purple-500/30",
    badgeColor: "bg-purple-500/10 text-purple-500 border-purple-500/30",
  },
  {
    letter: "N",
    name: "Non-identification",
    viName: "Tách rời",
    tagline: "Bạn là người quan sát, không phải là cảm xúc đó",
    zenAction: "Nhận thức sâu sắc: \"Tôi là người quan sát cơn bão cảm xúc này, tôi KHÔNG PHẢI là cơn bão đó.\" Rời khỏi màn hình 15 phút.",
    tradingAction: "Đứng dậy khỏi bàn làm việc, uống một ngụm nước, hít thở sâu. Khi tâm trí đã tách khỏi trạng thái kích động, mới quay lại với kế hoạch định sẵn.",
    quote: "Trời có thể mưa bão, nhưng bầu trời không bao giờ bị ướt.",
    color: "from-emerald-500/20 to-emerald-500/5 text-emerald-500 border-emerald-500/30",
    badgeColor: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  },
];

/* ------------------------------------------------------------------ */
/* 4 Zen Principles Data                                              */
/* ------------------------------------------------------------------ */

const ZEN_PRINCIPLES = [
  {
    pali: "ANICCA",
    vietnamese: "Vô Thường",
    kanji: "無常",
    subtitle: "Chấp nhận Tính ngẫu nhiên của Thị trường",
    color: "emerald",
    icon: WindIcon,
    reality: "Thị trường là một hệ thống phức hợp không định hình (Complex Adaptive System). Không có bất kỳ mô hình kỹ thuật hay thuật toán nào đúng 100%.",
    zenMindset: "Mọi giao dịch chỉ là một trò chơi xác suất (Probabilistic Game). Thắng và thua chỉ là hai mặt của một đồng xu.",
    actionKey: "Khi chấp nhận xác suất thua là một phần tất yếu của cuộc chơi, bạn sẽ không còn cay cú, tiếc nuối hay đau khổ mỗi khi cắn Stop-loss.",
  },
  {
    pali: "MINDFULNESS",
    vietnamese: "Chánh Niệm",
    kanji: "正念",
    subtitle: "Hiện diện trong từng Nhịp thở của Lệnh",
    color: "blue",
    icon: ActivityIcon,
    reality: "Trader nghiệp dư thường sống trong Quá khứ (\"Giá như mình cắt lỗ sớm hơn\") hoặc phóng chiếu vào Tương lai (\"Nến này mà chạm TP mình sẽ đổi xe\").",
    zenMindset: "Chánh niệm yêu cầu bạn tập trung trọn vẹn vào Ngay lúc này (Here and Now).",
    actionKey: "Quan sát thực tại: Lệnh đang chạy ra sao? Điểm rủi ro hiện tại là gì? Có đúng kế hoạch ban đầu không? Loại bỏ mọi ảo tưởng ngoài bản kế hoạch.",
  },
  {
    pali: "EGOLESSNESS",
    vietnamese: "Buông Bỏ Cái Tôi",
    kanji: "無我",
    subtitle: "Thị trường luôn đúng — Đừng tranh cãi",
    color: "purple",
    icon: ShieldCheckIcon,
    reality: "Cái tôi (Ego) khiến trader không chấp nhận mình sai, dẫn đến việc gồng lỗ vô tận, bình quân giá xuống (Martingale) hoặc giao dịch trả thù (Revenge Trading).",
    zenMindset: "Cắt lỗ không phải là thất bại của bản thân — đó chỉ là Chi phí Kinh doanh (Cost of Doing Business).",
    actionKey: "Khi buông bỏ cái tôi bảo thủ, bạn nhẹ nhàng cắt đứt lệnh thua theo đúng tỷ lệ định sẵn mà không hề tổn thương lòng tự trọng.",
  },
  {
    pali: "MU (EMPTINESS)",
    vietnamese: "Tâm Vô",
    kanji: "無",
    subtitle: "Nhìn Thị trường như Nó vốn là",
    color: "amber",
    icon: EyeIcon,
    reality: "Trader thường bóp méo biểu đồ qua lăng kính mong muốn cá nhân: \"Tôi đang cần tiền trả nợ tuần này nên cây nến này bắt buộc phải tăng mạnh\".",
    zenMindset: "Hãy nhìn đồ thị bằng sự vô tư, trong trẻo, không định kiến: Xu hướng tăng là tăng, xu hướng giảm là giảm.",
    actionKey: "Không ép thị trường phải chiều chuộng kỳ vọng của bạn. Nương theo dòng chảy tự nhiên như dòng nước chảy quanh tảng đá.",
  },
];

/* ------------------------------------------------------------------ */
/* Pre-market Zen Vows                                                */
/* ------------------------------------------------------------------ */

const ZEN_VOWS = [
  {
    id: 1,
    title: "Chấp Nhận Rủi Ro Tuyệt Đối",
    quote: "Tôi hoàn toàn chấp nhận số tiền có thể mất trước khi nhấn nút vào lệnh. Nếu chạm Stop-loss, đó là chi phí bảo hiểm cho hệ thống.",
  },
  {
    id: 2,
    title: "Tư Duy Xác Suất Khách Quan",
    quote: "Thắng hay thua của một lệnh đơn lẻ không phản ánh năng lực của tôi. Nó chỉ là một kết quả ngẫu nhiên trong chuỗi hàng trăm lệnh.",
  },
  {
    id: 3,
    title: "Kỷ Luật Là Phẩm Hạnh",
    quote: "Tôi trung thành với kế hoạch giao dịch đã lập sẵn, tuyệt đối không hành động theo xung cảm nhất thời hay tiếng ồn của đám đông.",
  },
];

export function ZenPsychologyArticle() {
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [activeRainTab, setActiveRainTab] = useState(0);
  const [vowsChecked, setVowsChecked] = useState<Record<number, boolean>>({});
  const [isBreathing, setIsBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState<"Hít vào (4s)" | "Giữ tâm (4s)" | "Thở ra (4s)" | "Tĩnh lặng (4s)">("Hít vào (4s)");
  const [journalCopied, setJournalCopied] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Scrollspy & Progress handler like Mirror's Edge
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

  // Filter sections for TOC sidebar search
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

  // Mindfulness Breathing animation cycle
  useEffect(() => {
    if (!isBreathing) return;
    const phases: Array<"Hít vào (4s)" | "Giữ tâm (4s)" | "Thở ra (4s)" | "Tĩnh lặng (4s)"> = [
      "Hít vào (4s)",
      "Giữ tâm (4s)",
      "Thở ra (4s)",
      "Tĩnh lặng (4s)",
    ];
    let step = 0;
    const interval = setInterval(() => {
      step = (step + 1) % phases.length;
      setBreathPhase(phases[step]);
    }, 4000);
    return () => clearInterval(interval);
  }, [isBreathing]);

  const toggleVow = (id: number) => {
    setVowsChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyJournalMarkdown = () => {
    const md = `| Ngày/Giờ | Mã/Thị trường | Vị thế (Buy/Sell) | Cảm xúc khi vào (1-10) | Lý do vào lệnh (Hệ thống/FOMO) | Kỷ luật SL/TP | Bài học Zen rút ra |
|---|---|---|---|---|---|---|
| 14/08/2026 09:30 | BTC/USDT | BUY | 8 (Hồi hộp, FOMO) | Thấy nến M5 đẩy mạnh vượt đỉnh | Có (SL 1.5%) | Đã vội vã vào lệnh khi chưa có xác nhận ở H1. Cần kiên nhẫn đợi đóng nến. |
| 14/08/2026 14:15 | EUR/USD | SELL | 3 (Điềm tĩnh) | Phản ứng tại vùng thanh khoản Liquidity Sweep | Có (SL 1%) | Tuân thủ 100% setup. Lệnh cắn TP bình an, không hưng phấn quá mức. |`;

    navigator.clipboard.writeText(md);
    setJournalCopied(true);
    setTimeout(() => setJournalCopied(false), 2500);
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
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-500 flex items-center gap-1 font-mono">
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
                className="w-full pl-6 pr-2 py-1 text-[11px] rounded-lg border border-border/50 bg-background/80 focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-muted-foreground"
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
                        ? "bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/25"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("size-3 shrink-0", isActive ? "text-emerald-500" : "opacity-70 group-hover:opacity-100")} />
                    <span className="truncate">{s.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-border/30 text-[11px] text-muted-foreground space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Ước tính đọc:</span>
                <span className="font-bold text-foreground">12 phút</span>
              </div>
              <div className="flex justify-between">
                <span>Chủ đề:</span>
                <span className="font-bold text-emerald-500">Tâm lý Zen</span>
              </div>
            </div>
          </div>

          {/* Back to Top Button — animated, appears after scrolling 200px */}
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
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/50 bg-card/70 text-[10px] font-bold font-mono text-muted-foreground hover:text-foreground hover:border-emerald-500/40 hover:bg-muted/60 transition-all shadow-xs cursor-pointer"
              >
                <ArrowLeftIcon className="size-3 rotate-90 text-emerald-500" />
                <span>Lên đầu trang</span>
              </motion.button>
            )}
          </AnimatePresence>
        </aside>

        {/* Main Article Content — lg:col-span-10 */}
        <main className="lg:col-span-10 space-y-6 sm:space-y-8 text-foreground leading-relaxed">
          {/* Hero Quote Banner */}
          <motion.div
            id="tong-quan"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
          >
            <QuoteIcon className="absolute right-3 bottom-3 size-24 text-emerald-500/10 pointer-events-none" />
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-emerald-600 dark:text-emerald-400 uppercase">
              <SparklesIcon className="size-3.5 animate-pulse" />
              Châm ngôn Tĩnh tâm
            </div>
            <p className="mt-2.5 text-base sm:text-xl font-serif italic text-foreground font-medium leading-snug">
              “Giữa cơn giông bão của thị trường, người chiến thắng không phải là người dự đoán được hướng đi của gió, mà là người biết giữ vững ngọn đèn trong tâm.”
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-emerald-500/20 pt-3 text-xs text-muted-foreground">
              <span className="font-semibold text-emerald-500">Triết lý Zen & Market Psychology</span>
              <span className="font-mono">Tâm Bất Biến Giữa Dòng Đời Biến Động</span>
            </div>
          </motion.div>

          {/* Section: Đấu Trường Tâm Trí */}
          <section id="mo-dau" className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-emerald-500">
                <BrainIcon className="size-4" /> Mở đầu
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Thị Trường Tài Chính — Đấu Trường của Tâm Trí
              </h2>
            </div>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-muted-foreground">
              <p className="first-letter:text-4xl first-letter:font-extrabold first-letter:text-emerald-500 first-letter:mr-2.5 first-letter:float-left first-letter:leading-none">
                Trong thế giới giao dịch tài chính (Stock, Crypto, Forex, Commodities), hầu hết nhà đầu tư dành 80% thời gian để tìm kiếm "chén thánh" phân tích kỹ thuật hoặc mô hình dự báo vĩ mô. Tuy nhiên, thực tế khốc liệt đã chứng minh rằng: Phân tích kỹ thuật và kiến thức thị trường chỉ chiếm 20% thành công, 80% còn lại được quyết định bởi Quản trị Rủi ro và Tâm lý Giao dịch.
              </p>
              <p>
                Thị trường tài chính là một tấm gương phản chiếu trần trụi nhất bản ngã con người: <strong>Lòng tham</strong>, <strong>sự sợ hãi</strong>, <strong>hy vọng ảo tưởng</strong> và <strong>sự tiếc nuối</strong>. Khi biểu đồ nến nhảy vọt hoặc cắm đầu rơi tự do, nhịp tim và cảm xúc của trader bị kéo theo trong một chuỗi phản ứng sinh hóa mất kiểm soát.
              </p>
              <p>
                Đó là lý do tại sao <strong>Triết lý Zen (Thiền tông)</strong> — vốn tập trung vào Chánh niệm (Mindfulness), sự Hiện diện (Presence), Buông bỏ cái tôi (Egolessness) và Chấp nhận vô thường (Anicca) — trở thành kim chỉ nam tối thượng cho những trader muốn thoát khỏi vòng xoáy cảm xúc để đạt tới trạng thái <span className="text-foreground font-semibold">"Giữ tâm bất biến giữa dòng đời biến động"</span>.
              </p>
            </div>
          </section>

          {/* Section: Tỷ lệ 80/20 */}
          <section id="ty-le-80-20" className="space-y-3 pt-3.5 border-t border-border/40">
            <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-emerald-500">
              <ScaleIcon className="size-4" /> Tỷ lệ vàng thành công
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-foreground">
              Quy Luật 80/20: Tâm Lý & Quản Trị Rủi Ro vs Phân Tích
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <Card className="p-4 sm:p-5 border-emerald-500/30 bg-emerald-500/5 gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-emerald-500">Cốt Lõi Quyết Định</span>
                  <Badge className="bg-emerald-500 text-white font-mono font-extrabold">80%</Badge>
                </div>
                <div className="text-sm sm:text-base font-bold text-foreground">Tâm Lý Giao Dịch & Quản Trị Rủi Ro</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Khả năng giữ kỷ luật cắt lỗ, kiềm chế lòng tham khi thắng lớn, không FOMO khi lỡ sóng và kiểm soát khối lượng lệnh (Position Sizing).
                </p>
              </Card>

              <Card className="p-4 sm:p-5 border-border/50 bg-card/50 gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-muted-foreground">Công Cụ Hỗ Trợ</span>
                  <Badge variant="outline" className="font-mono font-bold">20%</Badge>
                </div>
                <div className="text-sm sm:text-base font-bold text-foreground">Phân Tích Kỹ Thuật & Vĩ Mô</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Đọc biểu đồ, chỉ báo kỹ thuật, SMC/Price Action, cấu trúc thị trường và tin tức kinh tế. Là điều kiện cần, nhưng không phải điều kiện đủ để sinh tồn.
                </p>
              </Card>
            </div>
          </section>

          {/* Section: 3 Bẫy Tâm Lý */}
          <div className="space-y-4 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-rose-500">
                <AlertTriangleIcon className="size-4" /> Phần 1
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Giải Mã Các Bẫy Tâm Lý Thị Trường Dưới Góc Nhìn Zen
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Khám phá 3 cạm bẫy cảm xúc phổ biến nhất khiến 90% trader cá nhân thua lỗ và cách hóa giải bằng trí tuệ tỉnh thức.
              </p>
            </div>

            {/* Trap 1: FOMO */}
            <section id="bay-fomo">
              <Card className="p-4 sm:p-5 border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-card gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                      <FlameIcon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                        1. FOMO (Fear Of Missing Out) — Sự Dính Mắc Vào Tương Lai Giả Định
                      </h3>
                      <p className="text-[11px] text-rose-500 font-mono mt-0.5">Căn bệnh phổ biến nhất: Panic Buying & Đu đỉnh</p>
                    </div>
                  </div>
                  <Badge variant="destructive" className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-xs">
                    Bẫy Đu Đỉnh
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-rose-500 uppercase tracking-wider text-[11px] block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Xảy ra khi bạn thấy một tài sản tăng giá phi mã mà bạn không có vị thế. Cảm giác đau đớn vì bị bỏ lại phía sau kích hoạt bản năng nhảy vào mua đuổi bất chấp tỷ lệ rủi ro.
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-[11px] block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      FOMO xuất phát từ <strong>sự dính mắc (Attachment)</strong> vào một tương lai chưa xảy ra — ảo tưởng rằng nếu không vào lệnh này, bạn sẽ mất đi cơ hội đổi đời. Zen dạy rằng: <em>Mọi cơ hội trên thị trường là vô tận, nhưng lòng tham của con người thì hữu hạn.</em>
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-[11px] block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Chấp nhận rằng việc bỏ lỡ một con sóng là điều hoàn toàn bình thường. Sự tiếc nuối là năng lượng tiêu cực hủy hoại lệnh tiếp theo. Hãy thở sâu và đợi nhịp hồi phục tiếp theo của hệ thống.
                    </p>
                  </div>
                </div>
              </Card>
            </section>

            {/* Trap 2: Herd Instinct */}
            <section id="bay-bay-dan">
              <Card className="p-4 sm:p-5 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-card to-card gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                      <RadioIcon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                        2. Bản Năng Bầy Đàn (Herd Instinct) — Sự Ảo Tưởng Về An Toàn
                      </h3>
                      <p className="text-[11px] text-amber-500 font-mono mt-0.5">Tiếng ồn đám đông & bẫy thanh khoản của Smart Money</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30 text-xs">
                    Bẫy Đám Đông
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-amber-500 uppercase tracking-wider text-[11px] block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Con người là loài sinh vật xã hội có thói quen bầy đàn. Khi thấy đám đông trên các diễn đàn, nhóm chat hô hào "Múc tất tay!", não bộ tự động coi đó là tín hiệu an toàn và tắt đi sự nghi ngờ phản biện.
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-[11px] block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Đám đông trong thị trường tài chính thường đại diện cho đám đông thua cuộc (90% trader cá nhân mất tiền). Zen đòi hỏi sự <strong>Độc lập và Tĩnh lặng (Solitude)</strong>. Để nhìn rõ chân tướng sự thật, bạn buộc phải bước ra ngoài tiếng ồn.
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-[11px] block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Đóng tất cả các nhóm tín hiệu và diễn đàn mạng xã hội khi đang phân tích biểu đồ. Lắng nghe tiếng nói tĩnh lặng, khách quan từ phương pháp và bộ quy tắc giao dịch của chính mình.
                    </p>
                  </div>
                </div>
              </Card>
            </section>

            {/* Trap 3: FUD & Panic Sell */}
            <section id="bay-fud">
              <Card className="p-4 sm:p-5 border-blue-500/30 bg-gradient-to-br from-blue-500/5 via-card to-card gap-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 shrink-0">
                      <ShieldAlertIcon className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                        3. FUD (Fear, Uncertainty, Doubt) & Hoảng Loạn Cắt Lỗ Đúng Đáy
                      </h3>
                      <p className="text-[11px] text-blue-500 font-mono mt-0.5">Phản ứng sinh học 'Chiến hay Biến' khi tài khoản suy giảm</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/30 text-xs">
                    Bán Tháo Hoảng Loạn
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-[11px] block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Khi thị trường sụt giảm mạnh bất ngờ, nỗi sợ mất mát kích hoạt hạch hạnh nhân (Amygdala), sinh ra phản ứng "Chiến hay Biến" (Fight or Flight). Trader bán tháo trong hoảng loạn ngay tại vùng đáy kiệt quệ.
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-card border border-border/50">
                    <span className="font-bold text-purple-500 uppercase tracking-wider text-[11px] block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Nỗi sợ sinh ra do bạn <strong>chống lại Thực tại (Resistance)</strong>. Bạn muốn thị trường phải đi theo mong muốn chủ quan của bạn, trong khi bản chất thị trường chỉ đi theo con đường khách quan của nó.
                    </p>
                  </div>

                  <div className="space-y-1.5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-[11px] block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      Thay vì chống cự hoặc hoảng hốt trước cú giảm, hãy quan sát nó như một hiện tượng thiên nhiên — giống như cơn mưa rào hay một trận bão tuyết. Nếu vi phạm Stop-loss, chấp nhận cắt lỗ nhẹ nhàng theo đúng kế hoạch.
                    </p>
                  </div>
                </div>
              </Card>
            </section>
          </div>

          {/* Section: 4 Zen Principles */}
          <section id="4-nguyen-ly-zen" className="space-y-4 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-emerald-500">
                <CompassIcon className="size-4" /> Phần 2
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                4 Nguyên Lý Zen Ứng Dụng Trong Trading
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Bộ khung tứ trụ giúp định hình tâm trí vững như bàn thạch trước mọi cơn sóng biến động của thị trường.
              </p>
            </div>

            {/* Interactive Zen Matrix Architecture */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {ZEN_PRINCIPLES.map((prin, idx) => {
                const Icon = prin.icon;
                return (
                  <motion.div
                    key={prin.pali}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: idx * 0.08 }}
                  >
                    <Card className="p-4 sm:p-5 h-full flex flex-col justify-between border-border/60 bg-card/60 hover:border-emerald-500/40 hover:bg-card/90 transition-all gap-3">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
                              <Icon className="size-3.5" />
                            </div>
                            <div>
                              <div className="text-[10px] font-mono font-bold text-emerald-500 uppercase tracking-widest leading-none">
                                {prin.pali}
                              </div>
                              <div className="text-sm font-bold text-foreground leading-snug">
                                {idx + 1}. {prin.vietnamese}
                              </div>
                            </div>
                          </div>
                          <span className="text-xl font-serif text-muted-foreground/30 font-bold">
                            {prin.kanji}
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          {prin.subtitle}
                        </div>

                        <div className="space-y-1 text-xs text-muted-foreground leading-relaxed pt-0.5">
                          <p>
                            <strong className="text-foreground">Thực tế:</strong> {prin.reality}
                          </p>
                          <p>
                            <strong className="text-foreground">Tâm thế Zen:</strong> {prin.zenMindset}
                          </p>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-muted/50 border border-border/40 text-xs text-muted-foreground">
                        <span className="text-emerald-500 font-bold block mb-0.5">💡 Ứng dụng thực chiến:</span>
                        {prin.actionKey}
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* Section: Practical Training Roadmap */}
          <div className="space-y-6 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-emerald-500">
                <TargetIcon className="size-4" /> Phần 3
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Phương Pháp Rèn Luyện Kỷ Luật Thép & Tâm Bất Biến
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Toàn bộ lý thuyết sẽ vô nghĩa nếu thiếu công cụ rèn luyện thực chiến. Dưới đây là lộ trình 4 bước được chuẩn hóa cho mỗi phiên giao dịch.
              </p>
            </div>

            {/* Step 1: RAIN Matrix */}
            <section id="ma-tran-rain" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-primary/10 text-primary border-primary/20">
                  Bước 1
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Ma Trận R.A.I.N — Xử Lý Cảm Xúc Cực Đoan Khi Giao Dịch
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Khi cảm thấy FOMO mãnh liệt hoặc hoảng loạn muốn bán tháo ngoài kế hoạch, hãy kích hoạt ngay lập tức quy trình 4 bước R.A.I.N:
              </p>

              {/* RAIN Step Selector */}
              <div className="grid grid-cols-4 gap-2">
                {RAIN_STEPS.map((step, idx) => (
                  <button
                    key={step.letter}
                    onClick={() => setActiveRainTab(idx)}
                    className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                      activeRainTab === idx
                        ? `${step.color} border-current shadow-xs`
                        : "bg-card/60 border-border/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="text-lg sm:text-xl font-extrabold block font-mono">{step.letter}</span>
                    <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider mt-0.5 block truncate">
                      {step.viName}
                    </span>
                  </button>
                ))}
              </div>

              {/* RAIN Step Content Card */}
              <Card className="p-4 sm:p-5 border-border/60 bg-card/80 gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-extrabold font-mono text-emerald-500">
                      {RAIN_STEPS[activeRainTab].letter}
                    </span>
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-foreground">
                        {RAIN_STEPS[activeRainTab].name} ({RAIN_STEPS[activeRainTab].viName})
                      </h4>
                      <p className="text-xs text-muted-foreground">{RAIN_STEPS[activeRainTab].tagline}</p>
                    </div>
                  </div>
                  <Badge className={RAIN_STEPS[activeRainTab].badgeColor}>
                    Giai đoạn {activeRainTab + 1}/4
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3.5 rounded-xl bg-muted/40 border border-border/40 space-y-1">
                    <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                      🧘 Hành Động Zen:
                    </span>
                    <p className="text-muted-foreground italic leading-relaxed">
                      {RAIN_STEPS[activeRainTab].zenAction}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-muted/40 border border-border/40 space-y-1">
                    <span className="text-xs font-bold text-primary flex items-center gap-1">
                      ⚡ Ứng Dụng Trong Trading:
                    </span>
                    <p className="text-muted-foreground leading-relaxed">
                      {RAIN_STEPS[activeRainTab].tradingAction}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/30 text-xs italic text-muted-foreground text-center font-serif">
                  "{RAIN_STEPS[activeRainTab].quote}"
                </div>
              </Card>
            </section>

            {/* Step 2: Ritualized Risk Management */}
            <section id="quan-tri-rui-ro" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-primary/10 text-primary border-primary/20">
                  Bước 2
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Nghi Thức Quản Lý Rủi Ro Tự Động (Ritualized Risk Management)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Để giữ tâm bất biến, cách tốt nhất là loại bỏ quyết định cảm xúc ra khỏi những thời điểm nhạy cảm và áp lực cao.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card className="p-4 border-border/60 bg-card/60 gap-1.5 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-emerald-500 font-bold text-xs sm:text-sm">
                    <ShieldCheckIcon className="size-4" />
                    1. Quy Tắc 1% Vàng
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Không bao giờ mạo hiểm quá <strong>1% - 2%</strong> tổng tài khoản cho một lệnh đơn lẻ. Khi mức mất mát tối đa nằm trong giới hạn kiểm soát, tâm trí bạn tự khắc bình thản.
                  </p>
                </Card>

                <Card className="p-4 border-border/60 bg-card/60 gap-1.5 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-emerald-500 font-bold text-xs sm:text-sm">
                    <TargetIcon className="size-4" />
                    2. Cài SL/TP Tức Thì
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Đặt Stop-loss và Take-profit <strong>NGAY KHI</strong> lệnh vừa khớp. Trao quyền thực thi cho hệ thống máy tính thay vì phó thác cho tâm lý do dự của bản thân.
                  </p>
                </Card>

                <Card className="p-4 border-border/60 bg-card/60 gap-1.5 hover:border-rose-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-rose-500 font-bold text-xs sm:text-sm">
                    <AlertTriangleIcon className="size-4" />
                    3. Không Dời SL Bất Lợi
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Tuyệt đối không bao giờ nới rộng hay xóa bỏ Stop-loss khi giá tiến gần. Hành động dời SL chính là biểu hiện trần trụi của Cái tôi cố chấp không chấp nhận sai.
                  </p>
                </Card>
              </div>
            </section>

            {/* Step 3: Pre-market Zen Meditation & Vows */}
            <section id="pre-market-zen" className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="font-mono text-xs bg-primary/10 text-primary border-primary/20">
                  Bước 3
                </Badge>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  Thiền Định & Tĩnh Tâm Trước Phiên Giao Dịch (Pre-market Zen)
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Trước khi mở bảng điện tử hoặc đồ thị giao dịch, hãy thiết lập trạng thái sóng não Alpha thông qua chu trình chuẩn:
              </p>

              {/* Workflow Sequence Diagram */}
              <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border/60 space-y-3.5">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs font-semibold">
                  <div className="w-full sm:w-auto p-2.5 rounded-xl bg-muted/60 text-center border border-border/40 flex-1">
                    🌅 1. Bắt đầu ngày mới
                  </div>
                  <ChevronRightIcon className="size-3.5 text-muted-foreground hidden sm:block shrink-0" />
                  <div className="w-full sm:w-auto p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-center flex-1 font-bold">
                    🧘 2. 5-10p Thiền thở
                  </div>
                  <ChevronRightIcon className="size-3.5 text-muted-foreground hidden sm:block shrink-0" />
                  <div className="w-full sm:w-auto p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-center flex-1 font-bold">
                    📜 3. Đọc 3 Lời Thệ
                  </div>
                  <ChevronRightIcon className="size-3.5 text-muted-foreground hidden sm:block shrink-0" />
                  <div className="w-full sm:w-auto p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-600 dark:text-purple-400 text-center flex-1 font-bold">
                    📊 4. Mở Đồ Thị
                  </div>
                </div>

                {/* Interactive Breathing Guide Widget */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-950/20 via-card to-card border border-emerald-500/20 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-500 uppercase tracking-wider">
                    <WindIcon className="size-4" />
                    Bộ Công Cụ Luyện Thở Chánh Niệm (Anapanasati)
                  </div>

                  <div className="relative size-32 sm:size-36 flex items-center justify-center my-1">
                    <motion.div
                      animate={{
                        scale: isBreathing ? (breathPhase === "Hít vào (4s)" || breathPhase === "Giữ tâm (4s)" ? 1.2 : 0.88) : 1,
                        opacity: isBreathing ? 0.7 : 0.3,
                      }}
                      transition={{ duration: 4, ease: "easeInOut" }}
                      className="absolute inset-0 rounded-full bg-emerald-500/20 blur-lg"
                    />
                    <motion.div
                      animate={{
                        scale: isBreathing ? (breathPhase === "Hít vào (4s)" || breathPhase === "Giữ tâm (4s)" ? 1.1 : 0.92) : 1,
                        borderColor: isBreathing ? "rgba(16, 185, 129, 0.6)" : "rgba(16, 185, 129, 0.2)",
                      }}
                      transition={{ duration: 4, ease: "easeInOut" }}
                      className="size-28 sm:size-32 rounded-full border-2 border-dashed border-emerald-500 flex flex-col items-center justify-center p-3 bg-card/80 backdrop-blur-sm z-10"
                    >
                      <span className="text-xs font-bold text-emerald-500 font-mono">
                        {isBreathing ? breathPhase : "Tĩnh Lặng"}
                      </span>
                      <span className="text-[10px] text-muted-foreground mt-0.5">
                        {isBreathing ? "Thả lỏng cơ thể..." : "Sẵn sàng phiên mới"}
                      </span>
                    </motion.div>
                  </div>

                  <Button
                    variant={isBreathing ? "outline" : "default"}
                    size="sm"
                    onClick={() => setIsBreathing(!isBreathing)}
                    className="rounded-full px-5 text-xs font-bold gap-2 h-8"
                  >
                    {isBreathing ? (
                      <>
                        <RotateCcwIcon className="size-3.5" /> Dừng Luyện Thở
                      </>
                    ) : (
                      <>
                        <WindIcon className="size-3.5" /> Bắt Đầu 1 Phút Luyện Thở
                      </>
                    )}
                  </Button>
                </div>

                {/* 3 Discipline Vows */}
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    3 Lời Thệ Kỷ Luật Trước Khi Mở Lệnh:
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {ZEN_VOWS.map((vow) => {
                      const isChecked = !!vowsChecked[vow.id];
                      return (
                        <div
                          key={vow.id}
                          onClick={() => toggleVow(vow.id)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 text-xs ${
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
                          <div className="space-y-0.5">
                            <strong className="text-foreground block">{vow.id}. {vow.title}</strong>
                            <span className="text-[11px] italic leading-relaxed opacity-90">"{vow.quote}"</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Step 4: Mindful Trading Journal */}
            <section id="nhat-ky-chanh-niem" className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs bg-primary/10 text-primary border-primary/20">
                    Bước 4
                  </Badge>
                  <h3 className="text-base sm:text-lg font-bold text-foreground">
                    Nhật Ký Giao Dịch Chánh Niệm (Mindful Trading Journal)
                  </h3>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyJournalMarkdown}
                  className="text-xs h-7 sm:h-8 gap-1.5 rounded-full px-3"
                >
                  {journalCopied ? (
                    <>
                      <CheckIcon className="size-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Đã chép mẫu MD</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      <span>Sao chép Mẫu Markdown</span>
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Nhật ký của một Zen Trader không chỉ ghi lại giá vào, giá ra hay con số lời lỗ cơ học. Nó ghi lại sâu sắc <strong>Trạng thái Tâm trí</strong> và <strong>Bài học tỉnh thức</strong> của mỗi lệnh:
              </p>

              {/* Responsive Journal Table */}
              <div className="overflow-x-auto rounded-2xl border border-border/50 bg-card shadow-xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border/60 bg-muted/50 text-muted-foreground font-bold font-mono">
                      <th className="p-2.5 whitespace-nowrap">Thời Gian</th>
                      <th className="p-2.5 whitespace-nowrap">Cặp / Thị Trường</th>
                      <th className="p-2.5 whitespace-nowrap">Vị Thế</th>
                      <th className="p-2.5 whitespace-nowrap">Cảm Xúc (1-10)</th>
                      <th className="p-2.5 whitespace-nowrap">Lý Do Vào Lệnh</th>
                      <th className="p-2.5 whitespace-nowrap">Kỷ Luật SL/TP</th>
                      <th className="p-2.5 min-w-[220px]">Bài Học Zen Rút Ra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 text-muted-foreground">
                    <tr className="hover:bg-muted/30 transition-colors">
                      <td className="p-2.5 font-mono text-foreground font-medium whitespace-nowrap">14/08/2026 09:30</td>
                      <td className="p-2.5 font-bold text-foreground">BTC/USDT</td>
                      <td className="p-2.5">
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/30 text-[10px]">
                          BUY
                        </Badge>
                      </td>
                      <td className="p-2.5">
                        <span className="text-amber-500 font-bold font-mono">8 / 10</span>
                        <span className="text-[10px] block text-muted-foreground">Hồi hộp, FOMO nhẹ</span>
                      </td>
                      <td className="p-2.5 text-xs">Thấy nến M5 đẩy mạnh vượt đỉnh</td>
                      <td className="p-2.5">
                        <span className="text-emerald-500 font-bold">✓ Đã cài SL</span>
                      </td>
                      <td className="p-2.5 text-xs leading-relaxed text-foreground">
                        Đã vội vã vào lệnh khi chưa có xác nhận ở khung H1. Lần sau cần kiên nhẫn đợi nến H1 đóng cửa hoàn toàn.
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30 transition-colors">
                      <td className="p-2.5 font-mono text-foreground font-medium whitespace-nowrap">14/08/2026 14:15</td>
                      <td className="p-2.5 font-bold text-foreground">EUR/USD</td>
                      <td className="p-2.5">
                        <Badge variant="outline" className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-[10px]">
                          SELL
                        </Badge>
                      </td>
                      <td className="p-2.5">
                        <span className="text-emerald-500 font-bold font-mono">2 / 10</span>
                        <span className="text-[10px] block text-muted-foreground">Bình thản, tỉnh táo</span>
                      </td>
                      <td className="p-2.5 text-xs">Setup Liquidity Sweep + FVG H4</td>
                      <td className="p-2.5">
                        <span className="text-emerald-500 font-bold">✓ Cài SL 1%</span>
                      </td>
                      <td className="p-2.5 text-xs leading-relaxed text-foreground">
                        Tuân thủ 100% checklist. Khi lệnh cán TP, giữ tâm tĩnh lặng, không phấn khích quá đà.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Section: Conclusion & Zen Affirmations */}
          <section id="loi-ket" className="space-y-4 pt-4 border-t border-border/40">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold font-mono uppercase tracking-wider text-emerald-500">
                <SparklesIcon className="size-4" /> Lời Kết
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Con Đường Của Một Zen Trader
              </h2>
            </div>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-muted-foreground">
              <p>
                Giao dịch tài chính không phải là cuộc chiến giữa bạn với thị trường, với các Quỹ đầu tư định chế hay các con Cá mập bí ẩn. <strong>Giao dịch tài chính là cuộc chiến duy nhất giữa bạn và chính bản thân bạn.</strong>
              </p>
              <p>
                Thị trường sẽ luôn biến động khôn lường, những con sóng rủi ro sẽ không bao giờ ngừng vỗ vào bờ. Nhưng một khi bạn đã tôi luyện được tâm thế Zen:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-0.5">
                <span className="text-xl">🌱</span>
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Chiến Thắng</div>
                <p className="text-[11px] text-muted-foreground">Không làm bạn ngạo mạn hay chủ quan</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-center space-y-0.5">
                <span className="text-xl">🌊</span>
                <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Thất Bại</div>
                <p className="text-[11px] text-muted-foreground">Không làm bạn suy sụp hay hoảng sợ</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-center space-y-0.5">
                <span className="text-xl">🧘</span>
                <div className="text-xs font-bold text-purple-600 dark:text-purple-400">Mỗi Lệnh Giao Dịch</div>
                <p className="text-[11px] text-muted-foreground">Trở thành một bài thực hành Chánh niệm</p>
              </div>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white space-y-2.5 shadow-lg">
              <div className="text-xs font-mono font-bold tracking-widest uppercase text-emerald-100 flex items-center gap-1.5">
                <SparklesIcon className="size-3.5" /> Tâm Bất Biến Giữa Dòng Đời Biến Động
              </div>
              <p className="text-sm sm:text-lg font-serif font-medium leading-relaxed">
                “Khi tâm bạn bất biến, thị trường tự khắc trở nên rõ ràng. Chúc bạn luôn giữ vững sự tĩnh lặng và kỷ luật thép trên con đường chinh phục thị trường tài chính!”
              </p>
              <div className="text-xs text-emerald-200 font-mono pt-2 border-t border-white/20">
                — Zen Trading Desk • 2026
              </div>
            </div>
          </section>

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
              className="group relative flex items-center gap-2 rounded-full border border-emerald-500/40 bg-card px-5 py-2 text-xs font-bold text-foreground shadow-sm hover:border-emerald-500 transition-all cursor-pointer"
            >
              <ArrowLeftIcon className="size-3.5 rotate-90 text-emerald-500 transition-transform group-hover:-translate-y-0.5" />
              <span>Trở về đầu trang</span>
            </motion.button>
          </div>
        </main>
      </div>

      {/* Floating Companion TOC Pill & Sheet via React Portal directly to document.body (Mirror's Edge style for Mobile & Tablet) */}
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
                    className="group relative flex items-center gap-2 rounded-full border border-emerald-500/40 bg-card/95 dark:bg-card/90 p-1.5 pr-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.5),0_0_1px_1px_rgba(16,185,129,0.25)] backdrop-blur-2xl transition-all overflow-hidden cursor-pointer"
                  >
                    {/* Subtle specular gloss reflection line */}
                    <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent pointer-events-none" />

                    {/* Active section icon */}
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30">
                      {(() => {
                        const ActiveIcon = currentSection.icon;
                        return <ActiveIcon className="size-3.5" />;
                      })()}
                    </span>

                    {/* Active section info */}
                    <div className="flex flex-col text-left min-w-0 max-w-[130px] sm:max-w-[190px]">
                      <span className="text-[9px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider leading-tight truncate">
                        Phần {currentSectionIndex}/{SECTIONS.length}
                      </span>
                      <span className="text-xs font-bold text-foreground truncate group-hover:text-emerald-500 transition-colors leading-tight">
                        {currentSection.label}
                      </span>
                    </div>

                    <div className="h-3.5 w-px bg-border/50 shrink-0" />

                    {/* TOC action label */}
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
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
                      <span className="flex size-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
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

                  {/* Compact Quick Search */}
                  <div className="relative">
                    <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Lọc phần..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="w-full pl-7 pr-3 py-1 text-[11px] rounded-full border border-border/50 bg-background/80 focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-muted-foreground"
                    />
                  </div>

                  {/* Compact Sections List */}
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
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-xs font-bold"
                              : "bg-muted/30 text-foreground/80 hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Icon className={cn("size-3.5 shrink-0", isActive ? "text-emerald-500" : "text-muted-foreground")} />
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
