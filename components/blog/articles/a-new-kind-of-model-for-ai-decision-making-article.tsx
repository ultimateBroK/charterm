"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  CpuIcon,
  LayersIcon,
  BrainIcon,
  CheckCircle2Icon,
  GaugeIcon,
  TrendingUpIcon,
  CoinsIcon,
  ZapIcon,
  SlidersIcon,
  ExternalLinkIcon,
  CopyIcon,
  CheckIcon,
  HelpCircleIcon,
  RotateCcwIcon,
  SplitIcon,
  ScaleIcon,
  Code2Icon,
  ChevronRightIcon,
  ArrowRightIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  { id: "system-one-vs-llm", label: "System One Khác Gì Với LLMs?", icon: BrainIcon, cat: "Kiến trúc", badge: "01" },
  { id: "cau-truc-primitive", label: "Cấu Trúc State & 3 Primitives", icon: CpuIcon, cat: "Cơ chế", badge: "02" },
  { id: "thuc-nghiem-banking77", label: "Thực Nghiệm Dataset Banking77", icon: Code2Icon, cat: "Thực nghiệm", badge: "03" },
  { id: "so-sanh-hieu-nang", label: "Độ Chính Xác, Tốc Độ & Chi Phí", icon: GaugeIcon, cat: "Hiệu năng", badge: "04" },
  { id: "hieu-chuan-xac-suat", label: "Hiệu Chuẩn Xác Suất & Giảm 7 Class", icon: TrendingUpIcon, cat: "Phân tích", badge: "05" },
  { id: "tong-ket-ung-dung", label: "Định Tuyến Thông Minh & Kết Luận", icon: SparklesIcon, cat: "Ứng dụng", badge: "06" },
];

/* ------------------------------------------------------------------ */
/* Interactive Primitives Data                                        */
/* ------------------------------------------------------------------ */

type PrimitiveType = "choice" | "score" | "noul";

const PRIMITIVES_DATA = {
  choice: {
    name: "Choice",
    vietnameseName: "Lựa chọn Đa lớp",
    purpose: "Dùng khi câu trả lời bắt buộc phải là một trong các nhãn danh mục xác định từ trước.",
    exampleQuestion: "Yêu cầu của khách hàng thuộc về chủ đề nào: Giao hàng, Thanh toán, hay Đăng nhập tài khoản?",
    inputCode: `{
  "state": "Tôi muốn đổi mã PIN của thẻ ATM thì làm thế nào?",
  "questions": {
    "topic": {
      "type": "choice",
      "instructions": "Phân loại yêu cầu hỗ trợ vào danh mục thích hợp nhất.",
      "criteria": {
        "delivery": null,
        "billing": null,
        "account_access": null,
        "card_management": null
      }
    }
  }
}`,
    outputCode: `{
  "answers": {
    "topic": {
      "type": "choice",
      "choice": "card_management",
      "confidence": 0.985,
      "probabilities": {
        "delivery": 0.001,
        "billing": 0.004,
        "account_access": 0.010,
        "card_management": 0.985
      }
    }
  }
}`,
    highlight: "Trả về phân phối xác suất tuyệt đối cho từng danh mục, giúp lọc ra các trường hợp mập mờ.",
  },
  score: {
    name: "Score",
    vietnameseName: "Thang đo Thứ tự",
    purpose: "Dùng khi câu trả lời nằm trên một trục thứ tự (ordinal scale) như cảm xúc hoặc mức độ nghiêm trọng.",
    exampleQuestion: "Cảm xúc của khách hàng trong tin nhắn này là gì: Tiêu cực (-1), Trung tính (0), hay Tích cực (+1)?",
    inputCode: `{
  "state": "App liên tục bị crash khi tôi bấm vào mục chuyển khoản, cực kỳ bực mình!",
  "questions": {
    "sentiment": {
      "type": "score",
      "instructions": "Đánh giá sắc thái cảm xúc của người dùng.",
      "scale": ["very_negative", "negative", "neutral", "positive", "very_positive"]
    }
  }
}`,
    outputCode: `{
  "answers": {
    "sentiment": {
      "type": "score",
      "choice": "very_negative",
      "confidence": 0.942,
      "probabilities": {
        "very_negative": 0.942,
        "negative": 0.055,
        "neutral": 0.003,
        "positive": 0.000,
        "very_positive": 0.000
      }
    }
  }
}`,
    highlight: "Cho phép tính kỳ vọng toán học (expected score) thay vì chỉ lấy một nhãn rời rạc.",
  },
  noul: {
    name: "Noul",
    vietnameseName: "Nhị phân Đúng/Sai (Yes/No)",
    purpose: "Dùng cho các câu hỏi logic nhị phân có/không hoặc điều kiện kích hoạt hành động.",
    exampleQuestion: "Vấn đề của khách hàng đã được hỗ trợ viên giải quyết xong trong hội thoại chưa?",
    inputCode: `{
  "state": [
    "Khách: Tôi không nhận được mã OTP.",
    "Bot: Tôi vừa gửi lại mã mới qua SMS cho bạn.",
    "Khách: Cảm ơn, tôi đã nhập được rồi!"
  ],
  "questions": {
    "resolved": {
      "type": "noul",
      "instructions": "Xác định xem vấn đề đã được giải quyết hoàn tất chưa."
    }
  }
}`,
    outputCode: `{
  "answers": {
    "resolved": {
      "type": "noul",
      "choice": true,
      "confidence": 0.992,
      "probabilities": {
        "true": 0.992,
        "false": 0.008
      }
    }
  }
}`,
    highlight: "Lý tưởng cho các chốt chặn kiểm duyệt (guardrails), gating logic cho workflow AI Agent.",
  },
};

export function NewKindOfModelArticle() {
  const [selectedPrimitive, setSelectedPrimitive] = useState<PrimitiveType>("choice");
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.85);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Simulated metrics based on confidence threshold
  const automatedPercent = Math.round(Math.max(40, 100 - (1 - confidenceThreshold) * 200));
  const humanEscalationPercent = 100 - automatedPercent;
  const estimatedAccuracy = (80 + (confidenceThreshold - 0.5) * 35).toFixed(1);
  const speedGain = (automatedPercent * 2 + humanEscalationPercent * 1) / 100;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="blue"
      topicLabel="Mô Hình & Kiến Trúc AI"
      readTime="8 phút đọc"
      autoNumber={true}
    >
      {/* ============================================================ */}
      {/* SECTION 1: System One vs LLMs                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="system-one-vs-llm"
        title="Mô Hình System One Khác Gì Với LLMs Truyền Thống?"
        subtitle="Khi mục tiêu không phải là viết văn hoa mỹ, mà là ra quyết định dứt khoát kèm xác suất được hiệu chuẩn chuẩn xác."
        icon={BrainIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Gần đây, công ty khởi nghiệp <strong>TypeSafe.AI</strong> đã công bố mô hình đầu tay mang tên <strong>Jev</strong>. Họ tuyên bố đây là mô hình đầu tiên của một chủng loại hoàn toàn mới—gọi là <strong>System One model</strong>—với cơ chế vận hành khác biệt căn bản so với các Mô hình Ngôn ngữ Lớn (LLMs) mà cộng đồng công nghệ đang hò reo và sử dụng suốt những năm qua.
        </ArticleParagraph>

        <ArticleParagraph>
          Mô hình mới này được thiết kế chuyên biệt cho các tác vụ hàng ngày của doanh nghiệp: <em>phân loại ý định khách hàng (intent classification), gán nhãn phản hồi NPS, trích xuất cấu trúc dữ liệu, và đặc biệt là bài toán LLM-as-a-judge (dùng AI để chấm điểm AI khác)</em>. Chuyên gia dữ liệu <strong>Mariya Mansurova</strong> (Towards Data Science) đã đưa mô hình này lên bàn cân thử nghiệm thực tế.
        </ArticleParagraph>

        {/* Paradigm Comparison Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-5">
          <ArticleCard variant="purple" className="space-y-3">
            <div className="flex items-center gap-2 text-purple-400 font-mono font-bold text-sm uppercase">
              <span className="size-2 rounded-full bg-purple-400 animate-pulse" />
              LLMs Truyền Thống (Generative AI)
            </div>
            <div className="text-base font-bold text-foreground">Next-Token Prediction & RLHF</div>
            <p className="text-sm text-foreground/80 leading-relaxed">
              Huấn luyện để đoán từ tiếp theo và sinh văn bản tự do dạng dài. Giai đoạn hậu huấn luyện dùng <strong>RLHF</strong> (Reinforcement Learning from Human Feedback) để làm hài lòng người dùng—dễ dẫn đến tật &quot;nịnh hót&quot; (sycophancy) và ảo giác nghe rất thuyết phục. Rất giỏi trò chuyện, nhưng kém tin cậy khi ra quyết định kinh doanh nhị phân.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue" className="space-y-3">
            <div className="flex items-center gap-2 text-blue-400 font-mono font-bold text-sm uppercase">
              <span className="size-2 rounded-full bg-blue-400 animate-pulse" />
              System One Models (TypeSafe Jev)
            </div>
            <div className="text-base font-bold text-foreground">State Evaluation & RLCD</div>
            <p className="text-sm text-foreground/80 leading-relaxed">
              Không sinh từ ngữ tự do. Mô hình nhận vào một trạng thái (State) và đánh giá để trả về <strong>cấu trúc quyết định dứt khoát kèm xác suất</strong>. Hậu huấn luyện bằng <strong>RLCD</strong> (Reinforcement Learning for Calibrated Decisions), rèn luyện để chỉ số tin cậy (confidence) phản ánh chính xác xác suất đúng thực tế.
            </p>
          </ArticleCard>
        </div>

        <ArticleQuote
          quote="LLMs are mostly post-trained with RLHF, which teaches them to align with human preferences. But this can also lead to sycophancy and confident-sounding hallucinations. For Jev, TypeSafe uses RLCD, which trains the model to return both decisions and calibrated probabilities."
          context="Mariya Mansurova • Towards Data Science"
          copied={copiedText === "rlcd-quote"}
          onCopy={() => handleCopy("For Jev, TypeSafe uses RLCD (Reinforcement Learning for Calibrated Decisions), which trains the model to return both decisions and calibrated probabilities.")}
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: State & Primitives                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="cau-truc-primitive"
        title="Cấu Trúc State & 3 Primitives Ra Quyết Định"
        subtitle="Ngôn ngữ giao tiếp có cấu trúc: Khi đầu vào là State và đầu ra là phân phối xác suất toán học."
        icon={CpuIcon}
        themeColor="indigo"
      >
        <ArticleParagraph>
          Đầu vào của mô hình System One được gọi là <strong>State</strong> (Trạng thái). State định nghĩa toàn bộ ngữ cảnh bạn muốn cung cấp cho mô hình cùng câu hỏi cần giải đáp. State có thể là một chuỗi văn bản đơn lẻ, một object JSON có cấu trúc rõ ràng, hoặc một mảng các lượt tin nhắn trong lịch sử hội thoại.
        </ArticleParagraph>

        <ArticleParagraph>
          Vì System One không sinh văn bản tùy ý, bạn phải chỉ định dạng thức của câu trả lời thông qua 1 trong 3 <strong>Primitives (Nguyên thủy)</strong>:
        </ArticleParagraph>

        {/* Interactive Primitive Switcher */}
        <div className="space-y-4 my-5">
          <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-muted/60 border border-border">
            {(["choice", "score", "noul"] as PrimitiveType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setSelectedPrimitive(type)}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2",
                  selectedPrimitive === type
                    ? "bg-blue-600 text-white shadow-xs font-mono"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/60"
                )}
              >
                <span>{PRIMITIVES_DATA[type].name}</span>
                <span className="text-[10px] opacity-75">({PRIMITIVES_DATA[type].vietnameseName})</span>
              </button>
            ))}
          </div>

          <Card className="p-5 sm:p-6 rounded-2xl border-border bg-card/90 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Primitive: <span className="font-mono text-blue-500">{PRIMITIVES_DATA[selectedPrimitive].name}</span> — {PRIMITIVES_DATA[selectedPrimitive].vietnameseName}
                </h3>
                <p className="text-xs text-muted-foreground pt-0.5">
                  {PRIMITIVES_DATA[selectedPrimitive].purpose}
                </p>
              </div>
              <Badge variant="outline" className="text-xs font-mono border-blue-500/30 text-blue-400">
                System One Primitive
              </Badge>
            </div>

            <div className="p-3 rounded-lg bg-muted/50 border border-border text-xs text-foreground/85 font-medium">
              <strong>Ví dụ câu hỏi: </strong>{PRIMITIVES_DATA[selectedPrimitive].exampleQuestion}
            </div>

            {/* Code Viewer: Input State vs Output Json */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-muted-foreground flex items-center justify-between">
                  <span>Input Request (State + Questions)</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2 text-muted-foreground"
                    onClick={() => handleCopy(PRIMITIVES_DATA[selectedPrimitive].inputCode)}
                  >
                    <CopyIcon className="size-3 mr-1" /> Copy
                  </Button>
                </div>
                <pre className="p-3.5 rounded-xl bg-zinc-950 text-zinc-200 text-xs font-mono overflow-x-auto border border-zinc-800 leading-relaxed max-h-72">
                  {PRIMITIVES_DATA[selectedPrimitive].inputCode}
                </pre>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-mono text-muted-foreground flex items-center justify-between">
                  <span>Output Response (Decision + Probabilities)</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2 text-muted-foreground"
                    onClick={() => handleCopy(PRIMITIVES_DATA[selectedPrimitive].outputCode)}
                  >
                    <CopyIcon className="size-3 mr-1" /> Copy
                  </Button>
                </div>
                <pre className="p-3.5 rounded-xl bg-zinc-950 text-emerald-400 text-xs font-mono overflow-x-auto border border-zinc-800 leading-relaxed max-h-72">
                  {PRIMITIVES_DATA[selectedPrimitive].outputCode}
                </pre>
              </div>
            </div>

            <div className="text-xs text-blue-400/90 font-mono bg-blue-500/10 p-2.5 rounded-lg border border-blue-500/20">
              💡 {PRIMITIVES_DATA[selectedPrimitive].highlight}
            </div>
          </Card>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: Banking77 Experiment                              */}
      {/* ============================================================ */}
      <ArticleSection
        id="thuc-nghiem-banking77"
        title="Thực Nghiệm Thực Chiến Với Dataset Banking77"
        subtitle="Thử thách cam go: 77 nhãn ý định dịch vụ ngân hàng trực tuyến được phát hành bởi PolyAI."
        icon={Code2Icon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Để kiểm chứng các tuyên bố của TypeSafe (quảng bá rằng Jev nhanh gấp <strong>193.6 lần</strong>, rẻ hơn <strong>444.6 lần</strong> và ít ảo giác hơn), tác giả đã chọn tập dữ liệu nguồn mở <strong>Banking77</strong> của PolyAI.
        </ArticleParagraph>

        <ArticleParagraph>
          Đây là bài toán phân loại cực kỳ thách thức: <strong>77 lớp ý định khác nhau</strong> (ví dụ: <em>card_linking, declined_transfer, pending_cash_withdrawal, fee_inquiry...</em>).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/banking77-sample.png"
          alt="Sample data from Banking77 dataset"
          caption="Mẫu dữ liệu từ tập Banking77: Các tin nhắn thực tế của người dùng với sự phân hóa tinh tế giữa 77 ý định ngân hàng."
        />

        <ArticleCallout variant="info" title="Thiết lập thử nghiệm công bằng giữa Jev và OpenAI">
          <p>
            Để so sánh sòng phẳng, tác giả so sánh Jev với hai mô hình tiên tiến của OpenAI: <strong>Terra</strong> và <strong>Luna</strong>.
            Cả hai mô hình OpenAI đều được ràng buộc định dạng JSON Schema nghiêm ngặt (<code>response_format strict: True</code>) để bắt buộc chỉ được phép trả về đúng 1 trong 77 nhãn có sẵn.
          </p>
          <p className="text-xs font-mono text-muted-foreground pt-1">
            Điểm yếu của OpenAI: API Structured Outputs hiện không hỗ trợ log probabilities chuẩn xác, nên không thể trích xuất trực tiếp confidence score như Jev.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: Performance Comparison                           */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-hieu-nang"
        title="So Sánh Trực Diện: Độ Chính Xác, Tốc Độ & Chi Phí Token"
        subtitle="Con số không biết nói dối: Jev vượt trội về tốc độ nhưng tụt lại về độ chính xác trên không gian 77 nhãn."
        icon={GaugeIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Kết quả thực nghiệm trên tập Banking77 đem lại bức tranh nhiều chiều, khác biệt đáng kể so với những con số hào nhoáng trên trang chủ quảng cáo:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/accuracy-comparison.png"
          alt="Accuracy comparison between Jev, Terra, and Luna on Banking77"
          caption="So sánh độ chính xác: Jev đạt 79.0%, kém hơn đáng kể so với Terra (83.9%) và Luna (86.2%) với p-value có ý nghĩa thống kê."
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-4">
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1 text-center">
            <div className="text-xs font-mono text-muted-foreground">Jev (TypeSafe)</div>
            <div className="text-2xl font-extrabold text-blue-500">79.0%</div>
            <div className="text-[11px] text-muted-foreground">Accuracy trên 77 class</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1 text-center">
            <div className="text-xs font-mono text-muted-foreground">OpenAI Terra</div>
            <div className="text-2xl font-extrabold text-purple-500">83.9%</div>
            <div className="text-[11px] text-muted-foreground">Accuracy trên 77 class</div>
          </Card>
          <Card className="p-4 rounded-xl border-border bg-card/70 space-y-1 text-center">
            <div className="text-xs font-mono text-muted-foreground">OpenAI Luna</div>
            <div className="text-2xl font-extrabold text-emerald-500">86.2%</div>
            <div className="text-[11px] text-muted-foreground">Accuracy trên 77 class</div>
          </Card>
        </div>

        <ArticleParagraph>
          Tuy nhiên, khi xét về <strong>tốc độ xử lý (latency)</strong>, Jev đã chứng minh sức mạnh áp đảo của kiến trúc System One:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/speed-comparison.png"
          alt="Latency / Speed comparison"
          caption="So sánh độ trễ: Jev nhanh gần gấp 2 lần so với các mô hình OpenAI (~0.65s so với ~1.2s)."
        />

        <ArticleParagraph>
          Về khía cạnh <strong>chi phí và số lượng token</strong>, có một nghịch lý bất ngờ nảy sinh:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/token-usage.png"
          alt="Token usage comparison"
          caption="Tiêu thụ Token: Jev sử dụng gấp đôi input token và gấp 40 lần output token do phải serialize toàn bộ danh sách xác suất của 77 class."
        />

        <ArticleCallout variant="warning" title="Sự thật về bài toán chi phí Token">
          <p>
            Do Jev trả về phân phối xác suất cho toàn bộ 77 intent, số lượng output token phình to gấp <strong>40 lần</strong> so với OpenAI (vốn chỉ sinh đúng 1 nhãn kết quả). Dù đơn giá per-token của TypeSafe rẻ hơn, nhưng tổng hóa đơn cuối cùng cho use-case 77 class này không hề rẻ hơn Luna như kỳ vọng tiếp thị.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: Confidence Calibration & Reduced Classes          */}
      {/* ============================================================ */}
      <ArticleSection
        id="hieu-chuan-xac-suat"
        title="Hiệu Chuẩn Xác Suất (Confidence Calibration) & Bước Đột Phá Khi Giảm 7 Class"
        subtitle="Vũ khí sát thủ của RLCD: Xác suất không phải con số ảo, mà là la bàn định hướng cho hệ thống phân tầng."
        icon={TrendingUpIcon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Điểm sáng chói lọi nhất của Jev không nằm ở độ chính xác tổng thể, mà nằm ở <strong>khả năng hiệu chuẩn độ tin cậy (Confidence Calibration)</strong>:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/confidence-calibration.png"
          alt="Confidence Calibration curve for Jev"
          caption="Đường cong hiệu chuẩn: Độ chính xác thực tế tăng đơn điệu tuyệt đối theo từng nấc điểm tin cậy (confidence buckets). Khi mô hình báo tự tin >90%, độ chính xác đạt gần 100%!"
        />

        <ArticleParagraph>
          Tác giả tiếp tục tiến hành một thí nghiệm sâu hơn: <em>Tại sao Jev lại thua kém OpenAI về độ chính xác trên tập dữ liệu này?</em> Nguyên nhân chính là không gian 77 nhãn quá rộng. Khi rút gọn bài toán xuống còn <strong>7 lớp ý định cốt lõi</strong>, kết quả thay đổi ngoạn mục:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/a-new-kind-of-model-for-ai-decision-making/reduced-classes-accuracy.png"
          alt="Accuracy comparison on reduced 7 classes"
          caption="Khi giảm xuống 7 nhãn: Độ chính xác của Jev vọt lên ~95%, sánh ngang hoàn toàn với OpenAI Terra và Luna!"
        />

        <ArticleCallout variant="success" title="Phát hiện then chốt">
          <p>
            Khi số lượng lựa chọn ở mức hợp lý (dưới 10-15 nhãn), Jev có độ chính xác hoàn toàn ngang ngửa các LLMs hàng đầu, trong khi tốc độ nhanh gấp đôi và sở hữu khả năng tự đánh giá mức độ tin cậy của chính mình một cách trung thực.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: Smart Routing & Conclusion                        */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-ket-ung-dung"
        title="Mô Hình Định Tuyến Thông Minh & Kết Luận Thực Tiễn"
        subtitle="Kiến trúc hỗn hợp (Hybrid Architecture): Dùng System One để gác cổng và chỉ chuyển lên Frontier LLMs khi cần thiết."
        icon={SparklesIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Độ tin cậy được hiệu chuẩn tốt chính là chiếc chìa khóa mở ra kiến trúc <strong>Smart Routing (Định Tuyến Thông Minh)</strong> cho các ứng dụng AI doanh nghiệp:
        </ArticleParagraph>

        {/* Interactive Smart Routing Simulator */}
        <div className="space-y-4 my-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <SlidersIcon className="size-3.5 text-blue-500" />
              Mô Phỏng Kiến Trúc Định Tuyến Phân Tầng (Smart Routing)
            </span>
            <Badge variant="outline" className="text-xs font-mono border-blue-500/30 text-blue-400">
              Interactive Simulator
            </Badge>
          </div>

          <Card className="p-5 sm:p-6 rounded-2xl border-border bg-card/90 space-y-5 shadow-sm">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="font-semibold text-foreground">Ngưỡng tự tin kích hoạt tự động (Confidence Threshold):</span>
                <span className="font-mono font-bold text-blue-500 text-base">{(confidenceThreshold * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="0.95"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(Number.parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                <span>50% (Chấp nhận rủi ro)</span>
                <span>85% (Cân bằng chuẩn)</span>
                <span>95% (Cực kỳ thận trọng)</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-500/30 space-y-1">
                <div className="text-[11px] font-mono uppercase text-blue-600 dark:text-blue-400 font-bold">Xử lý tự động qua Jev</div>
                <div className="text-2xl font-black text-foreground">{automatedPercent}%</div>
                <div className="text-xs text-muted-foreground">Tốc độ ~0.6s • Chi phí thấp</div>
              </div>

              <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-500/30 space-y-1">
                <div className="text-[11px] font-mono uppercase text-purple-600 dark:text-purple-400 font-bold">Chuyển tiếp Frontier LLM/Human</div>
                <div className="text-2xl font-black text-foreground">{humanEscalationPercent}%</div>
                <div className="text-xs text-muted-foreground">Trường hợp mơ hồ • Độ an toàn tối đa</div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-500/30 space-y-1">
                <div className="text-[11px] font-mono uppercase text-emerald-600 dark:text-emerald-400 font-bold">Gia tốc toàn hệ thống</div>
                <div className="text-2xl font-black text-foreground">{speedGain.toFixed(1)}x</div>
                <div className="text-xs text-muted-foreground">Tối ưu chi phí & tài nguyên</div>
              </div>
            </div>

            <div className="text-xs text-foreground/80 leading-relaxed bg-muted/40 p-3 rounded-lg border border-border">
              <strong>Kịch bản: </strong>Nếu người dùng hỏi một câu rõ ràng (&gt;{Math.round(confidenceThreshold * 100)}%), Jev tự động ra quyết định gửi câu trả lời ngay lập tức. Nếu người dùng hỏi câu trúc trắc, khó hiểu, xác suất bị phân mảnh, hệ thống tự động đẩy về cho hỗ trợ viên con người hoặc gọi GPT-4o / Claude 3.5 Sonnet.
            </div>
          </Card>
        </div>

        <ArticleCard variant="default" className="p-6 space-y-4">
          <div className="text-sm font-mono font-bold uppercase tracking-wider text-blue-500 flex items-center gap-2">
            <CheckCircle2Icon className="size-4" />
            Tổng Kết Từ Mariya Mansurova
          </div>
          <p className="text-base leading-relaxed text-foreground/90">
            Hướng đi của các mô hình System One như TypeSafe Jev là một bước phát triển rất đáng hoan nghênh. Chúng giải quyết trúng nhu cầu của các tác vụ đánh giá (LLM-as-a-judge), định tuyến tin nhắn, và phân loại dữ liệu nơi mà <em>sự dài dòng của LLMs trở thành gánh nặng lãng phí</em>.
          </p>
          <p className="text-base leading-relaxed text-foreground/90">
            Dù vậy, các con số quảng cáo thần kỳ (nhanh hơn 100x, rẻ hơn 400x) cần được nhìn nhận tỉnh táo: lợi ích thực tế sẽ phụ thuộc rất lớn vào số lượng class và bản chất của từng bài toán cụ thể.
          </p>
          <div className="pt-2 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
            <span>Mã nguồn thử nghiệm được công khai trên GitHub của tác giả.</span>
            <a
              href="https://towardsdatascience.com/a-new-kind-of-model-for-ai-decision-making/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-500 hover:underline font-bold"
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
