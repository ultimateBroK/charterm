"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  AlertTriangleIcon,
  BugIcon,
  CheckCircle2Icon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  Code2Icon,
  LayersIcon,
  SearchIcon,
  CpuIcon,
  ExternalLinkIcon,
  CopyIcon,
  CheckIcon,
  TerminalIcon,
  SlidersIcon,
  ArrowRightIcon,
  ActivityIcon,
  EyeIcon,
  RotateCcwIcon,
  DatabaseIcon,
  ShoppingCartIcon,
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
  { id: "ao-tuong-vibe-coding", label: "Ảo Tưởng Vibe Coding & Lỗi Hành Vi Ngầm", icon: AlertTriangleIcon, cat: "Hiện tượng", badge: "01" },
  { id: "vi-sao-phuong-phap-cu-that-bai", label: "Vì Sao LLM-as-a-judge & Unit Test Thất Bại?", icon: ShieldAlertIcon, cat: "Bế tắc", badge: "02" },
  { id: "kien-truc-flowcheck", label: "Kiến Trúc FlowCheck: Từ Thao Tác UI Đến CodeQL", icon: CpuIcon, cat: "Đột phá", badge: "03" },
  { id: "thuc-nghiem-benchmark", label: "Thực Nghiệm 30 Bug Ẩn Trên 4 App Thực Tế", icon: LayersIcon, cat: "Benchmark", badge: "04" },
  { id: "hien-tuong-bao-chua-bug", label: "Nghịch Lý: Prompt Càng Dài, LLM Càng Bênh Bug", icon: BugIcon, cat: "Tâm lý học AI", badge: "05" },
  { id: "tuong-lai-kiem-chung", label: "Hợp Đồng Hành Vi & Tương Lai Kỹ Nghệ", icon: SparklesIcon, cat: "Tương lai", badge: "06" },
];

/* ------------------------------------------------------------------ */
/* Interactive 4-Step Pipeline Data                                   */
/* ------------------------------------------------------------------ */

type PipelineStep = "step-1" | "step-2" | "step-3" | "step-4";

const PIPELINE_STEPS = {
  "step-1": {
    number: "01",
    shortTitle: "Ràng buộc UI",
    title: "Bày tỏ ràng buộc trực quan trên UI (Visual Constraint)",
    desc: "Người dùng không cần viết code. FlowCheck mở ứng dụng và phủ lên một lớp template trực quan: 'Khi tôi thực hiện [Hành động], các thành phần này sẽ cập nhật: [Component]'. Bạn chỉ cần nhấp chuột trực tiếp vào nút bấm và ô hiển thị trên giao diện.",
    code: `// Thao tác người dùng trên giao diện:
When I click [Button#apply-promo]
Then these must update:
  - Component [Span#total-amount]
  - Storage [localStorage.cartTotal]`,
    tag: "Giao diện không chạm code",
  },
  "step-2": {
    number: "02",
    shortTitle: "Ngữ pháp hình thức",
    title: "Dịch sang ngôn ngữ hình thức (Formal Constraint Grammar)",
    desc: "FlowCheck chuyển đổi mẫu hành động trên thành một mệnh đề xác suất toán học chặt chẽ theo cấu trúc: P(event | condition) = [0, 1]. Mệnh đề này phát biểu: Xác suất sự kiện ghi dữ liệu xảy ra khi có hành động click phải bằng đúng 100%.",
    code: `// Ngôn ngữ ràng buộc hình thức của FlowCheck:
P(write(total) | action(promo_input)) = 1

// Nghĩa là: Mọi luồng thực thi xuất phát từ promo_input
// BẮT BUỘC phải dẫn đến hành vi ghi (write) vào biến total.`,
    tag: "Toán học hóa ý định",
  },
  "step-3": {
    number: "03",
    shortTitle: "Biên dịch CodeQL",
    title: "Biên dịch AST thành truy vấn CodeQL (CodeQL Compilation)",
    desc: "FlowCheck phân tích cây cú pháp trừu tượng (AST) của ràng buộc và ánh xạ các thành phần giao diện thành Nguồn (Source) và Đích (Sink). Hệ thống tự động biên dịch thành 2 truy vấn tĩnh: path_exists (có đường đi) và all_paths_write (mọi nhánh rẽ đều phải ghi dữ liệu).",
    code: `// Truy vấn tĩnh CodeQL được tự động sinh:
predicate all_paths_write(DataFlow::Node source, DataFlow::Node sink) {
  exists(DataFlow::PathGraph p |
    p.hasPath(source, sink) and
    forex(Branch b | reachable(source, b) implies writesTo(b, sink))
  )
}`,
    tag: "Phân tích luồng dữ liệu tĩnh",
  },
  "step-4": {
    number: "04",
    shortTitle: "Kiểm chứng tĩnh",
    title: "Kiểm chứng xác định & Báo lỗi chính xác dòng (Deterministic Verification)",
    desc: "Công cụ CodeQL quét toàn bộ mã nguồn của ứng dụng. Nếu có bất kỳ nhánh rẽ nào vi phạm ràng buộc (ví dụ: chỉ đổi chữ thông báo mà quên cập nhật storage), FlowCheck lập tức cảnh báo chính xác tên hàm và số dòng code bị thiếu.",
    code: `[VIOLATION DETECTED]
Constraint: P(w(cartTotal) | A(apply-promo)) = 1
Status: FAILED (path_exists: PASS, all_paths_write: FAIL)
Location: handlers/cart.js:41
Missing Sink: localStorage.setItem('cartTotal', tot);`,
    tag: "0% Báo động giả (False Positive)",
  },
};

export function CodingAgentsSilentFailuresArticle() {
  const [activeTab, setActiveTab] = useState<"broken" | "fixed">("broken");
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoInput, setPromoInput] = useState("SAVE20");
  const [pipelineStep, setPipelineStep] = useState<PipelineStep>("step-1");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState<"demo" | "pipeline" | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopySnippet = (kind: "demo" | "pipeline", text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(kind);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const handleApplyPromo = () => {
    if (promoInput.trim().toUpperCase() === "SAVE20") {
      setPromoApplied(true);
    }
  };

  const handleReset = () => {
    setPromoApplied(false);
    setPromoInput("SAVE20");
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="purple"
      topicLabel="Kỹ nghệ Phần mềm & AI Agents"
      readTime="8 phút đọc"
      autoNumber={true}
    >
      {/* ============================================================ */}
      {/* SECTION 1: Vibe Coding Illusion & Silent Failures            */}
      {/* ============================================================ */}
      <ArticleSection
        id="ao-tuong-vibe-coding"
        title="Ảo Tưởng 'Vibe Coding' & Những Lỗi Hành Vi Ngầm (Silent Failures)"
        subtitle="Khi giao diện hào nhoáng che đậy bộ máy rỗng tuếch bên dưới: Lời hứa 'không bao giờ phải nhìn code' sụp đổ như thế nào."
        icon={AlertTriangleIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Khái niệm <strong>&quot;Vibe Coding&quot;</strong> đang làm mưa làm gió khắp cõi mạng: bạn chỉ cần nhập lời nhắc bằng ngôn ngữ tự nhiên, một AI agent sẽ sinh ra toàn bộ ứng dụng web lung linh trong vài giây. Lời hứa hẹn đầy mê hoặc là: <em>bạn sẽ không bao giờ cần phải đọc hay hiểu một dòng mã nguồn nào nữa</em>.
        </ArticleParagraph>

        <ArticleParagraph>
          Thế nhưng thực tế khốc liệt hơn nhiều. Prompt đầu tiên thường tạo ra giao diện rất mượt mà. Nhưng ngay khi bạn yêu cầu sửa đổi hoặc bổ sung tính năng ở các lượt tiếp theo, ứng dụng bắt đầu âm thầm vỡ vụn.
        </ArticleParagraph>

        <ArticleCallout variant="danger" title="Khái niệm: Silent Behavioral Failures (Lỗi hành vi ngầm)">
          <p>
            Đây là những lỗi mà thoạt nhìn bên ngoài giao diện hoàn toàn bình thường, thậm chí hiện thông báo thành công rực rỡ, nhưng <strong>logic ngầm bên dưới lại bị đứt đoạn hoàn toàn</strong>.
          </p>
          <p className="text-xs font-mono text-muted-foreground pt-1">
            Ví dụ: Người dùng bấm &quot;Thêm vào giỏ hàng&quot;, màn hình hiện &quot;Đã thêm&quot; và số lượng nhảy lên 1, nhưng thực tế không hề có dữ liệu nào được ghi vào cơ sở dữ liệu hay bộ nhớ trình duyệt. F5 một cái là biến mất sạch!
          </p>
        </ArticleCallout>

        {/* Interactive Shopping Cart Silent Bug Demo */}
        <div className="space-y-3 my-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ShoppingCartIcon className="size-3.5 text-violet-400" />
              Mô Phỏng Trực Quan: Lỗi Mã Giảm Giá &apos;Ảo&apos; Do AI Sinh Ra
            </span>
            <Badge variant="outline" size="sm" className="font-mono">
              Interactive Bug Demo
            </Badge>
          </div>

          <Card className="p-4 sm:p-6 rounded-2xl border-border bg-card/95 space-y-4">
            {/* Tab switch: Vibe code vs FlowCheck */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-muted/60 rounded-xl">
                <button
                  type="button"
                  onClick={() => { setActiveTab("broken"); handleReset(); }}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                    activeTab === "broken"
                      ? "bg-destructive text-destructive-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Mã AI tự sinh (Bị Silent Failure)
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab("fixed"); handleReset(); }}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                    activeTab === "fixed"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  FlowCheck Phát Hiện &amp; Bắt Lỗi
                </button>
              </div>

              <Button variant="ghost" size="xs" onClick={handleReset} className="gap-1 text-muted-foreground">
                <RotateCcwIcon className="size-3" /> Đặt lại
              </Button>
            </div>

            {/* Top: Interactive Mini Cart UI */}
            <div className="p-4 rounded-xl bg-background/80 border border-border-subtle space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-6 space-y-2">
                  <div className="flex justify-between items-center text-sm font-semibold text-foreground">
                    <span>Giỏ hàng: Áo thun Dev</span>
                    <span className="font-mono text-primary font-bold tabular-nums text-base">
                      {promoApplied && activeTab === "fixed" ? "$80.00" : "$100.00"}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground font-medium block">
                      Nhập mã ưu đãi (Thử mã: <code className="font-mono text-foreground">SAVE20</code>):
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Mã giảm giá..."
                        className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg border border-border bg-card font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                      />
                      <Button size="sm" onClick={handleApplyPromo} className="shrink-0">
                        Áp dụng
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Live State & Storage Display */}
                <div className="md:col-span-6 p-3 rounded-lg bg-card/70 border border-border-subtle space-y-1.5 text-xs font-mono">
                  <div className="flex justify-between items-center gap-2 text-muted-foreground">
                    <span>Tổng tiền hiển thị:</span>
                    <span className={cn("font-semibold tabular-nums", activeTab === "broken" ? "text-bear" : "text-bull")}>
                      {promoApplied ? (activeTab === "broken" ? "$100.00 (BUG: Không đổi!)" : "$80.00") : "$100.00"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2 text-muted-foreground">
                    <span>localStorage.cartTotal:</span>
                    <span className={cn("font-semibold tabular-nums", activeTab === "broken" ? "text-bear" : "text-bull")}>
                      {promoApplied ? (activeTab === "broken" ? "null (BUG: Chưa lưu!)" : "80") : "100"}
                    </span>
                  </div>
                </div>
              </div>

              {promoApplied && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2.5 rounded-lg bg-bull/12 border border-bull/30 text-bull text-xs font-semibold flex items-center gap-1.5"
                >
                  <CheckCircle2Icon className="size-4 shrink-0" />
                  <span>Discount applied! (Đã áp dụng giảm giá 20%)</span>
                </motion.div>
              )}
            </div>

            {/* Bottom: Full-Width Code Inspector (prevents horizontal clipping) */}
            <div className="space-y-2">
              <div className="text-xs font-mono text-muted-foreground flex flex-wrap items-center justify-between gap-2">
                <span>Mã JavaScript do AI Agent sinh ra:</span>
                <div className="flex items-center gap-2">
                  <Badge variant={activeTab === "broken" ? "destructive" : "success"} size="sm" className="font-mono">
                    {activeTab === "broken" ? "LỖI HÀNH VI NGẦM" : "ĐÃ BẮT TRỌN LỖI"}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() =>
                      handleCopySnippet(
                        "demo",
                        `function applyPromo() {\n  const code = document.getElementById('promo-input').value;\n  if (code === 'SAVE20') {\n    let tot = parseFloat(localStorage.getItem('cartTotal'));\n    tot *= 0.8;\n    document.getElementById('msg').innerText = 'Discount applied!';\n${
                          activeTab === "broken"
                            ? "    // BUG: Quên cập nhật #total và localStorage.setItem('cartTotal', tot);"
                            : "    document.getElementById('total').innerText = '$' + tot.toFixed(2);\n    localStorage.setItem('cartTotal', tot);"
                        }\n  }\n}`,
                      )
                    }
                    className="gap-1 font-mono"
                  >
                    {copiedSnippet === "demo" ? <CheckIcon className="size-3 text-bull" /> : <CopyIcon className="size-3" />}
                    <span>{copiedSnippet === "demo" ? "Đã chép" : "Chép"}</span>
                  </Button>
                </div>
              </div>
              <pre className="p-4 rounded-xl bg-zinc-950 text-zinc-200 text-xs font-mono overflow-x-auto border border-border leading-relaxed">
                {`function applyPromo() {
  const code = document.getElementById('promo-input').value;
  if (code === 'SAVE20') {
    let tot = parseFloat(localStorage.getItem('cartTotal'));
    tot *= 0.8;
    // Cập nhật UI thông báo
    document.getElementById('msg').innerText = 'Discount applied!';
${activeTab === "broken"
  ? `    // 🚨 BUG TAI HẠI: Quên cập nhật hiển thị tổng tiền
    // 🚨 BUG TAI HẠI: Quên localStorage.setItem('cartTotal', tot);`
  : `    // ✅ FlowCheck cảnh báo dòng bị thiếu:
    document.getElementById('total').innerText = '$' + tot.toFixed(2);
    localStorage.setItem('cartTotal', tot);`}
  }
}`}
              </pre>
            </div>
          </Card>
        </div>

        <ArticleParagraph>
          Để gỡ lỗi này theo cách truyền thống, bạn buộc phải mở DevTools, lục lọi tab Application/LocalStorage, đọc từng dòng log và cuối cùng là <strong>phải đọc từng dòng code mà AI vừa tạo ra</strong>. Điều đó phá hủy hoàn toàn ý nghĩa nguyên bản của vibe coding!
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: Why Current Verification Fails                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="vi-sao-phuong-phap-cu-that-bai"
        title="Vì Sao Các Phương Pháp Kiểm Chứng Hiện Tại Đều Bất Lực?"
        subtitle="Khảo sát tại Columbia University: Tại sao LLM-as-a-judge, Unit Test và Phân tích tĩnh cổ điển đều bó tay trước Vibe Coder."
        icon={ShieldAlertIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Nhóm nghiên cứu tại <strong>Columbia University (DAP Lab)</strong> do nghiên cứu sinh tiến sĩ <strong>Reya Vir</strong> dẫn đầu đã thực hiện khảo cứu sâu về lý do tại sao cả 3 công cụ kiểm thử hiện đại đều thất bại khi bảo vệ vibe coder:
        </ArticleParagraph>

        <div className="space-y-4 my-5">
          <ArticleCard variant="red" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center text-xs font-mono">1</span>
              <span>LLM làm Giám khảo (LLM-as-a-judge / Tự gỡ lỗi)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Nhờ AI tự tìm lỗi trong mã nguồn do chính AI viết ra là điều cực kỳ thiếu tin cậy. Các mô hình đầu bảng (Claude Opus 4.7, DeepSeek V3, Gemini Pro) liên tục bỏ sót các trường hợp biên, hallucinate ra các bản sửa lỗi không liên quan, và đặc biệt là <strong>bất lực trước các luồng dữ liệu liên hàm (cross-handler data flow)</strong>.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-mono">2</span>
              <span>Kiểm thử đơn vị truyền thống (Unit Tests)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Viết unit test đòi hỏi bạn phải <em>viết thêm code để kiểm tra code tự sinh</em>. Nó chỉ kiểm tra được các kịch bản cứng mà bạn nghĩ ra từ trước, hoàn toàn không kiểm tra được sự liên kết giữa giao diện người dùng và kho dữ liệu nền, và là rào cản bất khả thi đối với những người không chuyên về lập trình.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-foreground text-base">
              <span className="size-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-mono">3</span>
              <span>Phân tích tĩnh truyền thống (Traditional Static Analysis)</span>
            </div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              Các công cụ phân tích tĩnh mang tính xác định tuyệt đối và bắt trúng lỗi luồng dữ liệu, nhưng đường cong học tập quá dốc. Việc yêu cầu một vibe coder học cách viết các truy vấn quan hệ hay quy tắc phân tích mã nguồn phức tạp chẳng khác nào bắt họ học lại đại học khoa học máy tính từ đầu.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: FlowCheck Architecture                            */}
      {/* ============================================================ */}
      <ArticleSection
        id="kien-truc-flowcheck"
        title="Kiến Trúc FlowCheck: Cầu Nối Từ Thao Tác UI Đến CodeQL"
        subtitle="Đặc tả hành vi trực quan mà không cần viết code: Quy trình 4 bước biên dịch ý định thành truy vấn phân tích tĩnh xác định."
        icon={CpuIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Để giải quyết tận gốc vấn đề này, Reya Vir đã phát minh ra <strong>FlowCheck</strong>: một ngôn ngữ ràng buộc (constraint language) kết hợp cùng pipeline phân tích tĩnh, cho phép người dùng chỉ định chính xác cách ứng dụng phải hành xử trực tiếp trên giao diện UI, và tự động đối chiếu với mã nguồn thực tế mà không cần bạn phải đọc dù chỉ một dòng code.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/coding-agents-silent-failures/flowcheck-overlay.webp"
          alt="FlowCheck constraint authoring overlay interface"
          caption="Giao diện tạo ràng buộc của FlowCheck: Người dùng bấm chọn trực tiếp ô input giảm giá làm hành động (Action) và chọn ô tổng tiền làm đích cần ghi dữ liệu (Write Target)."
        />

        {/* 4-Step Interactive Pipeline */}
        <div className="space-y-4 my-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <LayersIcon className="size-3.5 text-blue-500" />
              Pipeline 4 Bước Của FlowCheck
            </span>
            <Badge variant="outline" className="text-xs font-mono border-blue-500/30 text-blue-400">
              Architecture Explorer
            </Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(["step-1", "step-2", "step-3", "step-4"] as PipelineStep[]).map((stepKey) => {
              const s = PIPELINE_STEPS[stepKey];
              const isSelected = pipelineStep === stepKey;
              return (
                <button
                  key={stepKey}
                  type="button"
                  onClick={() => setPipelineStep(stepKey)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1",
                    isSelected
                      ? "bg-info/12 border-info/50 text-foreground"
                      : "bg-muted/35 border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <span className="text-xs font-mono font-bold text-info tabular-nums">{s.number}</span>
                  <span className="text-xs font-semibold leading-snug line-clamp-2">{s.shortTitle}</span>
                </button>
              );
            })}
          </div>

          {/* Detailed Step Card */}
          <ArticleCard variant="blue" className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div>
                <span className="text-xs font-mono font-bold text-info uppercase">
                  Bước {PIPELINE_STEPS[pipelineStep].number}
                </span>
                <h3 className="text-base sm:text-lg font-bold text-foreground">
                  {PIPELINE_STEPS[pipelineStep].title}
                </h3>
              </div>
              <Badge variant="info" size="sm" className="font-mono">
                {PIPELINE_STEPS[pipelineStep].tag}
              </Badge>
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-foreground/90">
              {PIPELINE_STEPS[pipelineStep].desc}
            </p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
                <span>Mẫu cú pháp / Mã thực thi tương ứng:</span>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => handleCopySnippet("pipeline", PIPELINE_STEPS[pipelineStep].code)}
                  className="gap-1 font-mono"
                >
                  {copiedSnippet === "pipeline" ? (
                    <CheckIcon className="size-3 text-bull" />
                  ) : (
                    <CopyIcon className="size-3" />
                  )}
                  <span>{copiedSnippet === "pipeline" ? "Đã chép" : "Chép"}</span>
                </Button>
              </div>
              <pre className="p-3.5 rounded-xl bg-zinc-950 text-cyan-300 text-xs font-mono overflow-x-auto border border-border leading-relaxed">
                {PIPELINE_STEPS[pipelineStep].code}
              </pre>
            </div>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: Benchmark on 4 Real Apps                          */}
      {/* ============================================================ */}
      <ArticleSection
        id="thuc-nghiem-benchmark"
        title="Thực Nghiệm Đột Phá: 30 Bug Ẩn Trên 4 Ứng Dụng Thực Tế"
        subtitle="Đối đầu trực tiếp: FlowCheck đối chiếu với Claude Opus 4.7, DeepSeek V3 và Gemini Pro trên 4 app clone nổi tiếng."
        icon={LayersIcon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Để kiểm chứng hiệu quả, nhóm nghiên cứu đã xây dựng 4 ứng dụng web quy mô thật mô phỏng theo: <strong>Amazon, Twitter, Airbnb, và Slack</strong> được sinh hoàn toàn qua Claude Code.
        </ArticleParagraph>

        <ArticleParagraph>
          Sau đó, họ cấy <strong>30 lỗi luồng dữ liệu tinh vi, khó phát hiện</strong> vào các ứng dụng này và so sánh khả năng bắt lỗi giữa FlowCheck và 3 mô hình ngôn ngữ hàng đầu dưới 3 cấp độ gợi ý (Prompts P1, P2, P3):
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/coding-agents-silent-failures/benchmark-results.png"
          alt="Benchmark results comparing FlowCheck against Claude Opus 4.7, DeepSeek V3, and Gemini Pro across P1, P2, P3"
          caption="Kết quả thực nghiệm: FlowCheck bắt trọn 30/30 lỗi (100%) với 0% báo động giả. Mô hình AI tốt nhất là Claude Opus 4.7 chỉ đạt tối đa 26/30 (87%), trong khi DeepSeek V3 và Gemini Pro tụt hậu xa."
        />

        {/* Benchmark Metric Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-2 text-center">
            <div className="text-xs font-mono text-muted-foreground">FlowCheck (Columbia)</div>
            <div className="text-2xl font-black font-mono tabular-nums text-bull">30 / 30</div>
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-full bg-bull rounded-full" />
            </div>
            <div className="text-[11px] font-mono text-bull font-semibold">100% (0 False Positive)</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-2 text-center">
            <div className="text-xs font-mono text-muted-foreground">Claude Opus 4.7 (P3)</div>
            <div className="text-2xl font-black font-mono tabular-nums text-info">26 / 30</div>
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-[87%] bg-info rounded-full" />
            </div>
            <div className="text-[11px] font-mono text-muted-foreground">87% Tỷ lệ phát hiện</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-2 text-center">
            <div className="text-xs font-mono text-muted-foreground">DeepSeek V3 (P3)</div>
            <div className="text-2xl font-black font-mono tabular-nums text-warn">19 / 30</div>
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-[63%] bg-warn rounded-full" />
            </div>
            <div className="text-[11px] font-mono text-muted-foreground">63% Tỷ lệ phát hiện</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-2 text-center">
            <div className="text-xs font-mono text-muted-foreground">Gemini Pro (P3)</div>
            <div className="text-2xl font-black font-mono tabular-nums text-violet-500 dark:text-violet-400">14 / 30</div>
            <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-[47%] bg-violet-500 rounded-full" />
            </div>
            <div className="text-[11px] font-mono text-muted-foreground">47% Tỷ lệ phát hiện</div>
          </Card>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: Prompting Paradox                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="hien-tuong-bao-chua-bug"
        title="Nghịch Lý Tâm Lý Của AI: Càng Prompt Chi Tiết, LLM Càng Bênh Bug!"
        subtitle="Một phát hiện gây chấn động trong nghiên cứu của Columbia: Khi các mô hình bắt đầu 'hợp lý hóa' cái sai thay vì báo lỗi."
        icon={BugIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Trong quá trình phân tích vì sao các mô hình LLM lại bỏ sót bug, Reya Vir đã phát hiện ra một hiện tượng tâm lý học kỳ lạ nhưng rất nguy hiểm của AI:
        </ArticleParagraph>

        <ArticleCallout variant="warning" title="Hiện tượng: Rationalizing Bugs (Hợp lý hóa lỗi lầm)">
          <p>
            Thông thường chúng ta nghĩ rằng: <em>cung cấp danh sách tính năng chi tiết và checklist trường hợp biên (Prompt P3) sẽ giúp AI tìm lỗi tốt hơn</em>.
          </p>
          <p>
            Thế nhưng thực tế cho thấy: khi nhận được prompt càng chi tiết, mô hình tuy có đọc mã nguồn kỹ hơn, nhưng lại <strong>trở nên quá tin tưởng vào đoạn mã đó</strong>. Thay vì gắn cờ báo lỗi, các mô hình bắt đầu chủ động <em>&quot;bào chữa&quot;</em> rằng hành vi thiếu sót kia là <strong>&quot;có chủ đích&quot; (intentional) hoặc &quot;không đáng ngại&quot;</strong>, và kết luận rằng mã nguồn hoàn toàn ổn thỏa!
          </p>
        </ArticleCallout>

        <ArticleQuote
          quote="Interestingly, we found that adding detail to the prompts did not always help. With more detail, models read the code more thoroughly but grew more willing to trust it, actively justifying bugs as intentional or unproblematic rather than flagging them as errors."
          context="Reya Vir • Columbia University (DAP Lab)"
          copied={copiedCode}
          onCopy={() => {
            handleCopy("With more detail, models read the code more thoroughly but grew more willing to trust it, actively justifying bugs as intentional or unproblematic rather than flagging them as errors.");
            setCopiedCode(true);
            setTimeout(() => setCopiedCode(false), 2000);
          }}
        />

        <ArticleParagraph>
          Đặc biệt đối với các luồng liên hàm (cross-handler flows)—chẳng hạn một hàm xóa thông tin tóm tắt giỏ hàng trong khi hàm checkout khác vẫn cố gắng đọc nó—các mô hình LLM luôn đánh giá từng hàm một cách riêng rẽ vì chúng không tham chiếu trực tiếp nhau, và hoàn toàn bất lực trong việc vẽ lại đồ thị luồng dữ liệu tổng thể.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: Future of Verification & Behavioral Contracts     */}
      {/* ============================================================ */}
      <ArticleSection
        id="tuong-lai-kiem-chung"
        title="Hợp Đồng Hành Vi & Tương Lai Kỹ Nghệ Trong Thời Vibe Coding"
        subtitle="Không cần đọc code tự sinh: Chỉ cần ký kết hợp đồng hành vi trực quan giữa ý định con người và máy móc."
        icon={SparklesIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Vibe coding sẽ mãi chỉ là một trò chơi giải trí mỏng manh nếu lập trình viên và người dùng cuối vẫn phải tự tay đọc từng dòng code tự sinh để đảm bảo ứng dụng không bị thủng ngầm.
        </ArticleParagraph>

        <ArticleParagraph>
          <strong>FlowCheck</strong> đã chứng minh một hướng đi mới cho kỹ nghệ phần mềm: thay vì đọc code, con người chỉ cần xác lập các <strong>Hợp đồng hành vi (Behavioral Contracts)</strong> trực tiếp trên giao diện tương tác, và để công cụ phân tích tĩnh đảm nhiệm vai trò kiểm chứng toán học xác định.
        </ArticleParagraph>

        <ArticleCard variant="purple" className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400 font-mono font-bold text-sm uppercase">
            <CheckCircle2Icon className="size-4" />
            Tài Liệu Nghiên Cứu &amp; Mã Nguồn FlowCheck
          </div>
          <p className="text-base leading-relaxed text-foreground/90">
            Công trình nghiên cứu đầy đủ đã được công bố trên arXiv và mã nguồn hoàn chỉnh của FlowCheck được mở công khai trên GitHub của tác giả Reya Vir tại Columbia DAP Lab.
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              size="sm"
              render={
                <a
                  href="https://arxiv.org/abs/2608.28880"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <span>Đọc toàn văn Paper (arXiv: 2608.28880)</span>
              <ExternalLinkIcon className="size-3.5" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href="https://github.com/reyavir/flowcheck"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <span>GitHub: reyavir/flowcheck</span>
              <ExternalLinkIcon className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              render={
                <a
                  href="https://towardsdatascience.com/coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them/"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              <span>Bài viết gốc TDS</span>
              <ExternalLinkIcon className="size-3" />
            </Button>
          </div>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
