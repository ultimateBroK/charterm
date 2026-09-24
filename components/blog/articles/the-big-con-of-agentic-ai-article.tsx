"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  BrainIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  LayersIcon,
  GlobeIcon,
  CompassIcon,
  Building2Icon,
  UserCheckIcon,
  BookOpenIcon,
  ExternalLinkIcon,
  FlameIcon,
  CheckCircle2Icon,
  XCircleIcon,
  RotateCcwIcon,
  ScaleIcon,
  SparklesIcon,
  TrendingDownIcon,
  DollarSignIcon,
  CpuIcon,
  ShieldCheckIcon,
  ZapIcon,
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
  { id: "cu-lua-nguyen-ban", label: "Cú Lừa Nguyên Bản: 'Chèo Ít Đi, Lái Nhiều Hơn'", icon: LayersIcon, cat: "Lịch sử & Cấu trúc", badge: "01" },
  { id: "cu-lua-the-he-moi", label: "Cú Lừa Agentic AI: Centaur vs Reverse Centaur", icon: CpuIcon, cat: "Hiện tượng", badge: "02" },
  { id: "cai-gia-ca-nhan", label: "Cái Giá Cá Nhân: Nợ Nhận Thức & Thích Nghi Thụ Hưởng", icon: BrainIcon, cat: "Tâm lý học", badge: "03" },
  { id: "cai-gia-to-chuc", label: "Cái Giá Tổ Chức: Bão Chi Phí, Tokenmaxxing & Thuế Giám Sát", icon: Building2Icon, cat: "Kinh tế học", badge: "04" },
  { id: "cai-gia-xa-hoi", label: "Cái Giá Xã Hội: 'Bể Chứa Trách Nhiệm' & Cú Sốc Địa Chính Trị", icon: GlobeIcon, cat: "Địa chính trị", badge: "05" },
  { id: "con-duong-thu-ba", label: "Hai Ngõ Cụt & Con Đường Thứ Ba: Phục Hồi Quyền Tự Chủ", icon: CompassIcon, cat: "Giải pháp", badge: "06" },
];

/* ------------------------------------------------------------------ */
/* Interactive Audit Tool: Cognitive Dependency & Recovery Calculator */
/* ------------------------------------------------------------------ */

type DependencyLevel = "low" | "medium" | "high" | "critical";

interface AuditQuestion {
  id: number;
  question: string;
  subtext: string;
  weight: number;
}

const AUDIT_QUESTIONS: AuditQuestion[] = [
  {
    id: 1,
    question: "Bạn có phác thảo logic hoặc tự suy nghĩ cấu trúc trên giấy/đầu trước khi gõ lệnh prompt?",
    subtext: "Theo nguyên tắc 'Doing the thinking first' tại Imperial College London",
    weight: 25,
  },
  {
    id: 2,
    question: "Tần suất can thiệp và ghi đè (Override Frequency): Bạn có chủ động sửa đổi cấu trúc mã/văn bản do AI sinh ra?",
    subtext: "Nghiên cứu APA: Tần suất can thiệp tỷ lệ thuận trực tiếp với năng lực tự chủ tư duy",
    weight: 25,
  },
  {
    id: 3,
    question: "Nếu toàn bộ trợ lý AI ngừng hoạt động trong 48 giờ, bạn có tự tin hoàn thành công việc cốt lõi?",
    subtext: "Kiểm tra sự suy giảm trí nhớ thao tác và hội chứng sợ 'trang giấy trắng'",
    weight: 25,
  },
  {
    id: 4,
    question: "Bạn dùng AI như một đối tác phản biện ('Sparring Partner') thay vì máy làm hộ?",
    subtext: "Yêu cầu AI tìm lỗ hổng trong lập luận của bạn thay vì viết hộ toàn bộ lập luận",
    weight: 25,
  },
];

export function TheBigConOfAgenticAiArticle() {
  const [answers, setAnswers] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: false,
    4: true,
  });

  const toggleAnswer = (id: number) => {
    setAnswers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const score = Object.entries(answers).reduce((acc, [id, val]) => {
    const q = AUDIT_QUESTIONS.find((item) => item.id === Number(id));
    return acc + (val ? (q?.weight || 0) : 0);
  }, 0);

  let statusLevel: DependencyLevel = "medium";
  let statusTitle = "Mức Độ Phụ Thuộc Trung Bình — Có Nguy Cơ Nợ Nhận Thức";
  let statusColor = "text-amber-400 border-amber-500/30 bg-amber-500/10";
  let statusDesc =
    "Bạn vẫn giữ được tư duy phản biện trong một số tác vụ, nhưng đang bắt đầu xuất hiện triệu chứng 'thích nghi thụ hưởng' (hedonic adaptation). Khi gặp bài toán phức tạp, xu hướng ỷ lại vào phương án ăn sẵn có thể làm xói mòn dần năng lực bẻ lái của bạn.";

  if (score >= 75) {
    statusLevel = "low";
    statusTitle = "Thế Chủ Động Tự Chủ (Centaur Đích Thực) — Giữ Vững Cơ Bắp Tư Duy";
    statusColor = "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
    statusDesc =
      "Bạn đang kiểm soát công cụ thay vì để công cụ dẫn dắt. Bạn giữ lại 'sự vật lộn hiệu quả' (productive struggle) để duy trì các khớp nối thần kinh và sự thấu suốt bản chất vấn đề.";
  } else if (score <= 25) {
    statusLevel = "critical";
    statusTitle = "Báo Động Đỏ: Hội Chứng Nhân Mã Ngược (Reverse Centaur) & Mất Kỹ Năng";
    statusColor = "text-rose-400 border-rose-500/30 bg-rose-500/10";
    statusDesc =
      "Bạn đã bước qua ranh giới ủy thác nguy hiểm: Bạn không còn đủ tri thức nội tại để đánh giá liệu câu trả lời của AI có hoàn toàn chính xác và an toàn. Năng lực làm việc độc lập đang bị suy thoái nghiêm trọng.";
  }

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Agentic AI & Triết học Công nghệ"
    >
      {/* ============================================================ */}
      {/* HERO INTRODUCTION & IMPERIAL COLLEGE 2009                     */}
      {/* ============================================================ */}
      <div className="space-y-6">
        <ArticleParagraph>
          Đọc qua làn sóng bài viết, quan điểm và dự báo mới nhất từ các nhà tư vấn và các nhà cung cấp AI — tất cả đều tự tin dự đoán về một tương lai nơi <strong>Agentic AI</strong> sẽ sớm tiếp quản hoàn toàn công việc của con người — tôi bất chợt nhớ lại năm đầu tiên của mình tại Đại học Hoàng gia London (<em>Imperial College London</em>) vào năm 2009.
        </ArticleParagraph>

        <ArticleParagraph>
          Giảng viên môn nhập môn lập trình của chúng tôi khi đó thường dặn sinh viên: <strong>Hãy phác thảo giải pháp cho các bài tập lớn bằng bút và giấy trước khi ngồi vào gõ mã trên máy tính.</strong> Lý do rất mộc mạc: Quá trình viết và vẽ tay chậm rãi, có chủ đích đó giúp ta thiết lập một sự thấu hiểu sâu sắc hơn đối với vấn đề và dẫn tới những giải pháp tối ưu hơn nhiều.
        </ArticleParagraph>

        {/* Cover Image with caption */}
        <ArticleImage
          src="/images/blog/the-big-con-of-agentic-ai/cover.jpg"
          alt="The Big Con of Agentic AI - Gerd Altmann Pixabay"
          caption="Ảo tưởng về sự ủy thác tuyệt đối: Khi sự bóng bẩy bên ngoài che lấp đi sự rỗng ruột trong năng lực tư duy nội tại. Ảnh: Gerd Altmann từ Pixabay."
        />

        <ArticleParagraph>
          Hôm nay, lời khuyên ấy có lẽ còn xác đáng hơn bất kỳ thời điểm nào trong lịch sử. Lời hứa hẹn đầy mê hoặc của AI đã cuốn hút cả các cá nhân, tổ chức lẫn chính phủ:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <Card className="p-4 bg-muted/30 border-border/70 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <SparklesIcon className="size-3.5" /> Cá Nhân (Sinh viên)
            </div>
            <p className="text-sm text-muted-foreground">
              Nộp một bài luận do AI tạo ra, <strong>đi đường tắt qua mọi sự vật lộn nhận thức</strong> — nơi duy nhất mà việc viết biến thành sự thấu hiểu thực sự.
            </p>
          </Card>

          <Card className="p-4 bg-muted/30 border-border/70 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
              <Building2Icon className="size-3.5" /> Tổ Chức (Doanh nghiệp)
            </div>
            <p className="text-sm text-muted-foreground">
              Sa thải nhân viên con người để thay bằng các AI agent, <strong>vứt bỏ vốn tri thức ngầm (tacit knowledge)</strong> và kinh nghiệm thể chế cần thiết để thẩm định kết quả của AI.
            </p>
          </Card>

          <Card className="p-4 bg-muted/30 border-border/70 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
              <ScaleIcon className="size-3.5" /> Xã Hội (Tòa án & Pháp luật)
            </div>
            <p className="text-sm text-muted-foreground">
              Bổ trợ các phán quyết tuyên án bằng <strong>điểm số rủi ro thuật toán mờ đục</strong> và tiềm ẩn thiên kiến sai lệch mang tính hệ thống.
            </p>
          </Card>
        </div>

        <ArticleParagraph>
          Bất kể động cơ trong mỗi trường hợp là gì, việc <strong>nhượng lại nhận thức, phán đoán và trách nhiệm giải trình cho AI</strong> đang dần trở thành lựa chọn mặc định theo thời gian. Sự phụ thuộc của chúng ta vào AI — và vào những thực thể nắm giữ hệ sinh thái đó — cắm rễ sâu và được bình thường hóa đến mức việc đảo ngược nó dường như không còn khả thi, thậm chí chẳng ai buồn nghĩ là cần thiết.
        </ArticleParagraph>

        <ArticleCallout variant="danger" title="Bản chất thực sự của 'Cú Lừa' (The Con)" icon={AlertTriangleIcon}>
          <div className="space-y-2">
            <p>
              Có một sự tương đồng kỳ lạ đến rợn ngực ở đây với <strong>ngành tư vấn quản trị (management consulting)</strong> — nơi đã biểu diễn một ngón nghề lừa tín nhiệm (<em>confidence trick / con</em>) y hệt suốt nhiều thập kỷ qua:
            </p>
            <p>
              Các nhà tư vấn thường xuyên đóng gói những phân tích chung chung vô thưởng vô phạt vào các bài thuyết trình bóng bẩy, đồng thời thể hiện một mức độ tự tin thái quá trong các khuyến nghị vượt xa bằng chứng xác thực bên dưới. Những tổ chức ủy thác toàn bộ cho tư vấn bên ngoài sẽ dần dần <strong>mất khả năng tự tư duy</strong>.
            </p>
            <p className="italic font-serif text-sm">
              &quot;Cả tư vấn lẫn AI đều có được quyền uy không phải nhờ tính đúng đắn được kiểm chứng, mà nhờ vào sự bất đối xứng giữa sự tự tin mà chúng đưa ra khuyến nghị và khả năng ngày càng teo tóp của khách hàng trong việc chất vấn chúng.&quot;
            </p>
          </div>
        </ArticleCallout>
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: THE ORIGINAL CON                                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="cu-lua-nguyen-ban"
        sectionBadge="01"
        title="Cú Lừa Nguyên Bản: 'Chèo Ít Đi, Lái Nhiều Hơn' & Lời Nguyền Mất Kỹ Năng"
        subtitle="Bài học đắt giá từ cuốn sách The Big Con của Mariana Mazzucato: Khi việc thuê ngoài làm rỗng ruột bộ não của tổ chức."
        icon={LayersIcon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Năm 2023, hai nhà kinh tế học Mariana Mazzucato và Rosie Collington đã xuất bản cuốn sách chấn động <em>The Big Con</em>, lập luận rằng sự hội tụ của cấu trúc khuyến khích kinh tế, sự bất đối xứng thông tin và áp lực thể chế đã cho phép ngành tư vấn quản trị trục lợi vượt xa giá trị thực mà nó tạo ra.
        </ArticleParagraph>

        <ArticleParagraph>
          Tại sao những khách hàng lão luyện không đơn giản là ngừng thuê những công ty đắt đỏ nhưng không đem lại kết quả? Câu trả lời là: <strong>Một khách hàng đã thuê ngoài (outsourced) một chức năng chiến lược suốt nhiều năm sẽ không còn sở hữu chuyên môn nội bộ để đánh giá xem lời khuyên mình nhận được có chuẩn xác hay không.</strong> Đây chính là động lực cấu trúc khiến mối quan hệ ký sinh đó tồn tại vĩnh viễn.
        </ArticleParagraph>

        <ArticleQuote
          quote="The less an organization rows, the less it learns, the less productive it becomes: the less it can steer."
          context="Mariana Mazzucato & Rosie Collington — The Big Con (2023)"
        />

        <ArticleParagraph>
          Cơ chế vận hành ở đây chính là mặt tối của hiện tượng mà các học giả quản trị gọi là <strong>&quot;Unlearning by not doing&quot; (Mất kỹ năng do không trực tiếp làm)</strong>:
        </ArticleParagraph>

        <div className="my-6 p-5 rounded-xl bg-card border border-border/80 space-y-3 font-mono text-xs sm:text-sm">
          <div className="flex items-center gap-3 text-muted-foreground">
            <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">1</span>
            <span>Tổ chức càng ít thực hiện chức năng nội bộ ➔ Càng ít biết cách làm.</span>
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">2</span>
            <span>Càng ít biết cách làm ➔ Càng phụ thuộc nặng nề vào sự trợ giúp từ bên ngoài.</span>
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">3</span>
            <span>Càng chi nhiều tiền thuê ngoài ➔ Càng không thể xây dựng tri thức nội tại để chấm dứt sự phụ thuộc đó.</span>
          </div>
        </div>

        <ArticleParagraph>
          Phong trào cải cách hành chính công từ thập niên 1980 tại phương Tây từng tung hô khẩu hiệu: <em>&quot;Lái nhiều hơn, chèo ít hơn&quot; (Steer more, row less)</em>. Nhưng Mazzucato đã vạch trần lý do tại sao phương châm đó sụp đổ: Đối với những chức năng sống còn, <strong>việc thực thi (doing) và việc định hướng (directing) không bao giờ có thể tách rời sạch sẽ</strong>. Một khi cơ bắp chèo thuyền bị teo tóp, bạn sẽ đánh mất luôn khả năng bẻ lái.
        </ArticleParagraph>

        <ArticleCallout variant="info" title="Cái bẫy của Lợi Thế So Sánh (Comparative Advantage)" icon={ScaleIcon}>
          <p className="text-sm">
            Trong một xã hội chuyên môn hóa, việc thuê thợ sửa ống nước hay thuê luật sư xử lý pháp lý là hoàn toàn hợp lý. Vấn đề chỉ nảy sinh khi lý thuyết lợi thế so sánh bị lạm dụng để cắt bỏ <strong>chính những công việc cốt lõi định hình nên danh tính và bản lĩnh của một thực thể</strong>:
          </p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-xs sm:text-sm text-foreground/90">
            <li>Một sinh viên thuê ngoài tư duy của mình.</li>
            <li>Một doanh nghiệp thuê ngoài chiến lược cạnh tranh của mình.</li>
            <li>Một chính phủ thuê ngoài quá trình hoạch định chính sách của mình.</li>
          </ul>
          <p className="text-sm mt-2">
            Với Agentic AI, sự nhượng bộ này còn đi xa hơn một bước: Quyền năng được trao cho một cỗ máy thuật toán hoàn toàn <strong>không có bất kỳ trách nhiệm giải trình thực chất nào</strong> với thực thể đang sử dụng nó.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: THE NEXT BIG CON - CENTAUR VS REVERSE CENTAUR     */}
      {/* ============================================================ */}
      <ArticleSection
        id="cu-lua-the-he-moi"
        sectionBadge="02"
        title="Cú Lừa Agentic AI: Centaur vs Reverse Centaur"
        subtitle="Khi những mức giá trợ giá ban đầu biến thành sự khóa chặt cấu trúc, và con người từ chủ nhân biến thành kẻ phục dịch máy tính."
        icon={CpuIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Câu chuyện AI những năm 2020 mang một sự tương đồng kỳ lạ với ngành tư vấn trước đây: <strong>Những thắng lợi sớm đầy hứa hẹn, việc ủy thác dần dần từng bước một nghe có vẻ rất kinh tế, và một sự phụ thuộc cấu trúc chỉ lộ diện khi chi phí để đảo ngược nó đã quá đắt đỏ.</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Hiện nay, các nhà cung cấp AI đang định giá dịch vụ <strong>thấp hơn rất nhiều so với chi phí vận hành thực tế</strong> nhằm giành thị phần và biện minh cho các mức định giá cổ phiếu tăng trưởng phi mã. Mô hình kinh tế ngắn hạn vì thế trông hấp dẫn một cách nhân tạo — hệt như cái cách mà các dịch vụ Cloud và SaaS thời kỳ đầu dùng giá trợ cấp để khóa sâu khách hàng vào hệ sinh thái của họ.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-6">
          <Card className="p-5 bg-gradient-to-br from-emerald-500/10 via-background to-card border-emerald-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-emerald-400">Mô hình lý tưởng</span>
              <Badge variant="outline" className="text-emerald-400 border-emerald-500/30">Centaur (Nhân Mã)</Badge>
            </div>
            <h4 className="text-lg font-bold text-foreground">Con người làm chủ công cụ</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Theo Cory Doctorow (<em>The Reverse Centaur&apos;s Guide to Life After AI</em>): Con người là người quyết định thời điểm và cách thức sử dụng AI như một đòn bẩy. Dùng AI làm đối tác phản biện (sparring partner) để mổ xẻ điểm yếu trong tư duy, tìm kiếm phản biện đối nghịch, trong khi con người vẫn nắm quyền định hướng và chịu trách nhiệm tối hậu.
            </p>
          </Card>

          <Card className="p-5 bg-gradient-to-br from-rose-500/10 via-background to-card border-rose-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-rose-400">Thực tế nghiệt ngã</span>
              <Badge variant="outline" className="text-rose-400 border-rose-500/30">Reverse Centaur (Nhân Mã Ngược)</Badge>
            </div>
            <h4 className="text-lg font-bold text-foreground">Con người phục dịch cho máy</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Khi sự ủy thác vượt qua ngưỡng tới hạn: Con người không còn đủ năng lực chuyên môn để chất vấn hay bác bỏ kết quả của AI. Con người bị hạ cấp xuống thành kẻ đi dọn rác, xác nhận biểu mẫu dưới áp lực thời gian, phục dịch cho tiến trình của thuật toán mà không hiểu toàn cảnh.
            </p>
          </Card>
        </div>

        <ArticleCallout variant="warning" title="Xung đột lợi ích có tính cấu trúc" icon={ShieldAlertIcon}>
          <p className="text-sm">
            Các công ty tư vấn khổng lồ từng khởi xướng làn sóng thuê ngoài lao động thập niên 90 nay lại đang kiếm những khoản thù lao kếch xù với vai trò cố vấn chiến lược chuyển đổi AI. <strong>McKinsey từng dự báo từ 2.6 đến 4.4 nghìn tỷ USD giá trị thường niên từ GenAI</strong> — một dự báo thuận tiện làm đòn bẩy thúc đẩy các hợp đồng tư vấn quy mô khủng.
          </p>
          <p className="text-sm mt-2 font-medium">
            Rủi ro đạo đức mang tính cấu trúc: Bất kỳ nhà tư vấn nào được trả tiền để hỗ trợ chuyển đổi AI đều có động lực ngầm là <em>không bao giờ giúp khách hàng xây dựng năng lực nội tại hoàn chỉnh</em>, vì điều đó sẽ chấm dứt những hợp đồng béo bở tiếp theo.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: THE INDIVIDUAL COST                               */}
      {/* ============================================================ */}
      <ArticleSection
        id="cai-gia-ca-nhan"
        sectionBadge="03"
        title="Cái Giá Cá Nhân: Nợ Nhận Thức & Thích Nghi Thụ Hưởng"
        subtitle="Từ George Orwell đến nghiên cứu của MIT: Quá trình đầu hàng trí tuệ diễn ra âm thầm như sự sa đọa của một người nghiện."
        icon={BrainIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Cái giá cá nhân của việc ủy thác nhận thức trở nên cực kỳ hiểm hóc chính vì kết quả do AI sinh ra ngày càng giống với kết luận của sự phân tích sâu sắc từ con người.
        </ArticleParagraph>

        <ArticleParagraph>
          Năm 1946, trong tiểu luận <em>Confessions of a Book Reviewer</em>, George Orwell từng miêu tả cách mà ngành phê bình sách công nghiệp hóa đã làm rỗng ruột nghề viết thành một thứ bắt chước vô hồn: Nhà phê bình liên tục bịa ra những phản ứng đối với những cuốn sách mà anh ta chẳng có chút cảm xúc tự nhiên nào, <em>&quot;đổ dần linh hồn bất tử của mình xuống cống rãnh, mỗi lần nửa panh&quot;</em>.
        </ArticleParagraph>

        <ArticleParagraph>
          AI đang công nghiệp hóa hiện tượng này trên quy mô toàn cầu. Nó biến tất cả chúng ta thành những nhà điểm sách công xưởng của Orwell: Ký tên vào những báo cáo, đoạn mã và chiến lược mà sự tham gia trí tuệ của bản thân là tối thiểu. <strong>Giá trị của lao động nhận thức không chỉ nằm ở sản phẩm được tạo ra, mà nằm ở con người mà chúng ta trở thành thông qua quá trình vật lộn để tạo ra nó.</strong>
        </ArticleParagraph>

        {/* Story of MIT Professor Micah Nathan */}
        <div className="my-6 p-6 rounded-2xl bg-muted/40 border border-border space-y-4">
          <div className="text-xs font-mono font-bold uppercase tracking-widest text-rose-400">
            CÂU CHUYỆN THỰC TẾ • GS. MICAH NATHAN (MIT / THE GUARDIAN - 05/2026)
          </div>
          <h4 className="text-base sm:text-lg font-bold text-foreground">
            Quá trình đầu hàng trí tuệ của một sinh viên viết văn
          </h4>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Một nữ sinh viên tham gia workshop viết sáng tạo. Cô bắt đầu bằng việc đưa câu chuyện của mình cho AI để sửa lỗi ngữ pháp. AI đề xuất sửa câu, cô đồng ý. Rồi AI đề xuất chỉnh sửa cấu trúc cốt truyện. Rồi AI viết lại toàn bộ tác phẩm.
          </p>
          <blockquote className="pl-4 border-l-2 border-rose-500 italic text-foreground text-sm sm:text-base font-serif">
            &quot;Đó là một tiến trình giống hệt sự sa đọa của một người nghiện — mỗi bước thoái lui đều cảm thấy rất nhỏ nhặt, nhưng mỗi bước lại khiến bước tiếp theo trở nên không thể cưỡng lại... Viết không đơn thuần là tạo ra câu chữ. Viết là sự rèn luyện sức bền thông qua sự chú ý duy trì liên tục. Đó là con đường duy nhất để ta nhận ra mình thực sự nghĩ gì thông qua nỗ lực diễn đạt nó.&quot;
          </blockquote>
          <p className="text-xs text-muted-foreground">
            Sử dụng trợ lý AI kéo dài sẽ làm suy yếu năng lực hình thành và diễn đạt tư tưởng độc lập, cho đến một ngày trang giấy trắng không chỉ là cảm giác khó chịu mà trở thành một nỗi kinh hoàng tê liệt.
          </p>
        </div>

        {/* Empirical Scientific Studies */}
        <div className="space-y-4 my-6">
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <ZapIcon className="size-4 text-amber-400" /> Bằng Chứng Thực Nghiệm Từ Giới Khoa Học (2026)
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
              <div className="text-xs font-bold text-amber-400 font-mono">1. Hedonic Adaptation</div>
              <div className="text-sm font-semibold text-foreground">Thích nghi thụ hưởng</div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Các thử nghiệm đối chứng ngẫu nhiên (RCTs) cho thấy người dùng AI nhanh chóng bỏ cuộc sớm hơn nhiều khi phải tự giải quyết bài toán độc lập, vì bộ não đã quen với việc có sẵn đáp án miễn phí.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
              <div className="text-xs font-bold text-blue-400 font-mono">2. Alienated Ownership</div>
              <div className="text-sm font-semibold text-foreground">Mất quyền sở hữu tư duy</div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Khảo sát trên 2.000 chuyên gia trưởng thành của APA: Đa số thừa nhận AI &quot;làm hầu hết việc suy nghĩ&quot;, và những ý tưởng tạo ra không còn mang lại cảm giác thuộc về chính họ.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
              <div className="text-xs font-bold text-rose-400 font-mono">3. Cognitive Debt</div>
              <div className="text-sm font-semibold text-foreground">Món nợ nhận thức thần kinh</div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Nghiên cứu chụp sóng não (arXiv:2506.08872): Những người phụ thuộc vào AI có <strong>mức độ kết nối thần kinh suy giảm rõ rệt</strong> do sự thiếu vắng các tiến trình nhận thức đòi hỏi nỗ lực tự thân.
              </p>
            </div>
          </div>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: THE ORGANIZATIONAL COST                           */}
      {/* ============================================================ */}
      <ArticleSection
        id="cai-gia-to-chuc"
        sectionBadge="04"
        title="Cái Giá Tổ Chức: Bão Chi Phí, Tokenmaxxing & Thuế Giám Sát"
        subtitle="Khi token chi tiêu ngốn 10% quỹ lương nhưng 82% bị lãng phí: Ảo tưởng năng suất và sự xói mòn ký ức thể chế."
        icon={Building2Icon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Ở cấp độ tổ chức, rủi ro không chỉ dừng lại ở việc cá nhân bị mất kỹ năng. Khi nhiều nhân sự cùng ủy thác tư duy theo thời gian, <strong>ký ức thể chế phân tán (distributed institutional memory) sẽ bị mỏng dần</strong>, các cấu trúc quản trị trở nên rỗng tuếch, và quyền tự chủ chiến lược biến mất hoàn toàn khi trong nội bộ không còn ai có đủ năng lực để thẩm định hay phản bác nhà cung cấp bên ngoài.
        </ArticleParagraph>

        {/* Shocking real data card */}
        <ArticleCard variant="purple">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-foreground pb-1 border-b border-purple-500/20">
            <DollarSignIcon className="size-4 text-purple-400 shrink-0" />
            <span>Cú sốc kinh tế thực tế năm 2026: Khi máy tính đắt hơn con người</span>
          </div>
          <div className="space-y-3 text-sm text-foreground/90 pt-1">
            <p>
              Bức tranh tài chính ngắn hạn đã bắt đầu giáng những đòn cảnh tỉnh nặng nề lên các doanh nghiệp tiên phong:
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <li className="p-3 rounded-lg bg-muted/30 border border-border/60">
                <strong className="text-rose-400">Microsoft:</strong> Cắt giảm hàng loạt license AI coding nội bộ chỉ sau 6 tháng thúc đẩy toàn công ty vì chi phí vọt xà ngoài tầm kiểm soát.
              </li>
              <li className="p-3 rounded-lg bg-muted/30 border border-border/60">
                <strong className="text-amber-400">Uber & Salesforce:</strong> Uber tiêu sạch ngân sách AI của cả năm chỉ trong vòng 4 tháng; Salesforce dự kiến trả riêng cho Anthropic tới 300 triệu USD trong năm 2026.
              </li>
              <li className="p-3 rounded-lg bg-muted/30 border border-border/60">
                <strong className="text-blue-400">Phó Chủ tịch Nvidia thừa nhận:</strong> &quot;Chi phí tính toán hiện nay đã vượt xa chi phí thuê nhân viên con người.&quot;
              </li>
              <li className="p-3 rounded-lg bg-muted/30 border border-border/60">
                <strong className="text-purple-400">Khảo sát 2.500 doanh nghiệp:</strong> Cứ mỗi $1 chi cho token AI thì chỉ có <strong>18 cent</strong> tạo ra giá trị cho người dùng, trong khi <strong>44 cent</strong> đốt vào việc sửa lỗi do chính hệ thống AI sinh ra!
              </li>
            </ul>
          </div>
        </ArticleCard>

        <ArticleParagraph>
          Tệ hại hơn nữa, khi các doanh nghiệp đo lường mức độ ứng dụng và năng suất dựa trên số lượng token tiêu thụ, nhân viên bắt đầu có hành vi <strong>&quot;Tokenmaxxing&quot;</strong> — cố tình thúc đẩy AI chạy những tác vụ cồng kềnh, kém hiệu quả để thổi phồng chỉ số báo cáo.
        </ArticleParagraph>

        {/* The Oversight Tax & Conceptual Integrity */}
        <div className="my-6 p-5 rounded-xl bg-card border border-border space-y-3">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
            <ShieldCheckIcon className="size-4" /> Khái niệm then chốt: Thuế Giám Sát (Oversight Tax)
          </div>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Trong các lĩnh vực rủi ro cao (pháp lý, tài chính, y tế), các tổ chức luôn giữ con người trong quy trình để thỏa mãn yêu cầu pháp lý. Tổ chức vừa phải trả tiền cho hạ tầng AI, vừa phải trả lương cho người giám sát. Nhưng năng lực phán đoán độc lập của người giám sát lại liên tục bị bào mòn bởi <strong>&quot;hiệu ứng võng an toàn&quot; (safety-net effect)</strong> — con người bỏ ra ít nỗ lực suy nghĩ hơn vì đinh ninh rằng AI đã bắt hết lỗi.
          </p>
          <p className="text-sm text-foreground/90 font-serif italic">
            Như Fred Brooks từng đúc kết trong The Mythical Man-Month: Chất lượng phụ thuộc vào tính toàn vẹn ý niệm (conceptual integrity) — bản thiết kế phải được nắm giữ trọn vẹn trong tâm trí của một người hiểu rõ toàn thể. Một người chỉ ngồi duyệt những dòng kết quả do AI sinh ra mà không hiểu cấu trúc cội nguồn đã hoàn toàn vứt bỏ tính toàn vẹn ấy.
          </p>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: THE SOCIETAL COST & GEOPOLITICS                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="cai-gia-xa-hoi"
        sectionBadge="05"
        title="Cái Giá Xã Hội & Địa Chính Trị: 'Bể Chứa Trách Nhiệm' & Cú Sốc Đứt Gãy"
        subtitle="Khi con người trong vòng lặp chỉ để chịu tội thay máy tính, và việc phụ thuộc vào hạ tầng AI nước ngoài biến thành điểm yếu quốc gia."
        icon={GlobeIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Khi tổ chức bị ảnh hưởng là một trường học, một tòa án hay một bộ ngành chính phủ, cái giá phải trả sẽ thuộc về toàn thể xã hội.
        </ArticleParagraph>

        <ArticleParagraph>
          Thuật ngữ &quot;Human-in-the-loop&quot; (HITL) được sinh ra với kỳ vọng con người sẽ kiểm soát, chất vấn AI và chịu trách nhiệm cho kết quả. Nhưng trong thực tế, điều này thường biến tướng thành việc <strong>ký duyệt mù quáng dưới áp lực thời gian</strong>. Con người bị biến thành thứ mà nhà phân tích Dan Davies gọi là <strong>&quot;Accountability Sink&quot; (Bể chứa trách nhiệm)</strong> — họ ngồi ở đó không phải để ngăn chặn lỗi sai, mà để hấp thụ toàn bộ búa rìu dư luận và trách nhiệm pháp lý khi hệ thống gặp thảm họa.
        </ArticleParagraph>

        {/* Geopolitical Reality */}
        <ArticleCallout variant="danger" title="Bản lĩnh địa chính trị: Sự kiện Anthropic tháng 6/2026" icon={AlertTriangleIcon}>
          <div className="space-y-2 text-sm text-foreground/90">
            <p>
              Mỹ và Trung Quốc hiện cùng nhau nắm giữ khoảng <strong>90% năng lực tính toán toàn cầu</strong> và 70-80% tổng vốn đầu tư AI. Thời kỳ mà Anton Leicht gọi là <em>&quot;Kỷ nguyên Andy Warhol của AI&quot;</em> — giai đoạn ngắn ngủi mà mọi năng lực tinh hoa được phân phát bình đẳng cho người giàu lẫn người nghèo — đã chính thức khép lại.
            </p>
            <p>
              Rủi ro này đã biến thành hiện thực phũ phàng vào <strong>tháng 6/2026</strong>: Chính phủ Hoa Kỳ ban hành lệnh khẩn cấp yêu cầu Anthropic đình chỉ quyền truy cập vào các mô hình tối tân nhất (Fable 5 và Mythos 5) đối với toàn bộ công dân và tổ chức nước ngoài vì lý do an ninh quốc gia. Anthropic không có sự lựa chọn nào khác ngoài việc ngắt kết nối trên phạm vi toàn cầu.
            </p>
            <p className="italic text-muted-foreground">
              Sự kiện này là minh chứng đanh thép: Quyết định về giá cả, quyền truy cập và chính sách từ một nhóm nhỏ nhà cung cấp AI tại Thung lũng Silicon có quyền năng bóp nghẹt các lựa chọn chiến lược của toàn bộ doanh nghiệp và chính phủ ở các quốc gia khác chỉ sau một đêm.
            </p>
          </div>
        </ArticleCallout>

        <ArticleParagraph>
          Từ năm 1973, nhà kinh tế học Ernst Friedrich Schumacher trong tác phẩm kinh điển <em>Small is Beautiful</em> đã đặt ra câu hỏi cho phong trào <strong>Appropriate Technology (Công nghệ thích hợp)</strong>:
        </ArticleParagraph>

        <div className="my-4 p-5 rounded-xl bg-muted/20 border border-border space-y-2 text-center">
          <p className="text-base sm:text-lg font-serif italic text-foreground">
            &quot;Công nghệ mới này có thực sự làm gia tăng quyền tự chủ của địa phương hay nó đang cô đặc quyền lực và lợi ích sang nơi khác? Liệu nó có thể vận hành mà không tạo ra sự phụ thuộc vĩnh viễn vào bên ngoài?&quot;
          </p>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: TWO DEAD ENDS & THE THIRD PATH                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="con-duong-thu-ba"
        sectionBadge="06"
        title="Hai Ngõ Cụt & Con Đường Thứ Ba: Phục Hồi Quyền Tự Chủ"
        subtitle="Không cấm đoán cực đoan, không mộng du đón nhận: Khung hành động phục hồi kỹ năng ở cả ba cấp độ cá nhân, tổ chức và xã hội."
        icon={CompassIcon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Đối diện với những hiểm họa trên, có hai phản ứng rất dễ rơi vào nhưng đều là ngõ cụt sai lầm:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <div className="p-4 rounded-xl bg-card border border-rose-500/30 space-y-2">
            <div className="text-xs font-mono font-bold uppercase text-rose-400 flex items-center gap-1.5">
              <XCircleIcon className="size-4" /> Ngõ Cụt 1: Cấm Đoán Tuyệt Đối
            </div>
            <p className="text-sm text-muted-foreground">
              Tẩy chay hoàn toàn Agentic AI sẽ nhường lại toàn bộ sân chơi cho những kẻ ít liêm chính nhất, đồng thời tự tước bỏ những bước tiến kỳ diệu trong nghiên cứu khoa học, y sinh và cá nhân hóa giáo dục.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card border border-amber-500/30 space-y-2">
            <div className="text-xs font-mono font-bold uppercase text-amber-400 flex items-center gap-1.5">
              <AlertTriangleIcon className="size-4" /> Ngõ Cụt 2: Đón Nhận Mộng Du
            </div>
            <p className="text-sm text-muted-foreground">
              Phó mặc cho động lực thị trường và roadmap của các vendor quyết định độ xâm lấn của AI vào tư duy và đời sống dân chủ. Để thuật toán tối ưu hóa thị trường quyết định thay ta là một sự đầu hàng vô thức.
            </p>
          </div>
        </div>

        <ArticleParagraph>
          <strong>Con đường thứ ba</strong> nằm ở giữa sự cấm đoán và cơn mộng du. Nó đòi hỏi những lựa chọn kỷ luật chủ động tại ba tầng cấu trúc:
        </ArticleParagraph>

        {/* 3 Pillars of The Third Path */}
        <div className="space-y-6 my-8">
          <ArticlePillarCard
            pillarNumber="01"
            title="Cấp Độ Cá Nhân: Giữ Vững Sự Vật Lộn Trí Tuệ (Productive Struggle)"
            badgeColor="emerald"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Agentic AI rất phù hợp để xử lý công việc chân tay và đóng vai trò làm đối tác phản biện (sparring partner). Nhưng phán đoán cốt lõi phải nằm ở bạn — người viết bản tổng hợp, đưa ra quyết định và ký tên vào kết quả.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground pt-2">
              <li>
                <strong>Tần suất can thiệp (Override Frequency):</strong> Hãy biến tần suất bạn can thiệp, chỉnh sửa và ghi đè lên kết quả của AI thành thước đo cho quyền tự chủ nhận thức.
              </li>
              <li>
                <strong>Tự vấn trước mọi tác vụ:</strong> <em>&quot;Sự hỗ trợ của AI ở tác vụ này đang bồi đắp năng lực cho mình hay đang thay thế năng lực của mình?&quot;</em> Nếu là bồi đắp, hãy tận dụng tối đa. Nếu là thay thế, sự kháng cự có chủ đích là điều bắt buộc.
              </li>
              <li>
                <strong>Kỷ luật không AI định kỳ:</strong> Dành ra những khoảng thời gian làm việc hoàn toàn bằng giấy bút hoặc suy nghĩ độc lập để giữ ấm các khớp nối thần kinh.
              </li>
            </ul>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="02"
            title="Cấp Độ Tổ Chức: Coi Ký Ức Thể Chế Là Tài Sản Chiến Lược Tối Cao"
            badgeColor="indigo"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Không đánh đổi sự bền vững dài hạn lấy sự hào nhoáng của bảng cân đối kế toán ngắn hạn.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground pt-2">
              <li>
                <strong>Không phụ thuộc một nhà cung cấp đơn lẻ:</strong> Tuyệt đối không để bất kỳ chức năng nhận thức trọng yếu nào phụ thuộc vào một vendor duy nhất.
              </li>
              <li>
                <strong>Kiến trúc lai (Hybrid Architecture):</strong> Kết hợp các mô hình mã nguồn mở/trọng số mở nhỏ (open-weight) tự vận hành cục bộ cho các tác vụ hàng ngày, kết hợp có chọn lọc với mô hình lý luận biên (frontier) để bảo toàn quyền tự chủ chiến lược.
              </li>
              <li>
                <strong>Chủ quyền cấu trúc (Structural Sovereignty):</strong> Đưa quyền kiểm soát tri thức, dữ liệu, năng lực tính toán và mô hình thành vấn đề nghị sự cấp hội đồng quản trị.
              </li>
            </ul>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="03"
            title="Cấp Độ Xã Hội: Tiêu Chuẩn Pháp Lý Cho Trách Nhiệm Giải Trình"
            badgeColor="amber"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Áp dụng các tiêu chí công nghệ thích hợp của Schumacher vào chính sách công nghệ quốc gia.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-muted-foreground pt-2">
              <li>
                <strong>Tiêu chuẩn giải trình của người ký duyệt:</strong> Người kiểm duyệt con người trong các quyết định phúc lợi, tư pháp, y tế bắt buộc phải có năng lực giải thích và bảo vệ phán quyết một cách độc lập, thay vì chỉ xác nhận rằng họ có mặt khi máy sinh kết quả.
              </li>
              <li>
                <strong>Đầu tư vào hạ tầng tính toán dùng chung & Open-weight:</strong> Giúp các nền kinh tế vừa và nhỏ giảm thiểu tổn thương địa chính trị khi các nhà cung cấp độc quyền thay đổi chính sách.
              </li>
              <li>
                <strong>Đạo đức học AI có quyền lực thực thi:</strong> Trao cho các hội đồng đạo đức AI quyền lực pháp lý tương đương với các ủy ban y đức (bioethics) trong ngành y khoa.
              </li>
            </ul>
          </ArticlePillarCard>
        </div>

        {/* ============================================================ */}
        {/* INTERACTIVE AUDIT WIDGET                                     */}
        {/* ============================================================ */}
        <div className="my-10 p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-card via-background to-muted/40 border-2 border-primary/30 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4">
            <div>
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <SparklesIcon className="size-4" /> Công Cụ Tự Đánh Giá
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
                Kiểm Tra Mức Độ Phụ Thuộc Nhận Thức & Nguy Cơ Mất Kỹ Năng
              </h3>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-sm px-3 py-1">
                Điểm tự chủ: <span className="font-bold text-primary ml-1">{score}/100</span>
              </Badge>
            </div>
          </div>

          <div className="space-y-4">
            {AUDIT_QUESTIONS.map((q) => {
              const checked = answers[q.id];
              return (
                <div
                  key={q.id}
                  onClick={() => toggleAnswer(q.id)}
                  className={cn(
                    "p-4 rounded-xl border transition-all cursor-pointer flex items-start gap-4 select-none",
                    checked
                      ? "bg-primary/5 border-primary/40 shadow-sm"
                      : "bg-card/60 border-border hover:border-border/80"
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 size-5 rounded-md flex items-center justify-center text-xs font-bold shrink-0 transition-colors",
                      checked ? "bg-primary text-primary-foreground" : "border border-muted-foreground/40 bg-muted/20"
                    )}
                  >
                    {checked && <CheckCircle2Icon className="size-4" />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm sm:text-base font-semibold text-foreground">
                      {q.question}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {q.subtext}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Result Card */}
          <div className={cn("p-5 rounded-xl border space-y-2", statusColor)}>
            <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider">
              <ShieldAlertIcon className="size-4" /> {statusTitle}
            </div>
            <p className="text-sm leading-relaxed">
              {statusDesc}
            </p>
          </div>
        </div>

        {/* Conclusion / The Wrap */}
        <div className="my-8 p-6 rounded-2xl bg-muted/30 border border-border/80 space-y-4">
          <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
            LỜI KẾT • THE WRAP
          </div>
          <h4 className="text-xl font-bold text-foreground">
            Làm chủ tư duy trước khi chạm vào phím bấm
          </h4>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Sự sụt giảm nghiêm trọng giá cổ phiếu của các tập đoàn tư vấn khổng lồ (Accenture, Capgemini) trong những tháng qua là một sự trớ trêu thú vị: Chính những kẻ từng rao bán sự thuê ngoài nay đang bị AI biến thành nạn nhân của sự đào thải. Nhưng việc đổi một sự phụ thuộc dựa trên quan hệ người-với-người lấy một sự phụ thuộc dựa trên nền tảng máy móc khép kín thậm chí còn mang lại sự khóa chặt nguy hiểm hơn nhiều.
          </p>
          <p className="text-sm sm:text-base text-foreground font-serif italic leading-relaxed">
            Lời khuyên còn đọng lại từ giảng viên năm nhất tại Imperial College London không phải là né tránh máy tính — mà là hãy hoàn thành phần tư duy trước. Nguyên tắc đó đúng cho từng dòng code của một cá nhân, và cũng đúng cho thiết kế của những tập đoàn và định chế quốc gia. Câu hỏi đặt ra là liệu chúng ta có áp dụng nó một cách có chủ đích, hay lại để dòng chảy của sự tiện lợi ngắn hạn cuốn ta tới một nơi mà không ai trong chúng ta từng mong muốn đặt chân tới?
          </p>
        </div>
      </ArticleSection>
    </BlogArticleShell>
  );
}
