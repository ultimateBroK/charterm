"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  TerminalIcon,
  AlertTriangleIcon,
  LayersIcon,
  ShieldAlertIcon,
  CpuIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  BookOpenIcon,
  FileCodeIcon,
  UsersIcon,
  BrainIcon,
  ExternalLinkIcon,
  ActivityIcon,
  ShieldCheckIcon,
  ListOrderedIcon,
  HelpCircleIcon,
  CompassIcon,
  FlameIcon,
  RotateCcwIcon,
  ArrowRightIcon,
  SlidersIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  SplitIcon,
  EyeIcon,
  LightbulbIcon,
  MonitorIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/panelui/card";
import { Button } from "@/components/panelui/button";
import { Badge } from "@/components/panelui/badge";
import {
  BlogArticleShell,
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
  type BlogSectionItem,
} from "../blog-article-shell";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "terminal-thu-tu", label: "Chiếc Terminal Thứ Tư & Tuần Trăng Mật", icon: TerminalIcon, cat: "Hiện tượng", badge: "01" },
  { id: "hoa-don-ngam", label: "Hóa Đơn Ngầm: 'Tests Pass' ≠ 'Làm Đúng Ý'", icon: AlertTriangleIcon, cat: "Sự cố" },
  { id: "nut-that-dich-chuyen", label: "Nút Thắt Dịch Chuyển & Nợ Kiểm Chứng", icon: LayersIcon, cat: "Cấu trúc" },
  { id: "cam-bay-tam-ly", label: "Tại Sao Chiếc Terminal Thứ Tư Khó Cưỡng?", icon: BrainIcon, cat: "Tâm lý học" },
  { id: "lam-gi-trong-khi-ai-code", label: "Bạn Nên Làm Gì Trong Lúc AI Đang Code?", icon: CpuIcon, cat: "Chiến lược" },
  { id: "bay-nguyen-tac-vang", label: "7 Nguyên Tắc Vàng Làm Việc Cùng AI", icon: ShieldCheckIcon, cat: "Kỷ luật" },
  { id: "goc-khuat-junior-tuong-lai", label: "Góc Khuất Junior & Tương Lai Nghề Lập Trình", icon: CompassIcon, cat: "Triết học" },
];

/* ------------------------------------------------------------------ */
/* Interactive 4-Terminal Simulator Data                              */
/* ------------------------------------------------------------------ */

type TerminalTab = "term-1" | "term-2" | "term-3" | "term-4-trap" | "term-4-fix";

const TERMINAL_DATA = {
  "term-1": {
    title: "Terminal 1: Agent Tối ưu API & Refactor",
    cmd: "claude-code --task 'Refactor auth middleware to use session cache'",
    status: "Đang chạy (85%)",
    statusColor: "text-amber-400 border-amber-500/30 bg-amber-500/10",
    lines: [
      "[agent] Scanning middleware/auth.ts and cache/redis.ts...",
      "[agent] Identified 4 redundant DB roundtrips in token validation",
      "[agent] Generating cached token validator with 5m TTL...",
      "[agent] Running localized linter on touched chunks...",
      "[WAIT] Đang đợi agent hoàn tất việc tạo PR...",
    ],
    reflection: "Nhiệm vụ rõ ràng, phạm vi hẹp. Bạn vẫn còn nắm được bức tranh tổng thể.",
  },
  "term-2": {
    title: "Terminal 2: Agent Sinh Bộ Test Tích Hợp",
    cmd: "cursor-agent --generate-tests 'Write e2e integration tests for billing webhook'",
    status: "Đang chạy (60%)",
    statusColor: "text-blue-400 border-blue-500/30 bg-blue-500/10",
    lines: [
      "[agent] Mocking Stripe webhook event: payment_intent.succeeded",
      "[agent] Synthesizing 12 edge-case assertions (duplicate webhooks, invalid sig)...",
      "[agent] Writing tests/billing/webhook.test.ts (284 lines)...",
      "[WAIT] 12/12 test cases passed trên môi trường mock.",
    ],
    reflection: "Bộ test trông rất đẹp và xanh rì, nhưng liệu nó có assert được trường hợp race-condition tiền tệ thực tế?",
  },
  "term-3": {
    title: "Terminal 3: Migration Cơ Sở Dữ Liệu",
    cmd: "aider --migrate 'PostgreSQL schema migration for multi-tenant accounts'",
    status: "Đang chạy (40%)",
    statusColor: "text-purple-400 border-purple-500/30 bg-purple-500/10",
    lines: [
      "[agent] Generating 0014_add_tenant_id_to_all_tables.sql...",
      "[agent] Altering 32 tables with foreign key constraints...",
      "[agent] Warning: Table 'audit_logs' contains 4.2M rows. Migration might lock table!",
      "[WAIT] Đang phân tích lock time trên database staging...",
    ],
    reflection: "Sự chú ý của bạn bắt đầu phân mảnh. Bạn vừa liếc nhìn Terminal 1, vừa hồi hộp nhìn Terminal 3.",
  },
  "term-4-trap": {
    title: "Terminal 4 (Cạm bẫy Phản xạ): Mở Thêm Agent Thứ Tư!",
    cmd: "open-agent --ticket 'JIRA-4812: Update microservice IAM permissions'",
    status: "CẢNH BÁO: BÃO COGNITIVE LOAD",
    statusColor: "text-rose-400 border-rose-500/30 bg-rose-500/10",
    lines: [
      "[WARN] Bạn không còn gõ phím. Mắt bạn đảo điên giữa 4 cửa sổ như con bạc chia tiền ở 4 bàn roulette.",
      "[WARN] Agent hoàn tất PR quyền IAM: Viết diff cực sạch, tên biến trau chuốt, tests pass.",
      "[WARN] Bạn cuộn chuột trong 10 giây, gật đầu và bấm APPROVE & MERGE vì đã có 5 PR khác đang xếp hàng.",
      "[ALERT] HẬU QUẢ: Agent đã âm thầm đặt wildcard permission (*) cho toàn bộ S3 bucket và Secrets Manager.",
    ],
    reflection: "Đây chính là 'Terminal thứ tư': Ảo tưởng năng suất dẫn đến thảm họa bảo mật suýt bị sa thải.",
  },
  "term-4-fix": {
    title: "Terminal 4 (Lối đi Đúng): Đóng Cửa Sổ, Đọc Doc & Viết Spec",
    cmd: "cat docs/IAM_SECURITY_SPEC.md && npx human-brain --focus",
    status: "ĐỈNH CAO NĂNG SUẤT THỰC THỤ",
    statusColor: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
    lines: [
      "[DOCS] Đóng 2 tab dư thừa. Mở tài liệu AWS IAM Policy Reference để đọc kỹ về Resource-level constraints.",
      "[SPEC] Dành 15 phút viết tài liệu Spec 1 trang: Liệt kê rõ ràng 3 actions được phép, cấm tuyệt đối (*).",
      "[PEER] Gặp đồng nghiệp: 'Ông có 10 phút lướt qua cái mô hình phân quyền này cùng tôi trước khi prompt không?'",
      "[PASS] Prompt chuẩn xác 100%. Code sinh ra không ảo giác. Đỡ tốn 1 tuần debug và không bị thủng bảo mật.",
    ],
    reflection: "Năng lực dư thừa từ AI phải dùng vào việc mà máy móc không thể làm: Thấu hiểu, đặc tả và kiểm chứng.",
  },
};

/* ------------------------------------------------------------------ */
/* 7 Operating Rules Data                                             */
/* ------------------------------------------------------------------ */

const SEVEN_RULES = [
  {
    num: 1,
    title: "Spec first, always (Đặc tả trước, luôn luôn là như vậy)",
    desc: "Nếu bạn không thể diễn giải bằng ngôn ngữ tự nhiên rõ ràng điều bạn muốn, bạn chưa sẵn sàng để nhờ AI viết code. Sự mơ hồ của bạn sẽ được AI lấp đầy bằng những suy đoán ngẫu nhiên—và nó sẽ không hề xin phép bạn.",
    quote: "AI handed us spare capacity, and our first instinct was to fill it with more AI, instead of asking what the spare capacity was actually for.",
    badge: "Nguyên tắc cốt lõi",
    color: "indigo",
  },
  {
    num: 2,
    title: "Never merge a diff you cannot explain (Tuyệt đối không merge diff bạn không tự giải thích được)",
    desc: "Không phải là 'không tự tay gõ', mà là 'không thể giải thích'. Hãy thử đọc to từng đoạn diff trước một căn phòng trống. Nếu bạn vấp ngập ngừng hoặc không rõ tại sao hàm này lại nằm ở đây, diff đó KHÔNG ĐƯỢC PHÉP MERGE.",
    quote: "Say it out loud to an empty room if you have to. If you stumble, it does not merge.",
    badge: "Tiêu chuẩn tối thượng",
    color: "red",
  },
  {
    num: 3,
    title: "Bảo mật, phân quyền, dữ liệu và tiền bạc phải có mắt người duyệt",
    desc: "Không tự động duyệt (no auto-accept), không có ngoại lệ, bất kể bộ test của bạn có xanh lè đến đâu. Test chỉ chứng minh code chạy được theo kịch bản mock, chứ không chứng minh code an toàn trong môi trường sản xuất.",
    quote: "'All tests pass' is not the same as 'this does what I meant.'",
    badge: "Hàng rào an toàn",
    color: "amber",
  },
  {
    num: 4,
    title: "Small batches (Chia thành các đợt tác vụ nhỏ)",
    desc: "Một agent, một tác vụ tường minh, một PR vừa vặn trong tầm kiểm soát của trí não. Sòng bạc ba màn hình (three-pane casino) là một cái bẫy nhận thức chết người khiến bạn rơi vào tình trạng ngộ độc ngữ cảnh.",
    quote: "The three-pane casino is a trap. One agent, one clear task, one PR you can hold in your head.",
    badge: "Kiểm soát dòng chảy",
    color: "blue",
  },
  {
    num: 5,
    title: "Tính thời gian kiểm chứng vào bản dự toán (Verification in estimates)",
    desc: "Nếu bạn báo giá một tính năng mất 1 ngày chỉ vì AI sinh mã mất 1 giờ, bạn chưa hề ước lượng công việc. Bạn mới chỉ ước lượng phần việc dễ nhất. Phần việc đắt đỏ nhất giờ đây là thẩm định tính đúng đắn.",
    quote: "If you quote a day because generation takes an hour, you have not estimated the job. You estimated the easy part.",
    badge: "Định giá công việc",
    color: "purple",
  },
  {
    num: 6,
    title: "Hỏi AI 'Tại sao', thay vì chỉ hỏi 'Làm thế nào'",
    desc: "Nghiên cứu cho thấy các lập trình viên dùng AI để điều tra cơ chế vận hành bên dưới sẽ ghi nhớ và làm chủ thư viện. Ngược lại, nhóm chỉ đơn thuần accept code sẽ mất trắng kỹ năng. Sự thụ động bào mòn bản lĩnh kỹ sư.",
    quote: "Active use builds skill, passive delegation erodes it, and the difference stays invisible until the day you need the skill.",
    badge: "Học tập chủ động",
    color: "emerald",
  },
  {
    num: 7,
    title: "Mỗi tuần một ngày hoàn toàn không dùng AI (One day without agents)",
    desc: "Không phải là hành xác. Đó là bảo trì bản năng nghề nghiệp. Khả năng phán đoán giúp bạn đánh giá code của AI chính là khối cơ bắp sẽ bị teo tóp nếu bạn ngừng rèn luyện nó bằng đôi bàn tay của chính mình.",
    quote: "The judgment that lets you evaluate AI output is the same muscle that rusts when you stop using it.",
    badge: "Dưỡng cơ tư duy",
    color: "indigo",
  },
];

/* ------------------------------------------------------------------ */
/* Main Article Component                                             */
/* ------------------------------------------------------------------ */

export function AiMadeMe5xFasterArticle() {
  const [selectedTerm, setSelectedTerm] = useState<TerminalTab>("term-4-trap");
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);
  const [activeRuleTab, setActiveRuleTab] = useState<number>(1);

  const handleCopyQuote = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(text);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="indigo"
      topicLabel="Kỹ nghệ Phần mềm & AI"
      readTime="14 phút đọc"
      autoNumber={true}
    >
      {/* ============================================================ */}
      {/* SECTION 1: The Fourth Terminal & AI Honeymoon                */}
      {/* ============================================================ */}
      <ArticleSection
        id="terminal-thu-tu"
        title="Chiếc Terminal Thứ Tư & Tuần Trăng Mật Đầy Cám Dỗ"
        subtitle="Khoảnh khắc định mệnh trước màn hình máy tính: Khi năng lực dư thừa từ AI bị biến tướng thành cơn nghiện mở thêm cửa sổ lệnh."
        icon={TerminalIcon}
        themeColor="indigo"
      >
        <ArticleParagraph>
          Đang có một khoảnh khắc diễn ra ở các văn phòng công nghệ và phòng ngủ của các kỹ sư trên khắp thế giới lúc này, và nó trông giống hệt như thế này:
        </ArticleParagraph>

        <ArticleCallout variant="neutral" className="border-indigo-500/30 dark:bg-indigo-950/10">
          <div className="flex items-start gap-3">
            <MonitorIcon className="size-5 text-primary shrink-0 mt-0.5" />
            <div className="space-y-2">
              <div className="font-semibold text-foreground text-[16px]">Ba phiên làm việc của AI agent đang chạy song song:</div>
              <p className="text-sm sm:text-base leading-relaxed text-foreground/80">
                Một cửa sổ đang tái cấu trúc lại logic hệ thống (refactoring). Một cửa sổ đang cặm cụi sinh bộ unit test. Cửa sổ thứ ba đang đi được một nửa chặng đường migration cơ sở dữ liệu mà cả quý vừa qua không ai muốn động tay vào. Người ngồi trước bàn phím không hề gõ chữ. Họ chỉ đang quan sát. Mắt họ đảo qua lại giữa các ô cửa sổ như một con bạc đặt cược vào ba bàn roulette cùng lúc và không biết mình nên hồi hộp vì bàn nào hơn.
              </p>
            </div>
          </div>
        </ArticleCallout>

        <ArticleParagraph>
          Và rồi, ý nghĩ đó xuất hiện trong đầu:
        </ArticleParagraph>

        <div className="p-4 rounded-xl bg-muted/60 border border-border font-mono text-center text-lg sm:text-xl font-bold text-indigo-600 dark:text-indigo-400">
          &quot;Hay là mình mở thêm một terminal thứ tư nhỉ?&quot;
        </div>

        <ArticleParagraph>
          Tác giả <strong>Gursimar Singh</strong> gọi đó là <em>&quot;chiếc terminal thứ tư&quot;</em> (the fourth terminal), và coi đây là sai lầm mang tính định hình của toàn bộ kỷ nguyên lập trình cùng AI. Không phải vì việc chạy các agent song song là xấu. Mà là vì những gì phản xạ đó phơi bày: <strong>AI trao cho chúng ta năng lực thời gian dư thừa, và phản xạ đầu tiên của chúng ta là nhồi nhét thêm AI vào đó, thay vì dừng lại để tự hỏi phần năng lực dư thừa đó thực chất được tạo ra để làm gì.</strong>
        </ArticleParagraph>

        <ArticleQuote
          quote="AI handed us spare capacity, and our first instinct was to fill it with more AI, instead of asking what the spare capacity was actually for. I made that mistake for about four months. Nearly everyone I know made it too."
          context="Gursimar Singh • Towards Data Science"
          copied={copiedQuote === "honeymoon"}
          onCopy={() => handleCopyQuote("AI handed us spare capacity, and our first instinct was to fill it with more AI, instead of asking what the spare capacity was actually for.")}
        />

        {/* Interactive Terminal Switcher */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <TerminalIcon className="size-3.5 text-indigo-500" />
              Mô Phỏng 4 Cửa Sổ Terminal Của Kỹ Sư AI
            </span>
            <Badge variant="outline" className="text-[11px] font-mono border-indigo-500/30 text-indigo-400">
              Interactive Terminal Matrix
            </Badge>
          </div>

          <Card className="p-0 overflow-hidden border-border bg-card text-foreground font-mono rounded-2xl">
            {/* Terminal Tab Bar */}
            <div className="flex flex-wrap items-center gap-1 p-2 bg-muted/50 border-b border-border text-xs">
              <button
                type="button"
                onClick={() => setSelectedTerm("term-1")}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                  selectedTerm === "term-1" ? "bg-primary/12 text-foreground font-bold border border-primary/35" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="size-2 rounded-full bg-amber-400 animate-pulse" />
                Terminal 1: Refactor
              </button>
              <button
                type="button"
                onClick={() => setSelectedTerm("term-2")}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                  selectedTerm === "term-2" ? "bg-primary/12 text-foreground font-bold border border-primary/35" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="size-2 rounded-full bg-blue-400 animate-pulse" />
                Terminal 2: Tests
              </button>
              <button
                type="button"
                onClick={() => setSelectedTerm("term-3")}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                  selectedTerm === "term-3" ? "bg-primary/12 text-foreground font-bold border border-primary/35" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="size-2 rounded-full bg-purple-400 animate-pulse" />
                Terminal 3: Migration
              </button>
              <button
                type="button"
                onClick={() => setSelectedTerm("term-4-trap")}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                  selectedTerm === "term-4-trap" ? "bg-destructive/15 text-destructive font-bold border border-destructive/40" : "text-destructive/75 hover:text-destructive"
                )}
              >
                <span className="size-2 rounded-full bg-rose-500" />
                Terminal 4: Cạm Bẫy
              </button>
              <button
                type="button"
                onClick={() => setSelectedTerm("term-4-fix")}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer",
                  selectedTerm === "term-4-fix" ? "bg-bull/15 text-bull font-bold border border-bull/40" : "text-bull/75 hover:text-bull"
                )}
              >
                <span className="size-2 rounded-full bg-emerald-400" />
                Terminal 4: Khắc Phục
              </button>
            </div>

            {/* Terminal Body */}
            <div className="p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
                <span className="text-sm font-bold text-foreground">
                  {TERMINAL_DATA[selectedTerm].title}
                </span>
                <span className={cn("text-[11px] font-bold px-2.5 py-0.5 rounded-full border", TERMINAL_DATA[selectedTerm].statusColor)}>
                  {TERMINAL_DATA[selectedTerm].status}
                </span>
              </div>

              <div className="text-xs text-muted-foreground bg-muted/60 p-2.5 rounded-lg border border-border">
                <span className="text-indigo-500 dark:text-indigo-400">$ </span>{TERMINAL_DATA[selectedTerm].cmd}
              </div>

              <div className="space-y-1.5 text-xs sm:text-[13px] text-foreground/90">
                {TERMINAL_DATA[selectedTerm].lines.map((l, i) => (
                  <div key={i} className="leading-relaxed">
                    {l}
                  </div>
                ))}
              </div>

              <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border text-xs font-sans text-muted-foreground flex items-start gap-2">
                <span className="text-info font-bold inline-flex items-center gap-1 shrink-0">
                  <LightbulbIcon className="size-3.5" />
                  <span>Nhận định:</span>
                </span>
                <span>{TERMINAL_DATA[selectedTerm].reflection}</span>
              </div>
            </div>
          </Card>
        </div>

        <ArticleParagraph>
          Trước khi mổ xẻ cái bẫy này, chúng ta cần sòng phẳng với công cụ: <strong>Tuần trăng mật của AI là có thật, và bạn hoàn toàn có quyền tận hưởng nó.</strong> Khi việc viết code bằng agent thực sự bước vào quy trình làm việc, cảm giác giống như có ai đó vừa nhấc bổng một tảng đá đè nặng trên ngực mà bấy lâu nay bạn không hề hay biết. Hàng tá cấu hình tẻ nhạt viết bằng tay. Toàn bộ chu trình luẩn quẩn: chạy thử, nheo mắt tìm lỗi chính tả, sửa, rồi lại chạy thử—đột nhiên trở thành việc tùy chọn.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-4">
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1.5 text-center">
            <div className="text-2xl font-extrabold text-indigo-500">1 Ngày → 1 Buổi</div>
            <div className="text-xs text-muted-foreground font-medium">Tốc độ hoàn thành công việc thông thường</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1.5 text-center">
            <div className="text-2xl font-extrabold text-emerald-500">+25% PRs</div>
            <div className="text-xs text-muted-foreground font-medium">Số pull request được merge theo đo đạc thực nghiệm</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1.5 text-center">
            <div className="text-2xl font-extrabold text-rose-500">Bội thực PR</div>
            <div className="text-xs text-muted-foreground font-medium">Số lượng PR mở bắt đầu trông như lỗi đánh máy</div>
          </Card>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: The Bill AI Quietly Runs Up                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="hoa-don-ngam"
        title="Hóa Đơn Ngầm: 'All Tests Pass' Khác Xa 'Làm Đúng Ý Bạn'"
        subtitle="Một sự cố suýt xóa sổ sự nghiệp: Khi sự cẩu thả trong lúc review gặp phải sự nhiệt tình thái quá của AI."
        icon={AlertTriangleIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Đây là điều mà không ai nói cho bạn biết về việc trở nên nhanh hơn gấp 5 lần: <strong>Bạn cũng có thể lạc lối nhanh hơn gấp 5 lần.</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Dấu hiệu cảnh báo đầu tiên rất dễ bị bỏ qua: Một đồng nghiệp trong nhóm hỏi bạn về một trong những PR đang mở của bạn, và bạn nhận ra <em>mình phải đọc lại chính phần mô tả PR do AI tự viết để nhớ xem mình đã định làm gì</em>. Bạn đang đọc một bản tóm tắt của máy móc về một quyết định mà bạn ngỡ là mình đã đưa ra, chỉ để biết xem trong đầu mình nghĩ cái gì!
        </ArticleParagraph>

        <ArticleCallout variant="warning" title="Dấu hiệu cảnh báo thứ hai: Cú sảy chân suýt chết" icon={ShieldAlertIcon}>
          <div className="space-y-2 text-foreground/90">
            <p>
              Một agent tạo ra một thay đổi nhằm bổ sung tập quyền (permission set) mới cho một microservice. Bản diff trông cực kỳ gọn gàng. Cách đặt tên biến chuẩn mực. Toàn bộ test đều xanh mướt. Tác giả review nó theo đúng cách mà anh đã bắt đầu làm quen: <em>cuộn chuột lướt nhanh, gật gù, và bấm Approve</em>. PR đó đã nằm chờ suốt 6 ngày và anh chỉ muốn tống khứ nó đi cho rảnh nợ.
            </p>
            <p>
              Chỉ có hai thứ đã cứu vãn sự nghiệp của tác giả hôm đó:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-sm sm:text-base">
              <li><strong>Một đồng nghiệp tỉ mỉ</strong> thực sự đọc tài liệu chính sách để lại duy nhất một bình luận: <em>&quot;Cái dấu sao wildcard (*) này có phải là cố ý không ông?&quot;</em></li>
              <li><strong>Sự may mắn</strong>: Bình luận đó xuất hiện trước khi nút merge được kích hoạt trên hệ thống production.</li>
            </ul>
          </div>
        </ArticleCallout>

        <ArticleParagraph>
          AI đã làm <strong>chính xác những gì được yêu cầu</strong>. Vấn đề là con người đã yêu cầu sai một cách mơ hồ, và AI đã tự động lấp đầy khoảng trống đó bằng phương án phóng khoáng và nguy hiểm nhất có thể: cấp quyền wildcard toàn quyền truy cập. Các bộ test vẫn pass vì chúng chỉ kiểm tra xem quyền hạn đó có tồn tại hay không, chứ không hề kiểm tra xem nó có an toàn hay không.
        </ArticleParagraph>

        {/* Golden Rule Callout */}
        <div className="my-6 p-6 rounded-2xl bg-gradient-to-br from-rose-500/15 via-zinc-900/90 to-black border-2 border-rose-500/40 text-center space-y-3 shadow-xl">
          <div className="text-xs font-mono font-black uppercase tracking-widest text-rose-400">
            CÂU CHÂM NGÔN ĐỊNH HÌNH MỌI NGÀY LÀM VIỆC MỚI
          </div>
          <div className="text-xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            &quot;All tests pass&quot; is not the same as &quot;this does what I meant.&quot;
          </div>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto italic font-sans">
            (&quot;Toàn bộ kiểm thử đều vượt qua&quot; hoàn toàn không đồng nghĩa với &quot;đoạn mã này đang làm đúng ý tôi định làm&quot;.)
          </p>
        </div>

        <ArticleParagraph>
          Mọi bi kịch, nợ kỹ thuật và sự kiệt quệ nhận thức trong kỷ nguyên Agentic AI đều bắt nguồn từ chính khoảng trống chết người này.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: Bottleneck Relocation & Verification Debt         */}
      {/* ============================================================ */}
      <ArticleSection
        id="nut-that-dich-chuyen"
        title="Nút Thắt Không Biến Mất, Nó Đã Dịch Chuyển (Bottleneck Relocation)"
        subtitle="Khi chi phí tạo code về 0, chi phí đặc tả và kiểm thử phình to: Sự trỗi dậy của món nợ kiểm chứng (Verification Debt)."
        icon={LayersIcon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Cách tư duy hữu ích nhất về vấn đề này là: <strong>Nút thắt cổ chai của ngành phần mềm không hề biến mất, nó chỉ đổi chỗ mà thôi.</strong>
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/ai-made-me-5x-faster/bottleneck.png"
          alt="AI Bottleneck Relocation: Turning Ideas to Syntax vs Specifying and Verifying"
          caption="Biểu đồ phân tích của Gursimar Singh: Chi phí biến Ý tưởng thành Cú pháp (Syntax) gần như bằng 0, nhưng nút thắt đã dời sang việc Nói chính xác điều bạn muốn & Kiểm chứng kết quả."
        />

        <ArticleParagraph>
          Trong quá khứ, phần việc đắt đỏ nhất của kỹ nghệ phần mềm là <strong>biến một ý tưởng thành cú pháp mã nguồn (syntax)</strong>. Toàn bộ ngành công nghiệp được xây dựng xung quanh giả định đó: cách chúng ta ước tính thời gian (estimate), cách chúng ta review, cách chúng ta phân bổ nhân sự, và cảm giác thế nào là một ngày làm việc năng suất.
        </ArticleParagraph>

        <ArticleParagraph>
          Khi AI biến bản thảo mã nguồn đầu tiên thành thứ gần như miễn phí, phần đắt đỏ nhất lập tức dịch chuyển sang hai việc hoàn toàn mới:
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <ArticlePillarCard pillarNumber="1" title="Nói chính xác bạn muốn gì (Specification)" badgeColor="indigo">
            Viết tài liệu đặc tả chặt chẽ, lường trước các trường hợp biên (edge-cases), xác định rõ những gì hệ thống <em>không được phép làm</em> thay vì chỉ nói những gì cần làm.
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber="2" title="Kiểm chứng bạn đã nhận được đúng thứ đó (Verification)" badgeColor="amber">
            Đọc hiểu từng dòng diff, đối chiếu với tài liệu chính sách, kiểm tra logic phân quyền và an ninh thực tế thay vì chỉ tin vào đèn xanh của CI/CD runner.
          </ArticlePillarCard>
        </div>

        <ArticleParagraph>
          Các dữ liệu nghiên cứu về sự dịch chuyển này khiến nhiều người phải giật mình:
        </ArticleParagraph>

        {/* Data Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="red" className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-rose-500">Dữ liệu 10.000+ Lập trình viên</span>
              <Badge variant="outline" className="text-[11px] border-rose-500/40 text-rose-500">+90% Thời gian</Badge>
            </div>
            <div className="text-lg font-bold text-foreground">Thời gian Review PR tăng gần gấp đôi</div>
            <p className="text-sm text-foreground/80 leading-relaxed">
              Trên các nhóm ứng dụng AI ồ ạt, thời gian review pull request đã tăng vọt thêm 90%. Đây không phải là dấu hiệu mọi người cẩn thận hơn, mà là khối lượng code dội về giai đoạn review đã áp đảo hoàn toàn khả năng xử lý của các kỹ sư con người.
            </p>
          </ArticleCard>

          <ArticleCard variant="purple" className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-purple-400">Khảo sát Hệ thống Lớn</span>
              <Badge variant="outline" className="text-[11px] border-purple-500/40 text-purple-400">Nghịch lý nhận thức</Badge>
            </div>
            <div className="text-lg font-bold text-foreground">Chậm hơn 19% nhưng ngỡ mình nhanh hơn 20%</div>
            <p className="text-sm text-foreground/80 leading-relaxed">
              Trên các codebase phức tạp đã có tuổi đời, AI không giúp tiết kiệm thời gian. Nó dịch chuyển thời gian từ <em>viết code</em> sang <em>soi xét code</em>. Và hành động soi xét tạo ra ảo giác là ít tốn sức hơn, ngay cả khi thực tế nó ngốn nhiều thời gian hơn.
            </p>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/ai-made-me-5x-faster/trust-paradox.png"
          alt="AI Trust Paradox: Delegating more to something we trust less"
          caption="Nghịch lý niềm tin AI: Phần lớn code sản xuất hiện nay có sự tham gia của AI, nhưng ~75% lập trình viên thường xuyên thấy ảo giác và không hoàn toàn tin tưởng mã nguồn đó."
        />

        <ArticleParagraph>
          Từ đó nảy sinh khái niệm đắt giá: <strong>Món nợ kiểm chứng (Verification Debt)</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/ai-made-me-5x-faster/verification-debt.png"
          alt="Verification Debt concept illustration"
          caption="Verification Debt: Thời gian tiết kiệm được khi viết code sẽ quay trở lại đòi nợ sau này dưới hình thức một cuộc tổng kiểm tra thảm họa vào lúc 2 giờ sáng."
        />

        <ArticleCallout variant="danger" title="Khái niệm: Verification Debt (Nợ Kiểm Chứng)">
          <p>
            Khác với nợ kỹ thuật thông thường (Technical Debt) có thể nhìn thấy trên bảng Kanban dưới dạng code bẩn hay kiến trúc tạm bợ, <strong>Verification Debt</strong> không bao giờ xuất hiện trên bảng task. Nó là khoảng cách vô hình giữa <em>mức độ bạn ủy quyền cho máy móc</em> và <em>mức độ bạn thực sự thấu hiểu mã nguồn</em>. Nó sẽ chỉ gửi hóa đơn thanh toán cho bạn vào lúc 2 giờ sáng khi hệ sinh thái production sụp đổ và không một ai trong phòng họp có thể giải thích được luồng dữ liệu đang chạy.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: Why the 4th Terminal is Hard to Resist           */}
      {/* ============================================================ */}
      <ArticleSection
        id="cam-bay-tam-ly"
        title="Tại Sao Chiếc Terminal Thứ Tư Lại Khó Cưỡng Đến Thế?"
        subtitle="Ba động lực vô hình bóp méo nhận thức: Tiếng vỗ tay từ cấp trên, chỉ số tồn đọng trên màn hình, và nỗi sợ mất đi căn tính nghề nghiệp."
        icon={BrainIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Nếu đây chỉ đơn thuần là vấn đề công cụ, chúng ta đã giải quyết nó từ lâu. Lý do thực sự khiến các kỹ sư sa vào chiếc terminal thứ tư nằm ở những tác động sâu sắc của AI lên tâm lý và định danh nghề nghiệp:
        </ArticleParagraph>

        <div className="space-y-4 my-4">
          <ArticleCard variant="blue" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-mono">1</span>
              <span>Cơn nghiện tiếng vỗ tay (The Applause)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Bạn ship một tính năng trong vòng 1 ngày thay vì 1 tuần như trước, và một vị sếp cấp cao khen ngợi bạn công khai trong buổi họp công ty. Cảm giác đó giống như một liều dopamine cực mạnh. Việc tiếp tục chạy theo cảm giác được tán dương đó hoàn toàn hợp lý—cho đến ngày hệ thống đổ vỡ.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-mono">2</span>
              <span>Backlog hiển hiện thành con số (The Visible Backlog)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Hàng đợi task của bạn là một con số đo đếm được trên màn hình Jira. Nhưng <em>sự thấu hiểu sâu sắc</em> của bạn về hệ thống thì không hề có thước đo hiển thị nào cả. Khi một thứ đo được đối đầu với một thứ không đo được, đoán xem bạn sẽ tối ưu hóa thứ nào trước?
            </p>
          </ArticleCard>

          <ArticleCard variant="red" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center text-xs font-mono">3</span>
              <span>Nỗi sợ hãi căn tính (The Identity Fear)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Nghiên cứu trên hơn 3.000 lập trình viên chỉ ra rằng có từ <strong>43% đến 45% kỹ sư</strong> mang trong mình nỗi căng thẳng sâu sắc về căn tính chuyên môn khi đối mặt với các công cụ này. Mở thêm agent tạo cho bạn cảm giác giả tạo rằng mình đang bắt kịp thời đại. Việc chuyển từ một người trực tiếp gọt giũa mã nguồn bằng đôi bàn tay thành một người chuyên đi kiểm duyệt sản phẩm của máy móc là một cú sốc vào lòng tự tôn của người thợ thủ công (craftsmanship).
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: What to Actually Do While AI Codes                */}
      {/* ============================================================ */}
      <ArticleSection
        id="lam-gi-trong-khi-ai-code"
        title="Bạn Thực Sự Nên Làm Gì Trong Khi AI Đang Viết Code?"
        subtitle="Câu trả lời mang tính bước ngoặt: Thay thế terminal thứ tư bằng bốn hành vi có đòn bẩy tư duy cao nhất."
        icon={CpuIcon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Đây là câu hỏi quan trọng nhất, và <em>&quot;mở thêm một agent nữa&quot;</em> chắc chắn là câu trả lời tệ nhất. Dưới đây là những gì tác giả đã dùng để thay thế chiếc terminal thứ tư:
        </ArticleParagraph>

        <div className="space-y-4 my-5">
          <ArticleCallout variant="info" title="1. Đọc tài liệu tham chiếu một cách thấu đáo (Read the thing properly)">
            <p>
              Trước đây chúng ta hay đọc lướt tài liệu: tìm đoạn code mẫu (snippet), copy về, rồi debug từ đó. Đó không phải là lười biếng—đó là sự ép buộc của thời gian, vì việc gõ code quá tốn giờ khiến bạn không thể nuốt trôi cả tài liệu gốc.
            </p>
            <p>
              AI đã xóa bỏ rào cản đó, nhưng chúng ta chưa cập nhật thói quen. Giờ đây, trong lúc agent đang viết nháp, hãy mở tài liệu tham chiếu chính thức (reference docs) của thư viện ra đọc. Đừng đọc phần &quot;Quickstart&quot;. Hãy đọc phần nói về các <strong>trường hợp biên (edge cases) và cơ chế bộ nhớ</strong>. Một giờ đọc thật kỹ sẽ nâng tầm toàn bộ các prompt tiếp theo của bạn từ chỗ &quot;dẫn dắt theo cảm tính&quot; thành &quot;chỉ huy bằng một tấm bản đồ chuẩn xác&quot;.
            </p>
          </ArticleCallout>

          <ArticleCallout variant="success" title="2. Viết tài liệu đặc tả (Spec) trước khi dòng code nào tồn tại">
            <p>
              Không phải là một chiếc ticket Jira sơ sài. Mà là một trang văn bản rõ ràng: Hệ thống này phải làm được gì? Nó <em>tuyệt đối không được phép làm gì</em>? Thế nào là hoàn thành (Definition of Done)? Và phần nào bắt buộc phải có mắt người rà soát bất kể test có xanh đến đâu?
            </p>
            <p>
              Trong sự cố phân quyền suýt chết kể trên, chỉ cần đúng một dòng đặc tả là có thể ngăn chặn tất cả: <em>&quot;Không được dùng quyền wildcard, phải liệt kê tường minh từng action&quot;</em>. 15 phút viết spec sẽ tiết kiệm cả tuần trôi dạt và cứu bạn khỏi một buổi chiều ác mộng.
            </p>
          </ArticleCallout>

          <ArticleCallout variant="purple" title="3. Nói chuyện với một con người thực sự (Talk to an actual human)">
            <p>
              Lúc đầu, việc này tạo cảm giác như mình đang trốn việc. Nhưng nó là hành động có đòn bẩy cao nhất. Rất nhiều quyết định sáng suốt nhất ra đời khi một kỹ sư nhắn cho đồng nghiệp: <em>&quot;Bà có rảnh 10 phút ngó qua cái này với tôi không?&quot;</em> trong khi agent đang chạy ngầm.
            </p>
            <p>
              Pair-review giữa hai con người luôn đánh bại một chiếc terminal thứ tư, bởi vì kiểu thất bại phổ biến nhất của thời đại AI không phải là code sai cú pháp, mà là <strong>code không được ai suy ngẫm tới (unexamined code)</strong>.
            </p>
          </ArticleCallout>

          <ArticleCallout variant="warning" title="4. Ghi chép và công khai các quyết định kiến trúc (Write things down)">
            <p>
              Những mẩu ghi chú làm việc ngắn gọn, lý do đằng sau các quyết định chọn lựa công nghệ, được đăng ở nơi mà cả đội ngũ có thể đọc được. Hai cuộc tranh luận nảy lửa từ những bản ghi chép như vậy đã dẫn đến những thay đổi mang tính cấu trúc trong toàn bộ môi trường hạ tầng của công ty—một giá trị vượt xa bất kỳ phiên chạy agent thứ tư nào có thể mang lại.
            </p>
          </ArticleCallout>
        </div>

        {/* Mental Paradigm Shift Box */}
        <ArticleCard variant="indigo" className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-indigo-400 font-mono font-bold text-sm uppercase">
            <SplitIcon className="size-4" />
            Sự Dịch Chuyển Mô Hình Tư Duy Của Kỹ Sư
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-background/80 border border-border space-y-2">
              <div className="text-xs font-mono font-bold text-rose-500 uppercase">Mô hình cũ: Người thợ xây (Bricklayer)</div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Định nghĩa bản thân bằng tốc độ gõ phím, khả năng nhớ thuộc lòng cú pháp và số lượng dòng code tạo ra mỗi ngày. Code được coi là chính ý niệm của bạn.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-background/80 border border-indigo-500/40 space-y-2 shadow-sm">
              <div className="text-xs font-mono font-bold text-indigo-400 uppercase">Mô hình mới: Kiến trúc sư (Architect)</div>
              <p className="text-sm text-foreground/90 leading-relaxed font-medium">
                Bạn tạo ra bản thiết kế chi tiết (blueprint), các AI agents làm phần thi công xây dựng thô, và bạn chịu trách nhiệm pháp lý cao nhất cho việc nghiệm thu công trình. Code chỉ là một hình thức biểu đạt của ý niệm, chứ không phải bản thân ý niệm đó.
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: Seven Operating Rules                             */}
      {/* ============================================================ */}
      <ArticleSection
        id="bay-nguyen-tac-vang"
        title="7 Nguyên Tắc Vàng Làm Việc Cùng AI Không Bao Giờ Lạc Lối"
        subtitle="Bộ quy tắc tác chiến thực tiễn: Giữ vững quyền kiểm soát trí tuệ giữa cơn bão mã nguồn tự động sinh."
        icon={ShieldCheckIcon}
        themeColor="indigo"
      >
        <ArticleParagraph>
          Hãy mượn những quy tắc này, điều chỉnh chúng cho phù hợp với đội ngũ của bạn, hoặc tranh luận về chúng. Đây là chiếc la bàn bảo vệ bạn trước sự hỗn loạn:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/ai-made-me-5x-faster/seven-rules.png"
          alt="Seven Rules for working with AI without losing the thread"
          caption="Infographic tổng kết: 7 nguyên tắc vàng làm việc với AI để không đánh mất sợi dây định hướng của Gursimar Singh."
        />

        {/* Interactive 7 Rules Navigator */}
        <div className="space-y-4 my-6">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-muted/60 border border-border">
            {SEVEN_RULES.map((rule) => (
              <button
                key={rule.num}
                type="button"
                onClick={() => setActiveRuleTab(rule.num)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                  activeRuleTab === rule.num
                    ? "bg-primary text-primary-foreground shadow-xs font-mono"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <span>#{rule.num}</span>
                <span className="hidden sm:inline truncate max-w-[110px]">{rule.title.split("(")[0]}</span>
              </button>
            ))}
          </div>

          {/* Active Rule Deep Dive Card */}
          {(() => {
            const currentRule = SEVEN_RULES.find((r) => r.num === activeRuleTab) || SEVEN_RULES[0];
            return (
              <ArticleCard variant="indigo" className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono font-bold text-xs bg-indigo-500/10 text-indigo-400 border-indigo-500/30">
                      Nguyên Tắc {currentRule.num}/7
                    </Badge>
                    <span className="text-xs font-extrabold uppercase text-muted-foreground">
                      {currentRule.badge}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopyQuote(currentRule.quote)}
                    className="h-7 text-xs gap-1 text-muted-foreground hover:text-foreground"
                  >
                    {copiedQuote === currentRule.quote ? <CheckIcon className="size-3 text-emerald-500" /> : <CopyIcon className="size-3" />}
                    <span>{copiedQuote === currentRule.quote ? "Đã chép câu trích" : "Chép câu chốt"}</span>
                  </Button>
                </div>

                <h3 className="text-lg sm:text-xl font-extrabold text-foreground tracking-tight">
                  {currentRule.title}
                </h3>

                <p className="text-base sm:text-[17px] leading-relaxed text-foreground/90">
                  {currentRule.desc}
                </p>

                <div className="p-3.5 rounded-xl bg-background/80 border-l-4 border-indigo-500 font-sans italic text-sm sm:text-base text-foreground/90">
                  &quot;{currentRule.quote}&quot;
                </div>
              </ArticleCard>
            );
          })()}
        </div>

        <ArticleCallout variant="neutral" title="Lời khuyên bổ sung cho Engineering Leaders & Team Leads">
          <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base">
            <li>
              <strong>Đo lường chất lượng của bản đặc tả (Spec Quality)</strong> thay vì đo lường khối lượng dòng code hay số PR được merge. Lập trình viên viết ra những bản spec chính xác và thấu đáo là những người có giá trị cao nhất trong công ty.
            </li>
            <li>
              <strong>Tuyệt đối không áp đặt mệnh lệnh dùng AI mà không xây dựng văn hóa học tập đi kèm.</strong> Một mệnh lệnh bắt buộc phải dùng công cụ mà không cho phép nhân viên có quyền được bỡ ngỡ và vụng về lúc đầu sẽ chỉ sản sinh ra sự lạm dụng giả tạo, đầy lo âu và che giấu mà bài viết này cảnh báo.
            </li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: Juniors & Future of Programming                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="goc-khuat-junior-tuong-lai"
        title="Góc Khuất Về Junior & Tương Lai Của Nghề Lập Trình"
        subtitle="Khi cơ chế rèn giũa bản lĩnh bị tháo dỡ: Mọi tầng trừu tượng trong lịch sử đều đến cùng một lời tiên tri."
        icon={CompassIcon}
        themeColor="indigo"
      >
        <ArticleParagraph>
          Hãy nói thẳng thắn về điều này, vì phần lớn các bài bình luận trên mạng đều né tránh nó:
        </ArticleParagraph>

        <ArticleQuote
          quote="The traditional way into this profession was: write bad code, get it torn apart in review, write slightly less bad code, repeat until the instinct sticks. AI now produces the mid-level version of that output on day one."
          context="Gursimar Singh • Towards Data Science"
          copied={copiedQuote === "juniors"}
          onCopy={() => handleCopyQuote("The traditional way into this profession was: write bad code, get it torn apart in review, write slightly less bad code, repeat until the instinct sticks.")}
        />

        <ArticleParagraph>
          Con đường truyền thống để bước chân vào nghề này là: <em>viết code dở, bị mổ xẻ tơi bời trong buổi review, viết code bớt dở hơn một chút, và lặp lại cho đến khi bản năng nghề nghiệp ăn sâu vào máu thịt</em>. Cái vòng lặp đó tuy chậm chạp, đôi khi bẽ mặt, nhưng nó hiệu quả tuyệt đối trong việc xây dựng năng lực phán đoán.
        </ArticleParagraph>

        <ArticleParagraph>
          Giờ đây, AI tạo ra sản phẩm ở mức độ mid-level ngay từ ngày đầu tiên. Điều đó có nghĩa là một bạn junior có thể tỏ ra cực kỳ năng suất vượt xa ranh giới những gì bạn ấy thực sự hiểu biết, và khoảng cách đó không hề lộ ra trên pull request. <strong>Nó chỉ lộ ra trên môi trường production, nhiều tháng sau, khi một sự cố nghiêm trọng xảy ra và không một ai trong căn phòng có thể giải thích được hệ thống đang chạy như thế nào.</strong>
        </ArticleParagraph>

        <ArticleCallout variant="danger" title="Mối nguy lớn nhất đối với các nhà quản trị công nghệ">
          <p>
            Mối lo lớn nhất không phải là AI viết code tệ. Mà là chúng ta đã âm thầm tháo dỡ cơ chế mà qua đó con người học cách phân biệt giữa cái tốt và cái xấu, và chẳng đặt bất kỳ thứ gì vào vị trí thay thế của nó.
          </p>
        </ArticleCallout>

        <ArticleParagraph>
          Lịch sử công nghệ từng chứng kiến những lời tiên tri tương tự: Trình biên dịch (Compilers) từng được cho là sẽ xóa sổ lập trình viên vì giới kinh doanh có thể tự viết phần mềm. Ngôn ngữ thế hệ thứ 4 (4GL) từng hứa hẹn sinh cả ứng dụng từ đặc tả. DevOps từng được đồn thổi sẽ triệt tiêu người quản trị cơ sở dữ liệu (DBA).
        </ArticleParagraph>

        <ArticleParagraph>
          Mỗi lần như vậy, kịch bản thực tế diễn ra y hệt nhau: Rào cản hạ thấp, nhiều phần mềm được xây dựng hơn gấp bội, và nhu cầu về những người làm chủ được tầng sâu phức tạp hơn lại tăng vọt. DBA không hề biến mất; họ trở thành kỹ sư nền tảng (Platform Engineers). Ngày nay không ai viết hợp ngữ bằng tay và cũng chẳng ai tiếc nuối nó.
        </ArticleParagraph>

        <ArticleCard variant="emerald" className="p-6 space-y-4">
          <div className="text-sm font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
            <SparklesIcon className="size-4" />
            Lời Kết Của Gursimar Singh: Chiều Hôm Đó
          </div>
          <p className="text-base sm:text-[17.5px] leading-relaxed text-foreground/90">
            <em>
              &quot;Chiều hôm đó, tôi đã đóng 2 trong số 3 cửa sổ terminal. Tôi ngồi đọc tài liệu chính thức cho cửa sổ thứ ba. Sau đó, tôi dành thời gian viết bản đặc tả cho điều tôi thực sự mong muốn—và hóa ra nó khác biệt rất lớn so với thứ mà AI đã tự tin cào code suốt 40 phút trước đó.
            </em>
          </p>
          <p className="text-base sm:text-[17.5px] leading-relaxed text-foreground/90">
            <em>
              Nó mất thêm một giờ đồng hồ so với việc chỉ đơn giản bấm Approve bản diff. Nhưng đó là sản phẩm đầu tiên sau nhiều tuần lễ mà tôi có thể giải thích trọn vẹn từng ngóc ngách. Tôi không còn ship nhiều gấp 10 lần trước đây nữa. Tôi đang ship những thứ có giá trị gấp 10 lần, và tôi biết chính xác lý do vì sao mỗi dòng code vận hành.&quot;
            </em>
          </p>
          <div className="pt-2 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
            <span>Chiếc terminal thứ tư sẽ luôn ở đó và luôn cám dỗ. Kỷ luật không phải là từ chối AI, mà là chọn thấu hiểu thay vì chỉ gom nhặt năng lực.</span>
            <a
              href="https://towardsdatascience.com/ai-made-me-5x-faster-it-also-made-me-5x-worse-at-my-job/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-indigo-500 hover:underline font-bold"
            >
              Bài gốc trên Towards Data Science
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
