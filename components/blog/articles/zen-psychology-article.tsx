"use client";

import { useState, useEffect, useRef, useMemo } from "react";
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
import { Card } from "@/components/panelui/card";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import { Table } from "@/components/panelui/table";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "tong-quan", label: "Tổng quan & Hero", icon: SparklesIcon, cat: "Khởi đầu", badge: "⚡" },
  { id: "mo-dau", label: "Đấu trường tâm trí", icon: BrainIcon, cat: "Tâm lý học" },
  { id: "ty-le-80-20", label: "Tỷ lệ vàng 80/20 & Kỷ luật", icon: ScaleIcon, cat: "Tâm lý học" },
  { id: "bay-fomo", label: "Bẫy FOMO & Hội chứng Đu đỉnh", icon: FlameIcon, cat: "Cạm bẫy tâm lý" },
  { id: "bay-bay-dan", label: "Bản năng bầy đàn & Áp lực đám đông", icon: RadioIcon, cat: "Cạm bẫy tâm lý" },
  { id: "bay-fud", label: "Bẫy FUD & Nỗi sợ Cắt đáy", icon: ShieldAlertIcon, cat: "Cạm bẫy tâm lý" },
  { id: "4-nguyen-ly-zen", label: "4 Nguyên lý Thiền Zen trong Trading", icon: CompassIcon, cat: "Phương pháp Zen" },
  { id: "ma-tran-rain", label: "Ma trận R.A.I.N Quản trị cảm xúc", icon: TargetIcon, cat: "Phương pháp Zen" },
  { id: "quan-tri-rui-ro", label: "Quản trị rủi ro tự động & Bảo toàn vốn", icon: ShieldCheckIcon, cat: "Kỷ luật thực chiến" },
  { id: "pre-market-zen", label: "Nghi thức Thiền thở & 3 Lời thệ", icon: WindIcon, cat: "Kỷ luật thực chiến" },
  { id: "nhat-ky-chanh-niem", label: "Nhật ký giao dịch Chánh niệm", icon: ScrollTextIcon, cat: "Tổng kết & Nhật ký" },
  { id: "loi-ket", label: "Con đường trở thành Zen Trader", icon: HeartIcon, cat: "Tổng kết & Nhật ký" },
];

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

const BOX_BREATHING_PHASES = [
  {
    key: "inhale",
    label: "Hít vào",
    guide: "Nạp đầy oxy • Mở rộng lồng ngực",
    icon: "🌬️",
    targetScale: 1.32,
    color: "text-emerald-600 dark:text-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40",
    glowClass: "from-emerald-500/25 via-teal-500/20 to-cyan-500/20 border-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.35)]",
  },
  {
    key: "holdIn",
    label: "Giữ hơi",
    guide: "Nín thở • Giữ tâm tĩnh lặng",
    icon: "⏸️",
    targetScale: 1.32,
    color: "text-amber-600 dark:text-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40",
    glowClass: "from-amber-500/25 via-orange-500/20 to-emerald-500/20 border-amber-400/60 shadow-[0_0_40px_rgba(245,158,11,0.35)]",
  },
  {
    key: "exhale",
    label: "Thở ra",
    guide: "Thả lỏng toàn thân • Xua tan áp lực",
    icon: "💨",
    targetScale: 1.0,
    color: "text-cyan-600 dark:text-cyan-400",
    badgeClass: "bg-cyan-500/15 text-cyan-800 dark:text-cyan-300 border-cyan-500/40",
    glowClass: "from-cyan-500/25 via-teal-500/20 to-blue-500/20 border-cyan-400/60 shadow-[0_0_40px_rgba(6,182,212,0.35)]",
  },
  {
    key: "holdOut",
    label: "Tĩnh lặng",
    guide: "Khoảng không nghỉ ngơi • Buông thư bình an",
    icon: "🧘",
    targetScale: 1.0,
    color: "text-purple-600 dark:text-purple-400",
    badgeClass: "bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/40",
    glowClass: "from-purple-500/25 via-indigo-500/20 to-emerald-500/20 border-purple-400/60 shadow-[0_0_40px_rgba(168,85,247,0.35)]",
  },
] as const;

import { BlogArticleShell, type BlogSectionItem } from "@/components/blog/blog-article-shell";

export function ZenPsychologyArticle() {
  const [activeRainTab, setActiveRainTab] = useState(0);
  const [vowsChecked, setVowsChecked] = useState<Record<number, boolean>>({});
  const [isBreathing, setIsBreathing] = useState(false);
  const [breathTick, setBreathTick] = useState(0);
  const [journalCopied, setJournalCopied] = useState(false);

  // Single-tick clock for exact 16-second Box Breathing cycle (4s Inhale + 4s Hold + 4s Exhale + 4s Rest)
  useEffect(() => {
    if (!isBreathing) {
      setBreathTick(0);
      return;
    }

    const interval = setInterval(() => {
      setBreathTick((t) => t + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isBreathing]);

  // Derived state guaranteeing 100% synchronization
  const breathPhaseIndex = isBreathing ? Math.floor((breathTick % 16) / 4) : 0;
  const secondsLeft = isBreathing ? 4 - (breathTick % 4) : 4;
  const breathCycles = isBreathing ? Math.floor(breathTick / 16) : 0;
  const currentPhase = BOX_BREATHING_PHASES[breathPhaseIndex];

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

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Tâm lý Zen"
      readTime="12 phút"
    >
      <div className="space-y-6 sm:space-y-8 text-foreground leading-relaxed">
        {/* Hero Quote Banner */}
        <motion.div
          id="tong-quan"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-emerald-200 dark:border-emerald-500/30 bg-gradient-to-br from-emerald-50/90 via-card to-emerald-50/50 dark:from-emerald-950/30 dark:via-card/70 dark:to-card/90 p-5 sm:p-7 shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_6px_20px_0_rgba(0,0,0,0.03)] dark:shadow-none"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-28 text-emerald-500/10 pointer-events-none" />
          <div className="flex items-center gap-2 text-xs sm:text-sm font-mono font-bold tracking-widest text-emerald-600 dark:text-emerald-400 uppercase">
            <SparklesIcon className="size-4 animate-pulse" />
            Châm ngôn Tĩnh tâm
          </div>
          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Giữa cơn giông bão của thị trường, người chiến thắng không phải là người dự đoán được hướng đi của gió, mà là người biết giữ vững ngọn đèn trong tâm.”
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-emerald-200 dark:border-emerald-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-emerald-600 dark:text-emerald-500">Triết lý Zen & Market Psychology</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Tâm Bất Biến Giữa Dòng Đời Biến Động</span>
          </div>
        </motion.div>

        {/* Section: Đấu Trường Tâm Trí */}
        <section id="mo-dau" className="scroll-mt-24 space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <BrainIcon className="size-3.5" /> Mở đầu
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
              Thị Trường Tài Chính — Đấu Trường của Tâm Trí
            </h2>
          </div>

          <div className="space-y-3.5 text-sm sm:text-base leading-relaxed sm:leading-7 text-foreground/90 font-normal">
            <p className="first-letter:text-3xl sm:first-letter:text-4xl first-letter:font-extrabold first-letter:text-emerald-500 first-letter:mr-2.5 first-letter:float-left first-letter:leading-none">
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
        <section id="ty-le-80-20" className="space-y-4 pt-4 border-t border-border/40 scroll-mt-24">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <ScaleIcon className="size-4" /> Tỷ lệ vàng thành công
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-foreground">
              Quy Luật 80/20: Tâm Lý & Quản Trị Rủi Ro vs Phân Tích
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <Card className="border border-border bg-card p-5 sm:p-6 border-emerald-500/30 bg-emerald-500/5 gap-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono font-bold uppercase text-emerald-400">Cốt Lõi Quyết Định</span>
                <Badge className="bg-emerald-600 text-white font-mono font-extrabold text-xs px-2.5 py-0.5">80%</Badge>
              </div>
              <div className="text-base sm:text-lg font-bold text-foreground">Tâm Lý Giao Dịch & Quản Trị Rủi Ro</div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Khả năng giữ kỷ luật cắt lỗ, kiềm chế lòng tham khi thắng lớn, không FOMO khi lỡ sóng và kiểm soát khối lượng lệnh (Position Sizing).
              </p>
            </Card>

            <Card className="border border-border bg-card p-5 sm:p-6 border-border/60 dark:border-border-subtle bg-card/60 gap-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono font-bold uppercase text-muted-foreground">Công Cụ Hỗ Trợ</span>
                <Badge variant="outline" className="font-mono font-bold text-xs px-2.5 py-0.5 border-border-subtle">20%</Badge>
              </div>
              <div className="text-base sm:text-lg font-bold text-foreground">Phân Tích Kỹ Thuật & Vĩ Mô</div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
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
              <Card className="p-5 sm:p-6 border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                      <FlameIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        1. FOMO (Fear Of Missing Out) — Sự Dính Mắc Vào Tương Lai Giả Định
                      </h3>
                      <p className="text-xs sm:text-sm text-rose-500 font-mono mt-0.5 font-medium">Căn bệnh phổ biến nhất: Panic Buying & Đu đỉnh</p>
                    </div>
                  </div>
                  <Badge variant="destructive" className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-xs px-2.5 py-0.5">
                    Bẫy Đu Đỉnh
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-rose-500 uppercase tracking-wider text-xs block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Xảy ra khi bạn thấy một tài sản tăng giá phi mã mà bạn không có vị thế. Cảm giác đau đớn vì bị bỏ lại phía sau kích hoạt bản năng nhảy vào mua đuổi bất chấp tỷ lệ rủi ro.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-xs block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      FOMO xuất phát từ <strong>sự dính mắc (Attachment)</strong> vào một tương lai chưa xảy ra — ảo tưởng rằng nếu không vào lệnh này, bạn sẽ mất đi cơ hội đổi đời. Zen dạy rằng: <em>Mọi cơ hội trên thị trường là vô tận, nhưng lòng tham của con người thì hữu hạn.</em>
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Chấp nhận rằng việc bỏ lỡ một con sóng là điều hoàn toàn bình thường. Sự tiếc nuối là năng lượng tiêu cực hủy hoại lệnh tiếp theo. Hãy thở sâu và đợi nhịp hồi phục tiếp theo của hệ thống.
                    </p>
                  </div>
                </div>
              </Card>
            </section>

            {/* Trap 2: Herd Instinct */}
            <section id="bay-bay-dan">
              <Card className="p-5 sm:p-6 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                      <RadioIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        2. Bản Năng Bầy Đàn (Herd Instinct) — Sự Ảo Tưởng Về An Toàn
                      </h3>
                      <p className="text-xs sm:text-sm text-amber-600 dark:text-amber-400 font-mono mt-0.5 font-medium">Tiếng ồn đám đông & bẫy thanh khoản của Smart Money</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs px-2.5 py-0.5">
                    Bẫy Đám Đông
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider text-xs block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Con người là loài sinh vật xã hội có thói quen bầy đàn. Khi thấy đám đông trên các diễn đàn, nhóm chat hô hào "Múc tất tay!", não bộ tự động coi đó là tín hiệu an toàn và tắt đi sự nghi ngờ phản biện.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-xs block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Đám đông trong thị trường tài chính thường đại diện cho đám đông thua cuộc (90% trader cá nhân mất tiền). Zen đòi hỏi sự <strong>Độc lập và Tĩnh lặng (Solitude)</strong>. Để nhìn rõ chân tướng sự thật, bạn buộc phải bước ra ngoài tiếng ồn.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Đóng tất cả các nhóm tín hiệu và diễn đàn mạng xã hội khi đang phân tích biểu đồ. Lắng nghe tiếng nói tĩnh lặng, khách quan từ phương pháp và bộ quy tắc giao dịch của chính mình.
                    </p>
                  </div>
                </div>
              </Card>
            </section>

            {/* Trap 3: FUD & Panic Sell */}
            <section id="bay-fud">
              <Card className="p-5 sm:p-6 border-blue-500/30 bg-gradient-to-br from-blue-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 shrink-0">
                      <ShieldAlertIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        3. FUD (Fear, Uncertainty, Doubt) & Hoảng Loạn Cắt Lỗ Đúng Đáy
                      </h3>
                      <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 font-mono mt-0.5 font-medium">Phản ứng sinh học 'Chiến hay Biến' khi tài khoản suy giảm</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 text-xs px-2.5 py-0.5">
                    Bán Tháo Hoảng Loạn
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider text-xs block">
                      ⚡ Bản chất tâm lý
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Khi thị trường sụt giảm mạnh bất ngờ, nỗi sợ mất mát kích hoạt hạch hạnh nhân (Amygdala), sinh ra phản ứng "Chiến hay Biến" (Fight or Flight). Trader bán tháo trong hoảng loạn ngay tại vùng đáy kiệt quệ.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider text-xs block">
                      🧘 Góc nhìn Zen
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Nỗi sợ sinh ra do bạn <strong>chống lại Thực tại (Resistance)</strong>. Bạn muốn thị trường phải đi theo mong muốn chủ quan của bạn, trong khi bản chất thị trường chỉ đi theo con đường khách quan của nó.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs block">
                      🌿 Phương pháp Chữa lành
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Thay vì chống cự hoặc hoảng hốt trước cú giảm, hãy quan sát nó như một hiện tượng thiên nhiên — giống như cơn mưa rào hay một trận bão tuyết. Nếu vi phạm Stop-loss, chấp nhận cắt lỗ nhẹ nhàng theo đúng kế hoạch.
                    </p>
                  </div>
                </div>
              </Card>
            </section>
          </div>

          {/* Section: 4 Zen Principles */}
          <section id="4-nguyen-ly-zen" className="space-y-4 pt-4 border-t border-border/40 scroll-mt-24">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <CompassIcon className="size-4" /> Phần 2
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                4 Nguyên Lý Zen Ứng Dụng Trong Trading
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Bộ khung tứ trụ giúp định hình tâm trí vững như bàn thạch trước mọi cơn sóng biến động của thị trường.
              </p>
            </div>

            {/* Interactive Zen Matrix Architecture */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    <Card className="p-5 sm:p-6 h-full flex flex-col justify-between border-border/80 dark:border-border/60 bg-card hover:border-emerald-500/40 transition-all gap-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_6px_20px_0_rgba(0,0,0,0.03)] dark:shadow-none">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                              <Icon className="size-4" />
                            </div>
                            <div>
                              <div className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest leading-none">
                                {prin.pali}
                              </div>
                              <div className="text-base sm:text-lg font-bold text-foreground leading-snug mt-1">
                                {idx + 1}. {prin.vietnamese}
                              </div>
                            </div>
                          </div>
                          <span className="text-2xl font-serif text-muted-foreground/30 font-bold">
                            {prin.kanji}
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                          {prin.subtitle}
                        </div>

                        <div className="space-y-2 text-sm sm:text-base text-muted-foreground leading-relaxed pt-1">
                          <p>
                            <strong className="text-foreground">Thực tế:</strong> {prin.reality}
                          </p>
                          <p>
                            <strong className="text-foreground">Tâm thế Zen:</strong> {prin.zenMindset}
                          </p>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold block mb-1">💡 Ứng dụng thực chiến:</span>
                        {prin.actionKey}
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* Section: Practical Training Roadmap */}
          <div className="space-y-6 pt-4 border-t border-border/40 scroll-mt-24">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <TargetIcon className="size-4" /> Phần 3
              </div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-foreground">
                Phương Pháp Rèn Luyện Kỷ Luật Thép & Tâm Bất Biến
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Toàn bộ lý thuyết sẽ vô nghĩa nếu thiếu công cụ rèn luyện thực chiến. Dưới đây là lộ trình 4 bước được chuẩn hóa cho mỗi phiên giao dịch.
              </p>
            </div>

            {/* Step 1: RAIN Matrix */}
            <section id="ma-tran-rain" className="space-y-3.5 scroll-mt-24">
              <div className="flex items-center gap-2.5">
                <Badge variant="outline" className="font-mono text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 px-2.5 py-0.5 font-bold">
                  Bước 1
                </Badge>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  Ma Trận R.A.I.N — Xử Lý Cảm Xúc Cực Đoan Khi Giao Dịch
                </h3>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Khi cảm thấy FOMO mãnh liệt hoặc hoảng loạn muốn bán tháo ngoài kế hoạch, hãy kích hoạt ngay lập tức quy trình 4 bước R.A.I.N:
              </p>

              {/* RAIN Step Selector */}
              <div className="grid grid-cols-4 gap-2.5">
                {RAIN_STEPS.map((step, idx) => (
                  <button
                    key={step.letter}
                    onClick={() => setActiveRainTab(idx)}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all cursor-pointer",
                      activeRainTab === idx
                        ? `${step.color} border-current shadow-xs font-bold`
                        : "bg-card border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )}
                  >
                    <span className="text-lg sm:text-2xl font-extrabold block font-mono">{step.letter}</span>
                    <span className="text-xs sm:text-sm font-bold uppercase tracking-wider mt-0.5 block truncate">
                      {step.viName}
                    </span>
                  </button>
                ))}
              </div>

              {/* RAIN Step Content Card */}
              <Card className="p-5 sm:p-6 border-border/80 dark:border-border/60 bg-card gap-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_6px_20px_0_rgba(0,0,0,0.03)] dark:shadow-none">
                <div className="flex items-center justify-between flex-wrap gap-2.5 border-b border-border/40 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                      {RAIN_STEPS[activeRainTab].letter}
                    </span>
                    <div>
                      <h4 className="text-base sm:text-lg font-bold text-foreground">
                        {RAIN_STEPS[activeRainTab].name} ({RAIN_STEPS[activeRainTab].viName})
                      </h4>
                      <p className="text-xs sm:text-sm text-muted-foreground">{RAIN_STEPS[activeRainTab].tagline}</p>
                    </div>
                  </div>
                  <Badge className={RAIN_STEPS[activeRainTab].badgeColor}>
                    Giai đoạn {activeRainTab + 1}/4
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm sm:text-base pt-1">
                  <div className="p-4 rounded-xl sm:rounded-2xl bg-muted/40 border border-border/50 space-y-1.5">
                    <span className="text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                      🧘 Hành Động Zen:
                    </span>
                    <p className="text-muted-foreground italic leading-relaxed text-sm sm:text-base">
                      {RAIN_STEPS[activeRainTab].zenAction}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl sm:rounded-2xl bg-muted/40 border border-border/50 space-y-1.5">
                    <span className="text-xs sm:text-sm font-bold text-primary flex items-center gap-1.5 uppercase tracking-wider">
                      ⚡ Ứng Dụng Trong Trading:
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      {RAIN_STEPS[activeRainTab].tradingAction}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/30 text-sm sm:text-base italic text-muted-foreground text-center font-serif">
                  "{RAIN_STEPS[activeRainTab].quote}"
                </div>
              </Card>
            </section>

            {/* Step 2: Ritualized Risk Management */}
            <section id="quan-tri-rui-ro" className="space-y-3.5 scroll-mt-24">
              <div className="flex items-center gap-2.5">
                <Badge variant="outline" className="font-mono text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 px-2.5 py-0.5 font-bold">
                  Bước 2
                </Badge>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  Nghi Thức Quản Lý Rủi Ro Tự Động (Ritualized Risk Management)
                </h3>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Để giữ tâm bất biến, cách tốt nhất là loại bỏ quyết định cảm xúc ra khỏi những thời điểm nhạy cảm và áp lực cao.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5 border-border/80 dark:border-border/60 bg-card gap-2 hover:border-emerald-500/40 transition-colors shadow-2xs">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm sm:text-base">
                    <ShieldCheckIcon className="size-5" />
                    1. Quy Tắc 1% Vàng
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Không bao giờ mạo hiểm quá <strong className="text-foreground">1% - 2%</strong> tổng tài khoản cho một lệnh đơn lẻ. Khi mức mất mát tối đa nằm trong giới hạn kiểm soát, tâm trí bạn tự khắc bình thản.
                  </p>
                </Card>

                <Card className="p-5 border-border/80 dark:border-border/60 bg-card gap-2 hover:border-emerald-500/40 transition-colors shadow-2xs">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm sm:text-base">
                    <TargetIcon className="size-5" />
                    2. Cài SL/TP Tức Thì
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Đặt Stop-loss và Take-profit <strong className="text-foreground">NGAY KHI</strong> lệnh vừa khớp. Trao quyền thực thi cho hệ thống máy tính thay vì phó thác cho tâm lý do dự của bản thân.
                  </p>
                </Card>

                <Card className="p-5 border-border/80 dark:border-border/60 bg-card gap-2 hover:border-emerald-500/40 transition-colors shadow-2xs">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm sm:text-base">
                    <FlameIcon className="size-5" />
                    3. Ngắt Cầu Dao (Circuit Breaker)
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Nếu thua liên tiếp <strong className="text-foreground">3 lệnh</strong> trong ngày, lập tức tắt máy tính và rời khỏi bàn giao dịch. Đó là quy tắc thép bảo vệ vốn trước bão cảm xúc Revenge Trading.
                  </p>
                </Card>
              </div>
            </section>

            {/* Step 3: Pre-Market Zen Ritual & Interactive Breathing Tool */}
            <section id="pre-market-zen" className="space-y-4 scroll-mt-24">
              <div className="flex items-center gap-2.5">
                <Badge variant="outline" className="font-mono text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 px-2.5 py-0.5 font-bold">
                  Bước 3
                </Badge>
                <h3 className="text-lg sm:text-xl font-bold text-foreground">
                  Nghi Thức Định Tâm Trước Phiên (Pre-Market Zen Ritual)
                </h3>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Dành 5 phút trước khi mở biểu đồ nến để thanh lọc tâm trí với công cụ Hít Thở Box Breathing và xác nhận 3 Lời Thệ Kỷ Luật:
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Interactive Breathing Box Tool */}
                <Card className="border border-border bg-card lg:col-span-5 p-5 sm:p-6 border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 flex flex-col justify-between items-center text-center space-y-4 shadow-2xs">
                  <div className="space-y-1">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center justify-center gap-1.5">
                      <WindIcon className="size-4" /> Box Breathing (4-4-4-4)
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-foreground">Thanh Lọc Hơi Thở & Hạ Nhịp Tim</h4>
                  </div>

                  {/* 4-Step Phase Pills (Box Breathing 4 cạnh) */}
                  <div className="grid grid-cols-4 gap-1.5 w-full">
                    {BOX_BREATHING_PHASES.map((p, idx) => {
                      const isCurrent = isBreathing && breathPhaseIndex === idx;
                      return (
                        <div
                          key={p.key}
                          className={cn(
                            "rounded-lg p-1.5 text-center transition-all duration-300 border text-[10px] sm:text-xs",
                            isCurrent
                              ? cn(p.badgeClass, "font-bold shadow-xs scale-102")
                              : "bg-muted/40 text-muted-foreground border-border/40 opacity-70"
                          )}
                        >
                          <div className="font-mono leading-none truncate">{idx + 1}. {p.label}</div>
                          <div className="text-[9px] opacity-80 mt-0.5 font-mono">
                            {isCurrent ? `${secondsLeft}s` : "4s"}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Animated Breathing Orb */}
                  {(() => {
                    const currentPhase = BOX_BREATHING_PHASES[breathPhaseIndex];
                    return (
                      <div className="relative size-44 sm:size-48 flex items-center justify-center my-2">
                        {/* Outer Animated Aura Orb with Phase-specific Keyframe Motion */}
                        <motion.div
                          key={`orb-${breathPhaseIndex}-${isBreathing}`}
                          initial={
                            !isBreathing
                              ? { scale: 1.0, opacity: 0.5 }
                              : breathPhaseIndex === 0
                              ? { scale: 1.0, opacity: 0.7 }
                              : breathPhaseIndex === 1
                              ? { scale: 1.32, opacity: 0.85 }
                              : breathPhaseIndex === 2
                              ? { scale: 1.32, opacity: 0.95 }
                              : { scale: 1.0, opacity: 0.6 }
                          }
                          animate={
                            !isBreathing
                              ? { scale: 1.0, opacity: 0.5 }
                              : breathPhaseIndex === 0
                              ? { scale: [1.0, 1.32], opacity: [0.7, 1.0] } // Hít vào: mở rộng dần trong 4s
                              : breathPhaseIndex === 1
                              ? { scale: [1.32, 1.36, 1.32], opacity: [0.85, 1.0, 0.85] } // Giữ hơi: giữ căng lồng ngực & vi rung năng lượng
                              : breathPhaseIndex === 2
                              ? { scale: [1.32, 1.0], opacity: [1.0, 0.7] } // Thở ra: co lại dần trong 4s
                              : { scale: [1.0, 0.96, 1.0], opacity: [0.6, 0.8, 0.6] } // Tĩnh lặng: buông thư sâu trong khoảng lặng
                          }
                          transition={
                            !isBreathing
                              ? { duration: 0.5 }
                              : breathPhaseIndex === 0 || breathPhaseIndex === 2
                              ? { duration: 4, ease: "easeInOut" }
                              : { duration: 2, repeat: Infinity, ease: "easeInOut" }
                          }
                          className={cn(
                            "absolute inset-0 rounded-full border-2 bg-gradient-to-br transition-colors duration-500",
                            isBreathing
                              ? currentPhase.glowClass
                              : "bg-emerald-500/10 border-emerald-500/30"
                          )}
                        />

                        {/* SVG Progress Ring */}
                        {isBreathing && (
                          <svg className="absolute inset-0 size-full -rotate-90 pointer-events-none p-1" viewBox="0 0 100 100">
                            <circle
                              cx="50"
                              cy="50"
                              r="44"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              className="text-muted/30"
                            />
                            <motion.circle
                              key={`ring-${breathPhaseIndex}`}
                              cx="50"
                              cy="50"
                              r="44"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeDasharray="276.46"
                              initial={{ strokeDashoffset: 276.46 }}
                              animate={{ strokeDashoffset: 0 }}
                              transition={{ duration: 4, ease: "linear" }}
                              className={cn(
                                breathPhaseIndex === 0 && "text-emerald-500",
                                breathPhaseIndex === 1 && "text-amber-500",
                                breathPhaseIndex === 2 && "text-cyan-500",
                                breathPhaseIndex === 3 && "text-purple-500"
                              )}
                            />
                          </svg>
                        )}

                        {/* Center Core Circle with Countdown & Icon */}
                        <div className="relative z-10 flex flex-col items-center justify-center p-3 text-center space-y-0.5">
                          <span className="text-3xl sm:text-4xl select-none transition-transform duration-300 transform">
                            {isBreathing ? currentPhase.icon : "🧘"}
                          </span>
                          {isBreathing ? (
                            <>
                              <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-foreground leading-none">
                                {secondsLeft}<span className="text-xs sm:text-sm text-muted-foreground ml-0.5 font-normal">s</span>
                              </div>
                              <div className={cn("text-xs sm:text-sm font-bold font-mono tracking-wide", currentPhase.color)}>
                                {currentPhase.label}
                              </div>
                            </>
                          ) : (
                            <div className="text-xs sm:text-sm font-bold font-mono text-emerald-700 dark:text-emerald-300">
                              Sẵn sàng
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Phase Guide & Cycles */}
                  <div className="min-h-[2.5rem] flex flex-col items-center justify-center text-center">
                    {isBreathing ? (
                      <>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {BOX_BREATHING_PHASES[breathPhaseIndex].guide}
                        </p>
                        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 font-semibold">
                          Chu kỳ đã xong: {breathCycles}
                        </span>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Nhịp thở 4-4-4-4 giúp cân bằng hệ thần kinh phó giao cảm trước phiên giao dịch
                      </p>
                    )}
                  </div>

                  <Button
                    onClick={() => setIsBreathing((v) => !v)}
                    variant={isBreathing ? "destructive" : "default"}
                    className={cn(
                      "rounded-full px-6 font-bold shadow-md cursor-pointer text-xs sm:text-sm transition-all",
                      !isBreathing && "bg-emerald-600 hover:bg-emerald-700 text-white"
                    )}
                  >
                    {isBreathing ? "Dừng bài thở" : "Bắt đầu thở 4-4-4-4"}
                  </Button>
                </Card>

                {/* Pre-Market Vows Checklist */}
                <Card className="lg:col-span-7 p-5 sm:p-6 border-border/80 dark:border-border/60 bg-card flex flex-col justify-between space-y-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.02),0_6px_20px_0_rgba(0,0,0,0.03)] dark:shadow-none">
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
                      3 Lời Thệ Zen Trước Khi Giao Dịch
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground">Tích chọn để tự cam kết với bản thân trước khi vào lệnh:</p>
                  </div>

                  <div className="space-y-3">
                    {ZEN_VOWS.map((vow) => (
                      <button
                        key={vow.id}
                        type="button"
                        onClick={() => toggleVow(vow.id)}
                        className={cn(
                          "w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer",
                          vowsChecked[vow.id]
                            ? "border-emerald-300 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/10"
                            : "border-border/70 bg-muted/30 hover:bg-muted/60"
                        )}
                      >
                        <div
                          className={cn(
                            "size-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors",
                            vowsChecked[vow.id]
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "border-muted-foreground/50 bg-card"
                          )}
                        >
                          {vowsChecked[vow.id] && <CheckIcon className="size-3.5" />}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <span
                            className={cn(
                              "text-sm font-bold block",
                              vowsChecked[vow.id] ? "text-emerald-800 dark:text-emerald-300" : "text-foreground"
                            )}
                          >
                            {vow.id}. {vow.title}
                          </span>
                          <p className="text-xs sm:text-sm text-muted-foreground italic leading-relaxed">
                            "{vow.quote}"
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="text-xs sm:text-sm font-mono text-muted-foreground text-right">
                    Đã cam kết: <strong className="text-emerald-600 dark:text-emerald-400">{Object.values(vowsChecked).filter(Boolean).length}/3</strong> lời thệ
                  </div>
                </Card>
              </div>
            </section>

            {/* Step 4: Mindful Journaling System */}
            <section id="nhat-ky-chanh-niem" className="space-y-4 scroll-mt-24">
              <div className="flex items-center justify-between flex-wrap gap-2.5">
                <div className="flex items-center gap-2.5">
                  <Badge variant="outline" className="font-mono text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 px-2.5 py-0.5 font-bold">
                    Bước 4
                  </Badge>
                  <h3 className="text-lg sm:text-xl font-bold text-foreground">
                    Nhật Ký Giao Dịch Chánh Niệm (Mindful Trading Journal)
                  </h3>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyJournalMarkdown}
                  className="text-xs sm:text-sm h-8 gap-1.5 rounded-full px-3.5 shadow-2xs cursor-pointer"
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

              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Nhật ký của một Zen Trader không chỉ ghi lại giá vào, giá ra hay con số lời lỗ cơ học. Nó ghi lại sâu sắc <strong>Trạng thái Tâm trí</strong> và <strong>Bài học tỉnh thức</strong> của mỗi lệnh:
              </p>

              {/* Responsive Journal Table */}
              <Card className="overflow-hidden">
                <Table framed striped density="compact">
                  <Table.Header>
                    <Table.Row>
                      <Table.Head className="font-mono whitespace-nowrap">Thời Gian</Table.Head>
                      <Table.Head className="font-mono whitespace-nowrap">Cặp / Thị Trường</Table.Head>
                      <Table.Head className="font-mono whitespace-nowrap">Vị Thế</Table.Head>
                      <Table.Head className="font-mono whitespace-nowrap">Cảm Xúc (1-10)</Table.Head>
                      <Table.Head className="font-mono whitespace-nowrap">Lý Do Vào Lệnh</Table.Head>
                      <Table.Head className="font-mono whitespace-nowrap">Kỷ Luật SL/TP</Table.Head>
                      <Table.Head className="font-mono min-w-[240px]">Bài Học Zen Rút Ra</Table.Head>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body className="text-xs sm:text-sm text-muted-foreground">
                    <Table.Row>
                      <Table.Cell className="font-mono text-foreground font-medium whitespace-nowrap">
                        14/08/2026 09:30
                      </Table.Cell>
                      <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                        BTC/USDT
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant="success" size="sm" className="font-mono">
                          BUY
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-warning font-semibold font-mono">8 / 10</span>
                        <span className="text-xs block text-muted-foreground">Hồi hộp, FOMO nhẹ</span>
                      </Table.Cell>
                      <Table.Cell>Thấy nến M5 đẩy mạnh vượt đỉnh</Table.Cell>
                      <Table.Cell>
                        <span className="text-success font-semibold whitespace-nowrap">✓ Đã cài SL</span>
                      </Table.Cell>
                      <Table.Cell className="leading-relaxed text-foreground">
                        Đã vội vã vào lệnh khi chưa có xác nhận ở khung H1. Lần sau cần kiên nhẫn đợi nến H1 đóng cửa hoàn toàn.
                      </Table.Cell>
                    </Table.Row>
                    <Table.Row>
                      <Table.Cell className="font-mono text-foreground font-medium whitespace-nowrap">
                        14/08/2026 14:15
                      </Table.Cell>
                      <Table.Cell className="font-semibold text-foreground whitespace-nowrap">
                        EUR/USD
                      </Table.Cell>
                      <Table.Cell>
                        <Badge variant="destructive" size="sm" className="font-mono">
                          SELL
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-success font-semibold font-mono">2 / 10</span>
                        <span className="text-xs block text-muted-foreground">Bình thản, tỉnh táo</span>
                      </Table.Cell>
                      <Table.Cell>Setup Liquidity Sweep + FVG H4</Table.Cell>
                      <Table.Cell>
                        <span className="text-success font-semibold whitespace-nowrap">✓ Cài SL 1%</span>
                      </Table.Cell>
                      <Table.Cell className="leading-relaxed text-foreground">
                        Tuân thủ 100% checklist. Khi lệnh cán TP, giữ tâm tĩnh lặng, không phấn khích quá đà.
                      </Table.Cell>
                    </Table.Row>
                  </Table.Body>
                </Table>
              </Card>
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
              <div className="text-xs text-emerald-200 font-mono pt-2 border-t border-border-strong">
                — Zen Trading Desk • 2026
              </div>
            </div>
          </section>

      </div>
    </BlogArticleShell>
  );
}
