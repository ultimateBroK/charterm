"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  BrainIcon,
  HeartIcon,
  ShieldCheckIcon,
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
  PauseIcon,
  ArrowDownIcon,
  CircleDotIcon,
  LeafIcon,
  SproutIcon,
  WavesIcon,
  ZapIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/panelui/card";
import { Canvas } from "@/components/panelui/canvas";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  { id: "tong-quan", label: "Tổng quan", icon: LeafIcon, cat: "Khởi đầu" },
  { id: "mo-dau", label: "Đấu trường tâm trí", icon: BrainIcon, cat: "Tâm lý học" },
  { id: "ty-le-80-20", label: "Tỷ lệ vàng 80/20 & Kỷ luật", icon: ScaleIcon, cat: "Tâm lý học" },
  { id: "bay-fomo", label: "Bẫy FOMO & Đu đỉnh", icon: FlameIcon, cat: "Cạm bẫy tâm lý" },
  { id: "bay-bay-dan", label: "Bản năng bầy đàn & Áp lực đám đông", icon: RadioIcon, cat: "Cạm bẫy tâm lý" },
  { id: "bay-fud", label: "Bẫy FUD & Nỗi sợ cắt đáy", icon: ShieldAlertIcon, cat: "Cạm bẫy tâm lý" },
  { id: "4-nguyen-ly-zen", label: "4 nguyên lý Zen trong trading", icon: CompassIcon, cat: "Phương pháp Zen" },
  { id: "ma-tran-rain", label: "Quy trình R.A.I.N xử lý cảm xúc", icon: TargetIcon, cat: "Phương pháp Zen" },
  { id: "quan-tri-rui-ro", label: "Quản trị rủi ro & bảo vệ vốn", icon: ShieldCheckIcon, cat: "Kỷ luật thực chiến" },
  { id: "pre-market-zen", label: "Thở trước phiên & 3 lời cam kết", icon: WindIcon, cat: "Kỷ luật thực chiến" },
  { id: "nhat-ky-chanh-niem", label: "Nhật ký giao dịch chánh niệm", icon: ScrollTextIcon, cat: "Tổng kết & Nhật ký" },
  { id: "loi-ket", label: "Đường đi của Zen Trader", icon: HeartIcon, cat: "Tổng kết & Nhật ký" },
];

const RAIN_STEPS = [
  {
    letter: "R",
    name: "Recognize",
    viName: "Nhận diện",
    tagline: "Gọi tên cảm xúc ngay khi nó khởi sinh",
    zenAction: "Tự nói với chính mình: \"Tâm trí mình đang bị FOMO hoặc Sợ hãi chi phối.\"",
    tradingAction: "Tạm dừng tay trước nút bấm đặt lệnh. Nhận ra nhịp tim tăng, cảm giác nôn nóng hay lo sợ đang lên thay vì lờ đi.",
    quote: "Không thể chế ngự kẻ thù nếu bạn không nhìn thấy nó.",
    color: "from-amber-500/20 to-amber-500/5 text-amber-500 border-amber-500/30",
    badgeColor: "bg-amber-500/10 text-amber-500 border-amber-500/30",
  },
  {
    letter: "A",
    name: "Allow",
    viName: "Chấp nhận",
    tagline: "Cho phép cảm xúc tồn tại mà không phán xét",
    zenAction: "Đừng cố nén hay tự trách bản thân. Cứ để cảm giác hồi hộp hay tiếc nuối xuất hiện rồi trôi qua.",
    tradingAction: "Lòng tham và sợ hãi là phản xạ bình thường khi tiền dao động. Chấp nhận chúng tồn tại, nhưng đừng bấm lệnh bốc đồng theo chúng.",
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
    tradingAction: "Soi lại kế hoạch. Lệnh này có đúng setup chuẩn không, hay bạn chỉ đang muốn gỡ ngay sau một cú dính SL?",
    quote: "Khi soi rọi ánh sáng trí tuệ, bóng tối của ảo tưởng sẽ tự tan biến.",
    color: "from-purple-500/20 to-purple-500/5 text-purple-500 border-purple-500/30",
    badgeColor: "bg-purple-500/10 text-purple-500 border-purple-500/30",
  },
  {
    letter: "N",
    name: "Non-identification",
    viName: "Tách rời",
    tagline: "Bạn là người quan sát, không phải là cảm xúc đó",
    zenAction: "Nhắc mình rằng bạn đang quan sát cảm xúc, chứ không phải chính cảm xúc đó. Rời khỏi màn hình 15 phút.",
    tradingAction: "Đứng dậy khỏi bàn, uống ngụm nước, thở chậm lại. Đợi đầu nguội hẳn rồi mới quay về kế hoạch đã lập.",
    quote: "Trời có thể mưa bão, nhưng bầu trời không bao giờ bị ướt.",
    color: "from-emerald-500/20 to-emerald-500/5 text-emerald-500 border-emerald-500/30",
    badgeColor: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
  },
];

/* 4 Zen Principles Data                                              */

const ZEN_PRINCIPLES = [
  {
    pali: "ANICCA",
    vietnamese: "Vô Thường",
    kanji: "無常",
    subtitle: "Chấp nhận Tính ngẫu nhiên của Thị trường",
    color: "emerald",
    icon: WindIcon,
    reality: "Thị trường là hệ thống phức tạp, liên tục biến đổi (Complex Adaptive System). Không mô hình kỹ thuật hay thuật toán nào đúng 100%.",
    zenMindset: "Mỗi lệnh chỉ là một phép thử xác suất (Probabilistic Game). Thắng và thua là hai mặt của cùng một cuộc chơi.",
    actionKey: "Khi coi thua lỗ là phần đương nhiên của xác suất, bạn bớt cay cú và tiếc nuối mỗi lần chạm Stop-loss.",
  },
  {
    pali: "MINDFULNESS",
    vietnamese: "Chánh Niệm",
    kanji: "正念",
    subtitle: "Hiện diện trong từng Nhịp thở của Lệnh",
    color: "blue",
    icon: ActivityIcon,
    reality: "Nhiều trader cứ kẹt ở lệnh cũ (\"Giá như mình cắt lỗ sớm hơn\") hoặc mơ xa (\"Nến này mà chạm TP mình sẽ đổi xe\").",
    zenMindset: "Chánh niệm kéo bạn về đúng khoảnh khắc hiện tại (Here and Now).",
    actionKey: "Nhìn thẳng vào lệnh đang mở: giá chạy ra sao, rủi ro ở đâu, còn đúng kế hoạch không. Bỏ qua mọi suy diễn ngoài biểu đồ.",
  },
  {
    pali: "EGOLESSNESS",
    vietnamese: "Buông Bỏ Cái Tôi",
    kanji: "無我",
    subtitle: "Thị trường luôn đúng, đừng tranh cãi",
    color: "purple",
    icon: ShieldCheckIcon,
    reality: "Cái tôi (Ego) khiến trader không chịu nhận sai, dẫn đến gồng lỗ, bình quân giá xuống (Martingale) hoặc đánh trả thù (Revenge Trading).",
    zenMindset: "Cắt lỗ không chứng minh bạn kém. Đó chỉ là chi phí kinh doanh (Cost of Doing Business).",
    actionKey: "Bỏ được cái tôi bảo thủ, bạn cắt lệnh thua đúng mức định trước mà không thấy tự ái.",
  },
  {
    pali: "MU (EMPTINESS)",
    vietnamese: "Tâm Vô",
    kanji: "無",
    subtitle: "Nhìn Thị trường như Nó vốn là",
    color: "amber",
    icon: EyeIcon,
    reality: "Trader dễ bóp méo biểu đồ theo nhu cầu cá nhân: \"Tôi đang cần tiền trả nợ tuần này nên cây nến này bắt buộc phải tăng mạnh\".",
    zenMindset: "Nhìn đồ thị không định kiến: xu hướng tăng là tăng, xu hướng giảm là giảm.",
    actionKey: "Đừng bắt thị trường chạy theo mong muốn của bạn. Đi theo dòng giá hiện tại như nước chảy quanh đá.",
  },
];

const ZEN_VOWS = [
  {
    id: 1,
    title: "Chấp nhận rủi ro trước khi vào lệnh",
    quote: "Tôi hoàn toàn chấp nhận số tiền có thể mất trước khi nhấn nút vào lệnh. Nếu chạm Stop-loss, đó là chi phí bảo hiểm cho hệ thống.",
  },
  {
    id: 2,
    title: "Tư duy xác suất khách quan",
    quote: "Thắng hay thua của một lệnh đơn lẻ không phản ánh năng lực của tôi. Nó chỉ là một kết quả ngẫu nhiên trong chuỗi hàng trăm lệnh.",
  },
  {
    id: 3,
    title: "Kỷ luật theo kế hoạch",
    quote: "Tôi bám sát kế hoạch giao dịch đã lập sẵn, không hành động theo xung cảm nhất thời hay tiếng ồn của đám đông.",
  },
];

const BOX_BREATHING_PHASES = [
  {
    key: "inhale",
    label: "Hít vào",
    guide: "Nạp đầy oxy, mở rộng lồng ngực",
    Icon: WindIcon,
    targetScale: 1.32,
    color: "text-success",
    badgeClass: "bg-success/15 text-success border-success/40",
    glowClass: "bg-success/10 border-success/50",
    ringClass: "text-success",
  },
  {
    key: "holdIn",
    label: "Giữ hơi",
    guide: "Nín thở, giữ tâm tĩnh lặng",
    Icon: PauseIcon,
    targetScale: 1.32,
    color: "text-warning",
    badgeClass: "bg-warning/15 text-warning border-warning/40",
    glowClass: "bg-warning/10 border-warning/50",
    ringClass: "text-warning",
  },
  {
    key: "exhale",
    label: "Thở ra",
    guide: "Thả lỏng toàn thân, xua tan áp lực",
    Icon: ArrowDownIcon,
    targetScale: 1.0,
    color: "text-info",
    badgeClass: "bg-info/15 text-info border-info/40",
    glowClass: "bg-info/10 border-info/50",
    ringClass: "text-info",
  },
  {
    key: "holdOut",
    label: "Tĩnh lặng",
    guide: "Khoảng không nghỉ ngơi, buông thư bình an",
    Icon: CircleDotIcon,
    targetScale: 1.0,
    color: "text-primary",
    badgeClass: "bg-primary/15 text-primary border-primary/40",
    glowClass: "bg-primary/10 border-primary/50",
    ringClass: "text-primary",
  },
] as const;

import {
  ArticleEpigraph,
  ArticleParagraph,
  ArticleQuote,
  ArticleSection,
  BlogArticleShell,
  type BlogSectionItem,
} from "@/components/blog/blog-article-shell";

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
      readTime="12 phút đọc"
    >
        <ArticleEpigraph
          id="tong-quan"
          kicker="Triết lý Zen & Tâm lý Giao dịch"
          icon={LeafIcon}
          themeColor="emerald"
          quote="Giữa cơn giông bão của thị trường, người chiến thắng không phải là người dự đoán được hướng đi của gió, mà là người biết giữ vững ngọn đèn trong tâm."
          author="Zen Trading Desk, Tâm Bất Biến Giữa Dòng Đời Biến Động"
        />

        <ArticleSection
          id="mo-dau"
          badge="Tâm lý học"
          title="Thị trường tài chính: đấu trường của tâm trí"
          subtitle="Phân tích kỹ thuật chiếm 20% kết quả; 80% còn lại nằm ở tâm lý và quản trị rủi ro."
          icon={BrainIcon}
        >
          <ArticleParagraph lead>
            Khi giao dịch Stock, Crypto, Forex hay Hàng hóa, phần lớn trader dành 80% thời gian săn một chỉ báo thần kỳ hoặc mô hình dự báo vĩ mô. Nhưng thực tế cho thấy phân tích kỹ thuật chỉ chiếm khoảng 20% kết quả. Phần 80% còn lại do quản trị rủi ro và tâm lý giao dịch quyết định.
          </ArticleParagraph>
          <ArticleParagraph>
            Biến động giá kéo theo đủ thứ cảm xúc quen thuộc: lòng tham, nỗi sợ, hy vọng hão và sự tiếc nuối. Lúc nến dựng cột hoặc rơi thẳng, tim bạn đập nhanh và tay rất dễ bấm lệnh trước khi kịp nghĩ lại.
          </ArticleParagraph>
          <ArticleParagraph>
            Triết lý Zen đặt trọng tâm vào chánh niệm (Mindfulness), hiện diện ở thời điểm hiện tại (Presence), buông cái tôi (Egolessness) và chấp nhận vô thường (Anicca). Bốn ý tưởng đó giúp trader thoát khỏi vòng xoáy cảm xúc để giữ đầu lạnh giữa lúc giá giật mạnh.
          </ArticleParagraph>
        </ArticleSection>

        {/* Section: Tỷ lệ 80/20 */}
        <ArticleSection
          id="ty-le-80-20"
          badge="Tỷ lệ vàng thành công"
          title="Quy luật 80/20: tâm lý & quản trị rủi ro so với phân tích"
          subtitle="Kỹ năng đọc biểu đồ giúp bạn tìm điểm vào, còn quản trị rủi ro và cảm xúc giúp tài khoản đi đường dài."
          icon={ScaleIcon}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <Card className="p-5 sm:p-6 border-emerald-500/30 bg-emerald-500/5 gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono font-bold uppercase text-emerald-500 dark:text-emerald-400">Phần Quyết Định</span>
                <Badge variant="success" className="font-mono font-extrabold text-xs px-2.5 py-0.5">80%</Badge>
              </div>
              <div className="text-base sm:text-lg font-bold text-foreground">Tâm lý giao dịch &amp; Quản trị rủi ro</div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Giữ kỷ luật cắt lỗ, kìm lòng tham sau chuỗi thắng, đứng ngoài khi lỡ sóng và tính đúng khối lượng lệnh (Position Sizing).
              </p>
            </Card>

            <Card className="p-5 sm:p-6 gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs sm:text-sm font-mono font-bold uppercase text-muted-foreground">Công cụ hỗ trợ</span>
                <Badge variant="outline" className="font-mono font-bold text-xs px-2.5 py-0.5 border-border-subtle">20%</Badge>
              </div>
              <div className="text-base sm:text-lg font-bold text-foreground">Phân tích kỹ thuật &amp; Vĩ mô</div>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Đọc biểu đồ, SMC/Price Action, cấu trúc thị trường và tin tức kinh tế. Bạn cần kỹ năng này để lọc kèo, nhưng riêng nó không giúp tài khoản sống lâu.
              </p>
            </Card>
          </div>
        </ArticleSection>

        <ArticleSection
          id="bay-fomo"
          badge="Cạm bẫy tâm lý"
          title="FOMO (Fear Of Missing Out): bám vào tương lai giả định"
          subtitle="Cái bẫy phổ biến khiến 90% trader cá nhân mua đuổi trên đỉnh, và cách dừng tay đúng lúc."
          icon={FlameIcon}
        >
              <Card className="p-5 sm:p-6 border-rose-500/30 bg-gradient-to-br from-rose-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                      <FlameIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        Hội chứng sợ bỏ lỡ cơ hội
                      </h3>
                      <p className="text-xs sm:text-sm text-rose-500 font-mono mt-0.5 font-medium">Mua đuổi &amp; đu đỉnh khi giá đã chạy xa</p>
                    </div>
                  </div>
                  <Badge variant="destructive" className="bg-rose-500/10 text-rose-500 border-rose-500/30 text-xs px-2.5 py-0.5">
                    Bẫy Đu Đỉnh
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-rose-500 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <ZapIcon className="size-3.5 shrink-0" />
                      <span>Vì sao bạn dính</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Bạn thấy một mã tăng dựng đứng mà mình chưa kịp vào. Cảm giác sợ bị bỏ lại khiến bạn nhảy vào mua đuổi dù điểm dừng lỗ đã quá xa.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <BrainIcon className="size-3.5 shrink-0" />
                      <span>Góc nhìn Zen</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      FOMO đến từ việc <strong>bám chặt vào một viễn cảnh chưa xảy ra</strong>. Bạn tự nghĩ nếu lỡ kèo này là mất cơ hội lớn. Trong khi đó, thị trường luôn còn sóng mới, chỉ có tiền vốn là có hạn.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <LeafIcon className="size-3.5 shrink-0" />
                      <span>Cách xử lý</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Cho phép mình bỏ qua một con sóng. Tiếc nuối chỉ làm bạn dễ bấm bừa ở lệnh sau. Thở chậm lại và chờ nhịp hồi đúng setup.
                    </p>
                  </div>
                </div>
              </Card>
        </ArticleSection>

        <ArticleSection
          id="bay-bay-dan"
          badge="Cạm bẫy tâm lý"
          title="Bản năng bầy đàn (Herd Instinct): cảm giác an toàn giả"
          subtitle="Tiếng ồn từ mạng xã hội, nhóm tín hiệu và cách đám đông biến thành thanh khoản cho Smart Money."
          icon={RadioIcon}
        >
              <Card className="p-5 sm:p-6 border-amber-500/30 bg-gradient-to-br from-amber-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                      <RadioIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        Áp lực đồng thuận của số đông
                      </h3>
                      <p className="text-xs sm:text-sm text-amber-600 dark:text-amber-400 font-mono mt-0.5 font-medium">Tiếng ồn đám đông &amp; bẫy thanh khoản của Smart Money</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs px-2.5 py-0.5">
                    Bẫy Đám Đông
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <ZapIcon className="size-3.5 shrink-0" />
                      <span>Vì sao bạn dính</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Khi nhóm chat và diễn đàn đồng loạt hô mua mạnh, bạn thấy yên tâm hơn khi đi theo số đông và ngừng tự kiểm tra biểu đồ.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-500 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <BrainIcon className="size-3.5 shrink-0" />
                      <span>Góc nhìn Zen</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Trên thị trường, số đông thường đứng ở phía thua lỗ (90% trader cá nhân mất tiền). Zen nhấn mạnh sự <strong>độc lập và tĩnh lặng</strong>: bạn phải rời khỏi tiếng ồn mới đọc rõ biểu đồ.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <LeafIcon className="size-3.5 shrink-0" />
                      <span>Cách xử lý</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Tắt hết nhóm tín hiệu và mạng xã hội khi đang phân tích. Chỉ tin vào bộ quy tắc giao dịch và cấu trúc giá trên màn hình của bạn.
                    </p>
                  </div>
                </div>
              </Card>
        </ArticleSection>

        {/* Trap 3: FUD & Panic Sell */}
        <ArticleSection
          id="bay-fud"
          badge="Cạm bẫy tâm lý"
          title="FUD (Fear, Uncertainty, Doubt) & bán tháo ngay đáy"
          subtitle="Phản xạ sinh học khi tài khoản sụt giảm nhanh và cách giữ đúng kế hoạch cắt lỗ."
          icon={ShieldAlertIcon}
        >
              <Card className="p-5 sm:p-6 border-blue-500/30 bg-gradient-to-br from-blue-500/5 via-card to-card gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/40 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 shrink-0">
                      <ShieldAlertIcon className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
                        Nỗi sợ hãi, bất định và nghi ngờ
                      </h3>
                      <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 font-mono mt-0.5 font-medium">Phản ứng sinh học khi tài khoản sụt giảm</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 text-xs px-2.5 py-0.5">
                    Bán Tháo Hoảng Loạn
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm sm:text-base">
                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <ZapIcon className="size-3.5 shrink-0" />
                      <span>Vì sao bạn dính</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Khi giá giảm bất ngờ, nỗi sợ mất tiền kích hoạt hạch hạnh nhân (Amygdala) và đẩy bạn vào phản xạ chiến hay chạy (Fight or Flight). Trader hoảng loạn đóng lệnh ngay vùng đáy.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-card border border-border/60 shadow-2xs">
                    <span className="font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <BrainIcon className="size-3.5 shrink-0" />
                      <span>Góc nhìn Zen</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Nỗi sợ lớn lên khi bạn <strong>chống lại thực tế đang diễn ra</strong>. Bạn muốn giá quay lên, nhưng thị trường cứ đi theo dòng tiền lớn.
                    </p>
                  </div>

                  <div className="space-y-2 p-4 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 shadow-2xs">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs flex items-center gap-1.5">
                      <LeafIcon className="size-3.5 shrink-0" />
                      <span>Cách xử lý</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      Nhìn cú giảm như một cơn mưa to: không cần cãi nhau với nó. Nếu giá chạm đúng mức Stop-loss đã đặt, đóng lệnh gọn gàng theo kế hoạch.
                    </p>
                  </div>
                </div>
              </Card>
        </ArticleSection>

          {/* Section: 4 Zen Principles */}
          <ArticleSection
            id="4-nguyen-ly-zen"
            badge="Phương pháp Zen"
            title="4 Nguyên Lý Zen Ứng Dụng Trong Trading"
            subtitle="Bộ khung tứ trụ giúp định hình tâm trí vững như bàn thạch trước mọi cơn sóng biến động của thị trường."
            icon={CompassIcon}
          >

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
                    <Card className="p-5 sm:p-6 h-full flex flex-col justify-between hover:border-emerald-500/40 transition-all gap-4">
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
                          <span className="text-2xl font-sans text-muted-foreground/30 font-bold">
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
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1.5 mb-1">
                          <LightbulbIcon className="size-3.5 shrink-0" />
                          <span>Ứng dụng thực chiến:</span>
                        </span>
                        {prin.actionKey}
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </ArticleSection>

          <ArticleSection
            id="ma-tran-rain"
            badge="Phương pháp Zen"
            title="Ma Trận R.A.I.N: Xử Lý Cảm Xúc Cực Đoan Khi Giao Dịch"
            subtitle="Khi cảm thấy FOMO mãnh liệt hoặc hoảng loạn muốn bán tháo ngoài kế hoạch, kích hoạt ngay quy trình 4 bước R.A.I.N."
            icon={TargetIcon}
          >

              {/* RAIN Step Selector */}
              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {RAIN_STEPS.map((step, idx) => (
                  <button
                    key={step.letter}
                    onClick={() => setActiveRainTab(idx)}
                    className={cn(
                      "p-2 sm:p-3 rounded-xl border text-center transition-all cursor-pointer",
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
              <Card className="p-5 sm:p-6 gap-4">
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
                      <BrainIcon className="size-3.5 shrink-0" />
                      <span>Hành Động Zen:</span>
                    </span>
                    <p className="text-muted-foreground italic leading-relaxed text-sm sm:text-base">
                      {RAIN_STEPS[activeRainTab].zenAction}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl sm:rounded-2xl bg-muted/40 border border-border/50 space-y-1.5">
                    <span className="text-xs sm:text-sm font-bold text-primary flex items-center gap-1.5 uppercase tracking-wider">
                      <ZapIcon className="size-3.5 shrink-0" />
                      <span>Ứng Dụng Trong Trading:</span>
                    </span>
                    <p className="text-muted-foreground leading-relaxed text-sm sm:text-base">
                      {RAIN_STEPS[activeRainTab].tradingAction}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/30 text-sm sm:text-base italic text-muted-foreground text-center font-sans">
                  "{RAIN_STEPS[activeRainTab].quote}"
                </div>
              </Card>
            </ArticleSection>

            {/* Step 2: Ritualized Risk Management */}
            <ArticleSection
              id="quan-tri-rui-ro"
              badge="Kỷ luật thực chiến"
              title="Nghi Thức Quản Lý Rủi Ro Tự Động (Ritualized Risk Management)"
              subtitle="Để giữ tâm bất biến, cách tốt nhất là loại bỏ quyết định cảm xúc ra khỏi những thời điểm nhạy cảm và áp lực cao."
              icon={ShieldCheckIcon}
            >

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5 gap-2 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm sm:text-base">
                    <ShieldCheckIcon className="size-5" />
                    1. Quy tắc 1%
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Đừng rủi ro quá <strong className="text-foreground">1% - 2%</strong> tài khoản cho một lệnh. Khi khoản lỗ tối đa nằm trong mức chịu được, bạn sẽ giữ được bình tĩnh.
                  </p>
                </Card>

                <Card className="p-5 gap-2 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-sm sm:text-base">
                    <TargetIcon className="size-5" />
                    2. Cài SL/TP ngay khi khớp
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Đặt Stop-loss và Take-profit <strong className="text-foreground">ngay khi</strong> lệnh vừa khớp. Để máy tự xử lý điểm thoát thay vì do dự nhìn nến giật.
                  </p>
                </Card>

                <Card className="p-5 gap-2 hover:border-emerald-500/40 transition-colors">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm sm:text-base">
                    <FlameIcon className="size-5" />
                    3. Ngắt mạch sau chuỗi thua
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Nếu thua liên tiếp <strong className="text-foreground">3 lệnh</strong> trong ngày, hãy tắt máy và rời khỏi bàn giao dịch để tránh đánh trả thù (Revenge Trading).
                  </p>
                </Card>
              </div>
            </ArticleSection>

            {/* Step 3: Pre-Market Zen Ritual & Interactive Breathing Tool */}
            <ArticleSection
              id="pre-market-zen"
              badge="Kỷ luật thực chiến"
              title="Nghi Thức Định Tâm Trước Phiên (Pre-Market Zen Ritual)"
              subtitle="Dành 5 phút trước khi mở biểu đồ nến để thanh lọc tâm trí với công cụ Hít Thở Box Breathing và xác nhận 3 Lời Thệ Kỷ Luật."
              icon={WindIcon}
            >

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Interactive Breathing Box Tool */}
                <Card className="lg:col-span-5 p-5 sm:p-6 border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 flex flex-col justify-between items-center text-center space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center justify-center gap-1.5">
                      <WindIcon className="size-4" /> Box Breathing (4-4-4-4)
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-foreground">Điều hòa nhịp thở trước phiên</h4>
                  </div>

                  {/* 4-Step Phase Pills (Box Breathing 4 cạnh) */}
                  <div className="grid grid-cols-4 gap-1.5 w-full">
                    {BOX_BREATHING_PHASES.map((p, idx) => {
                      const isCurrent = isBreathing && breathPhaseIndex === idx;
                      return (
                        <div
                          key={p.key}
                          className={cn(
                            "rounded-lg p-1.5 text-center transition-all duration-300 border text-micro sm:text-xs",
                            isCurrent
                              ? cn(p.badgeClass, "font-bold shadow-xs scale-102")
                              : "bg-muted/40 text-muted-foreground border-border/40 opacity-70"
                          )}
                        >
                          <div className="font-mono leading-none truncate">{idx + 1}. {p.label}</div>
                          <div className="text-micro opacity-80 mt-0.5 font-mono">
                            {isCurrent ? `${secondsLeft}s` : "4s"}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Animated Breathing Orb inside PanelUI Canvas */}
                  {(() => {
                    const currentPhase = BOX_BREATHING_PHASES[breathPhaseIndex];
                    const PhaseIcon = isBreathing ? currentPhase.Icon : CircleDotIcon;
                    return (
                      <Canvas className="w-full rounded-xl border border-border-subtle bg-card/40 my-1">
                        <Canvas.Pattern variant="dots" gap={14} size={0.75} strength="18%" fade="edges" />
                        <Canvas.Spotlight radius={110} />
                        <Canvas.Content className="p-5 flex flex-col items-center justify-center">
                          <div className="relative size-40 sm:size-44 flex items-center justify-center">
                            <motion.div
                              key={`orb-${breathPhaseIndex}-${isBreathing}`}
                              initial={
                                !isBreathing
                                  ? { scale: 1.0, opacity: 0.5 }
                                  : breathPhaseIndex === 0
                                  ? { scale: 1.0, opacity: 0.7 }
                                  : breathPhaseIndex === 1
                                  ? { scale: 1.24, opacity: 0.85 }
                                  : breathPhaseIndex === 2
                                  ? { scale: 1.24, opacity: 0.95 }
                                  : { scale: 1.0, opacity: 0.6 }
                              }
                              animate={
                                !isBreathing
                                  ? { scale: 1.0, opacity: 0.5 }
                                  : breathPhaseIndex === 0
                                  ? { scale: [1.0, 1.24], opacity: [0.7, 1.0] }
                                  : breathPhaseIndex === 1
                                  ? { scale: [1.24, 1.28, 1.24], opacity: [0.85, 1.0, 0.85] }
                                  : breathPhaseIndex === 2
                                  ? { scale: [1.24, 1.0], opacity: [1.0, 0.7] }
                                  : { scale: [1.0, 0.96, 1.0], opacity: [0.6, 0.8, 0.6] }
                              }
                              transition={
                                !isBreathing
                                  ? { duration: 0.5 }
                                  : breathPhaseIndex === 0 || breathPhaseIndex === 2
                                  ? { duration: 4, ease: "easeInOut" }
                                  : { duration: 2, repeat: Infinity, ease: "easeInOut" }
                              }
                              className={cn(
                                "absolute inset-0 rounded-full border transition-colors duration-500",
                                isBreathing
                                  ? currentPhase.glowClass
                                  : "bg-primary/10 border-primary/30"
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
                                  className={currentPhase.ringClass}
                                />
                              </svg>
                            )}

                            {/* Center Core Circle with Countdown & Lucide Icon */}
                            <div className="relative z-10 flex flex-col items-center justify-center p-3 text-center space-y-1">
                              <PhaseIcon
                                className={cn(
                                  "size-6 sm:size-7 transition-colors duration-300",
                                  isBreathing ? currentPhase.color : "text-primary"
                                )}
                              />
                              {isBreathing ? (
                                <>
                                  <div className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-foreground leading-none tabular-nums">
                                    {secondsLeft}<span className="text-xs sm:text-sm text-muted-foreground ml-0.5 font-normal">s</span>
                                  </div>
                                  <div className={cn("text-xs sm:text-sm font-bold font-mono tracking-wide", currentPhase.color)}>
                                    {currentPhase.label}
                                  </div>
                                </>
                              ) : (
                                <div className="text-xs sm:text-sm font-bold font-mono text-primary">
                                  Sẵn sàng
                                </div>
                              )}
                            </div>
                          </div>
                        </Canvas.Content>
                      </Canvas>
                    );
                  })()}

                  {/* Phase Guide & Cycles */}
                  <div className="min-h-[2.5rem] flex flex-col items-center justify-center text-center">
                    {isBreathing ? (
                      <>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {BOX_BREATHING_PHASES[breathPhaseIndex].guide}
                        </p>
                        <span className="text-micro font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 font-semibold">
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
                      !isBreathing && "bg-primary hover:bg-primary/90 text-primary-foreground"
                    )}
                  >
                    {isBreathing ? "Dừng bài thở" : "Bắt đầu thở 4-4-4-4"}
                  </Button>
                </Card>

                {/* Pre-Market Vows Checklist */}
                <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between space-y-4">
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
                              ? "bg-primary border-primary text-primary-foreground"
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
            </ArticleSection>

            {/* Step 4: Mindful Journaling System */}
            <ArticleSection
              id="nhat-ky-chanh-niem"
              badge="Tổng kết & Nhật ký"
              title="Nhật ký giao dịch chánh niệm (Mindful Trading Journal)"
              subtitle="Ghi cả giá vào ra lẫn trạng thái tâm trí của bạn mỗi khi bấm lệnh."
              icon={ScrollTextIcon}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ArticleParagraph className="flex-1 min-w-[260px]">
                  Ngoài điểm vào, điểm ra và lãi lỗ, nhật ký này ghi thêm <strong>cảm xúc lúc vào lệnh</strong> và <strong>bài học rút ra</strong> sau khi đóng lệnh:
                </ArticleParagraph>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyJournalMarkdown}
                  className="text-xs sm:text-sm h-8 gap-1.5 rounded-full px-3.5 shadow-2xs cursor-pointer shrink-0"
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
                        <span className="text-success font-semibold whitespace-nowrap inline-flex items-center gap-1">
                          <CheckIcon className="size-3.5 shrink-0" />
                          <span>Đã cài SL</span>
                        </span>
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
                        <span className="text-success font-semibold whitespace-nowrap inline-flex items-center gap-1">
                          <CheckIcon className="size-3.5 shrink-0" />
                          <span>Cài SL 1%</span>
                        </span>
                      </Table.Cell>
                      <Table.Cell className="leading-relaxed text-foreground">
                        Tuân thủ 100% checklist. Khi lệnh cán TP, giữ tâm tĩnh lặng, không phấn khích quá đà.
                      </Table.Cell>
                    </Table.Row>
                  </Table.Body>
                </Table>
              </Card>
            </ArticleSection>

          <ArticleSection
            id="loi-ket"
            badge="Lời Kết"
            title="Đường đi của một Zen Trader"
            subtitle="Đối thủ khó chịu nhất trong trading thường là phản ứng của chính bạn."
            icon={HeartIcon}
          >
            <div className="space-y-3">
              <ArticleParagraph>
                Đối thủ lớn nhất khi giao dịch thường không nằm trên bảng giá hay ở các quỹ đầu tư lớn. Chính phản ứng của bạn lúc giá rung lắc mới quyết định tài khoản đi lên hay đi xuống.
              </ArticleParagraph>
              <ArticleParagraph>
                Thị trường sẽ luôn có những cú quét bất ngờ. Khi giữ được sự bình tĩnh theo tinh thần Zen:
              </ArticleParagraph>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-1">
                <SproutIcon className="size-5 text-success mx-auto" />
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Chiến Thắng</div>
                <p className="text-[11px] text-muted-foreground">Không làm bạn ngạo mạn hay chủ quan</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-center space-y-1">
                <WavesIcon className="size-5 text-info mx-auto" />
                <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Thất Bại</div>
                <p className="text-[11px] text-muted-foreground">Không làm bạn suy sụp hay hoảng sợ</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-center space-y-1">
                <CircleDotIcon className="size-5 text-primary mx-auto" />
                <div className="text-xs font-bold text-purple-600 dark:text-purple-400">Mỗi Lệnh Giao Dịch</div>
                <p className="text-[11px] text-muted-foreground">Trở thành một bài thực hành Chánh niệm</p>
              </div>
            </div>

            <ArticleQuote
              quote="Khi tâm bạn bất biến, thị trường tự khắc trở nên rõ ràng. Chúc bạn luôn giữ vững sự tĩnh lặng và kỷ luật thép trên con đường phát triển kỹ năng giao dịch!"
              context="Tâm Bất Biến Giữa Dòng Đời Biến Động (Zen Trading Desk)"
            />
          </ArticleSection>

    </BlogArticleShell>
  );
}
