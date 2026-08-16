"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  BookOpenIcon,
  FlameIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  QuoteIcon,
  CheckIcon,
  CopyIcon,
  VoteIcon,
  ExternalLinkIcon,
  LayersIcon,
  BuildingIcon,
  CoinsIcon,
  TrendingUpIcon,
  ActivityIcon,
  AlertTriangleIcon,
  CpuIcon,
  LandmarkIcon,
  HistoryIcon,
  SearchIcon,
  ChevronRightIcon,
  ArrowRightIcon,
  RadioIcon,
  UsersIcon,
  GlobeIcon,
  ServerIcon,
  FileSpreadsheetIcon,
  DollarSignIcon,
  GaugeIcon,
} from "lucide-react";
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
import { EvilFourEnginesChart } from "../diagrams/evil-charts/evil-four-engines-chart";
import { EvilAdministrativeSpeedChart } from "../diagrams/evil-charts/evil-administrative-speed-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "tong-quan-1-7-2025", label: "Ngày 'Phép Vua' Kết Liễu 'Lệ Làng'", icon: SparklesIcon, cat: "Bối cảnh" },
  { id: "vi-sao-bay-gio", label: "Vì Sao Bây Giờ Mới Làm?", icon: CpuIcon, cat: "Công nghệ" },
  { id: "tien-le-the-gioi", label: "Tiền Lệ Quốc Tế (Đan Mạch, Nhật, Hy Lạp)", icon: GlobeIcon, cat: "So sánh" },
  { id: "4-giai-doan-chuan-bi", label: "4 Giai Đoạn Chuẩn Bị Suốt Một Thập Kỷ", icon: LayersIcon, cat: "Chiến lược" },
  { id: "4-dong-co-can-xang", label: "Ngân Sách Cạn Kiệt & 4 Động Cơ Hỏng Hóc", icon: CoinsIcon, cat: "Kinh tế" },
  { id: "3-muc-tieu-thuc-su", label: "3 Mục Tiêu Tái Cấu Trúc Sâu & Tàn Khốc", icon: BuildingIcon, cat: "Thực chất" },
  { id: "toc-do-va-kiem-soat", label: "Tốc Độ Truyền Lệnh & Cơ Chế Kiểm Soát", icon: GaugeIcon, cat: "Vận hành" },
  { id: "ban-co-nhan-su", label: "Tái Cấu Trúc Nhân Sự & Bàn Cờ Họ Tô", icon: LandmarkIcon, cat: "Nhân sự" },
  { id: "canh-bac-f1-va-rui-ro", label: "Canh Bạc F1 & Hiệu Ứng Sụp Đổ Domino", icon: ShieldAlertIcon, cat: "Rủi ro" },
  { id: "cau-hoi-cuoi-cung", label: "'Đám Ma' Cựu Sứ Quân & Tương Lai", icon: HistoryIcon, cat: "Dự phóng" },
];

/* ------------------------------------------------------------------ */
/* 4 Stages of Preparation Data                                       */
/* ------------------------------------------------------------------ */

const PREPARATION_STAGES = [
  {
    stage: "Giai đoạn 1",
    time: "2017 – 2019",
    name: "Khởi động Ý chí & Dọn đường Pháp lý",
    action: "Nghị quyết 18-NQ/TW (HNTW 6 Khóa XII) đặt phát súng lệnh sắp xếp tinh gọn bộ máy; Ủy ban Thường vụ Quốc hội ra Nghị quyết 653/2019 định ra tiêu chí dân số, diện tích cụ thể để sáp nhập xã, huyện.",
    significance: "Đúc sẵn cái khuôn pháp lý hoàn chỉnh từ 6 năm trước.",
  },
  {
    stage: "Giai đoạn 2",
    time: "2019 – 2022",
    name: "Thí nghiệm Mô hình Cai trị Mới",
    action: "Diễn tập quy mô lớn: Thí điểm bỏ Hội đồng nhân dân (HĐND) cấp phường tại Hà Nội, TP.HCM và Đà Nẵng. Quyền lực tập trung vào UBND chịu sự điều hành trực tiếp từ trên.",
    significance: "Đo lường phản ứng xã hội và kiểm chứng mô hình chính quyền 2 cấp.",
  },
  {
    stage: "Giai đoạn 3",
    time: "2020 – 2024",
    name: "Rèn Đúc Thanh Gươm Công Nghệ",
    action: "Đề án 06, CCCD gắn chip, Cơ sở dữ liệu quốc gia về dân cư tập trung tại Bộ Công An; ép buộc áp dụng hóa đơn điện tử, máy tính tiền kết nối thuế và thanh toán số.",
    significance: "Giám sát định danh con người và dòng tiền theo thời gian thực.",
  },
  {
    stage: "Giai đoạn 4",
    time: "2016 – 2024",
    name: "Dọn dẹp Bàn cờ Nhân sự ('Đốt Lò')",
    action: "Chiến dịch chống tham nhũng triệt hạ hàng loạt 'sứ quân' địa phương, các Bí thư, Chủ tịch tỉnh có mạng lưới sân sau bám rễ sâu, dọn chỗ cho dàn lãnh đạo mới trẻ hơn và trung thành tuyệt đối.",
    significance: "Xóa sổ chướng ngại vật về con người trước khi đập bỏ cấu trúc.",
  },
];

/* ------------------------------------------------------------------ */
/* 4 Broken Economic Engines Data                                     */
/* ------------------------------------------------------------------ */

const BROKEN_ENGINES = [
  {
    id: "fdi",
    title: "1. FDI Nhân Công Giá Rẻ",
    status: "Đã đến hồi kết",
    desc: "Cuộc chơi nhân công giá rẻ mạt đã cạn kiệt. FDI chuyển hướng sang các quốc gia có độ an toàn chuỗi cung ứng hoặc công nghệ cao hơn, trong khi năng suất lao động nội địa không bắt kịp.",
    impactColor: "text-rose-700 border-rose-200 bg-rose-50/80 dark:text-rose-400 dark:border-rose-500/30 dark:bg-rose-950/20",
  },
  {
    id: "export",
    title: "2. Xuất Khẩu Thô & Gậy Thuế Quan Trump",
    status: "Rủi ro sụp đổ trong một đêm",
    desc: "Kinh tế dựa vào thặng dư thương mại với Mỹ đối mặt với áp lực thuế quan trừng phạt từ chính quyền Trump (2025-2028), bị ép phải chọn phe và tách rời chuỗi cung ứng khỏi Trung Quốc.",
    impactColor: "text-amber-800 border-amber-200 bg-amber-50/80 dark:text-amber-400 dark:border-amber-500/30 dark:bg-amber-950/20",
  },
  {
    id: "remittance",
    title: "3. Kiều Hối Đang Chậm Lại",
    status: "Liên kết thế hệ phai nhạt",
    desc: "Khủng hoảng toàn cầu khiến dòng kiều hối giảm tốc. Thế hệ F2, F3 người Việt sinh ra ở hải ngoại không còn gắn kết máu thịt hay gửi tiền về như thế hệ cha mẹ vượt biên trước đây.",
    impactColor: "text-blue-700 border-blue-200 bg-blue-50/80 dark:text-blue-400 dark:border-blue-500/30 dark:bg-blue-950/20",
  },
  {
    id: "real-estate",
    title: "4. Bơm Tín Dụng Điên Cuồng Vào BĐS",
    status: "Quả bom nợ chực chờ nổ",
    desc: "Thị trường đóng băng sau các đại án Tân Hoàng Minh, SCB, Vạn Thịnh Phát. Hàng trăm nghìn tỷ trái phiếu doanh nghiệp rác lãi suất 20-30% biến thành nợ treo đe dọa hệ thống ngân hàng.",
    impactColor: "text-purple-700 border-purple-200 bg-purple-50/80 dark:text-purple-400 dark:border-purple-500/30 dark:bg-purple-950/20",
  },
];

/* ------------------------------------------------------------------ */
/* 3 Deep Strategic Objectives Data                                   */
/* ------------------------------------------------------------------ */

const THREE_OBJECTIVES = [
  {
    num: "1",
    title: "Tái Cấu Trúc Nợ & Thanh Lý Tài Sản Cấp Vùng",
    desc: "Sáp nhập tỉnh thực chất là sáp nhập bảng cân đối kế toán. Lấy 'đất vàng' của tỉnh khỏe mạnh hơn để bán đấu giá hoặc gán nợ, giải cứu cho các khoản nợ xấu nghìn tỷ của tỉnh kiệt quệ tài chính.",
    tag: "Nghiệp vụ Tài chính Vùng",
  },
  {
    num: "2",
    title: "Tạo Siêu Sân Chơi Hút Dòng Vốn Hạ Tầng Tỷ Đô",
    desc: "Các đại dự án như Cao tốc Bắc Nam, Đường sắt cao tốc, Siêu cảng biển Cần Giờ đòi hỏi quỹ đất liên tỉnh rộng mênh mông và một 'Siêu Bí thư' phê duyệt nhanh chóng thay vì đàm phán qua 10 cửa ải địa phương.",
    tag: "Đặc khu Hạ tầng & Logistics",
  },
  {
    num: "3",
    title: "Siết Chặt Tuyệt Đối Nguồn Thu & Chống Thất Thoát",
    desc: "Trong cơn khát tiền mặt, mọi sự bớt xén của 'sứ quân' bị loại bỏ hoàn toàn. Thuế khoán tiểu thương, hóa đơn điện tử máy tính tiền và thuế đất được gom thẳng về tài khoản kho bạc trung ương.",
    tag: "Tập quyền Tài khóa",
  },
];

export function CuocDaiPhauCoMayQuocGiaArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Active Stage in 4 Stages
  const [activeStage, setActiveStage] = useState<number>(0);

  // Interactive Poll 1
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([2180, 530, 890]);

  // Interactive Poll 2
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Counts, setPoll2Counts] = useState<number[]>([1740, 620, 1150]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  const handleVotePoll1 = (idx: number) => {
    if (poll1Vote !== null) return;
    setPoll1Vote(idx);
    setPoll1Counts((prev) => {
      const next = [...prev];
      next[idx] += 1;
      return next;
    });
  };

  const handleVotePoll2 = (idx: number) => {
    if (poll2Vote !== null) return;
    setPoll2Vote(idx);
    setPoll2Counts((prev) => {
      const next = [...prev];
      next[idx] += 1;
      return next;
    });
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Cải cách Thể chế & Kinh tế Chính trị"
      readTime="20 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & 3 CORE QUESTIONS                               */}
        {/* ============================================================ */}
        <motion.div
          id="tong-quan-1-7-2025"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 via-card to-amber-50/40 dark:border-amber-500/30 dark:from-amber-950/40 dark:via-card/80 dark:to-card/90 p-5 sm:p-7 shadow-xs dark:shadow-md backdrop-blur-xl"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-32 text-amber-500/10 dark:text-amber-400/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-amber-800 dark:text-amber-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse text-amber-600 dark:text-amber-400" />
              Khảo Luận Đại Phẫu Thể Chế 1.7.2025
            </div>
            <Link
              href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:text-amber-950 dark:text-amber-400 dark:hover:text-amber-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Bài viết gốc trên VietTalk Substack
            </Link>
          </div>

          <p className="mt-4 text-base sm:text-lg md:text-xl font-serif italic text-foreground font-medium leading-relaxed">
            “Muốn biết chuyện gì đã, đang và sẽ xảy ra trong ít nhất là 5–10 năm tới với chính đất nước không? Vậy thì đừng bỏ qua bài viết này, mày sẽ hối hận nếu lướt qua đấy. Ngày 1.7.2025 là ngày 'Phép Vua' chính thức kết liễu 'Lệ Làng' sau một ngàn năm vật lộn.”
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between border-t border-amber-200 dark:border-amber-500/20 pt-3.5 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-amber-800 dark:text-amber-400">Tác giả: Bocchi981 • Diễn đàn r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: BƯỚC NGOẶT 1.7.2025                               */}
        {/* ============================================================ */}
        <ArticleSection
          id="tong-quan-1-7-2025"
          badge="Phần 1: Khởi nguồn Thể chế"
          icon={SparklesIcon}
          title="1. Cuộc Tập Trung Quyền Lực Theo Chiều Dọc Chưa Từng Có"
          subtitle="Trước khi tin vào những lời hoa mỹ về 'Kỷ nguyên vươn mình', hãy tự vấn 3 câu hỏi sống còn"
          themeColor="amber"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 my-3">
              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold text-amber-900 dark:text-amber-400">1. Tinh gọn hay Trừ khử?</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Đây là một cuộc &ldquo;tinh gọn bộ máy&rdquo; thông thường, hay là đòn ân huệ cuối cùng mà <strong>&ldquo;phép vua&rdquo;</strong> ban cho <strong>&ldquo;lệ làng&rdquo;</strong> sau ngàn năm cát cứ?
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold text-rose-400">2. Tầm nhìn hay Tuyệt vọng?</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Khi cỗ máy kinh tế cạn sạch nhiên liệu và quả bom nợ sắp phát nổ, đây là chiến lược phát triển hay hành động tuyệt vọng để <strong>tái cấu trúc nợ và thanh lý tài sản</strong>?
                </p>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold text-blue-400">3. Siêu tốc hay Giòn tan?</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Khi thay thế bộ máy trì trệ bằng hệ thống tập quyền công nghệ cao, chúng ta nhận được chính quyền hiệu quả hay một <strong>cỗ máy mong manh dễ gãy domino</strong> trước khủng hoảng?
                </p>
              </ArticleCard>
            </div>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/cover.png"
              alt="Cuộc đại phẫu cỗ máy quốc gia 1.7.2025"
              caption="Hình 1: Cuộc đại phẫu cỗ máy quốc gia 1.7.2025 — Ngày 'Phép Vua' kết liễu 'Lệ Làng'."
              priority
            />

            <ArticleParagraph>
              Cái tên &ldquo;tinh gọn bộ máy&rdquo; chỉ là cách nói uyển ngữ; thực chất đây là chiến dịch <strong>phá vỡ và xóa sổ hoàn toàn cấu trúc quyền lực địa phương (local power structures)</strong> đã tồn tại hàng ngàn năm. Mỗi tỉnh trước đây là một &ldquo;tiểu vương quốc&rdquo; với bộ máy, nhóm lợi ích và mạng lưới bảo kê doanh nghiệp sân sau riêng biệt.
            </ArticleParagraph>

            <ArticleParagraph>
              Các đời vua chúa phong kiến Việt Nam đều bất lực trước căn bệnh cục bộ này. Vua ban chiếu chỉ xuống làng xã thì bị điều chỉnh, bóp méo qua &ldquo;hương ước&rdquo;. Người Pháp khi sang đô hộ cũng không dám đập bỏ cấu trúc làng xã mà chọn cách biến các chức dịch kỳ mục làm tay sai. Thậm chí sau 1975, các &ldquo;sứ quân&rdquo; chuyển hóa thành các Bí thư Tỉnh ủy, Chủ tịch tỉnh liên kết chặt chẽ với đại gia sân sau để lập lãnh địa riêng.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-02.png"
              alt="Vô hiệu hóa các sứ quân địa phương"
              caption="Hình 2: Sáp nhập các tỉnh thành — Gom quyền lực về một đầu mối duy nhất hướng thẳng về Trung ương."
            />

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Đòn quyết định mang tính cấu trúc">
              Cuộc chiến chống tham nhũng &ldquo;đốt lò&rdquo; nhiều năm qua chủ yếu nhắm vào các sứ quân thời hiện đại. Nhưng cuộc sáp nhập 1.7.2025 này là đòn kết liễu: <strong>Nó không chỉ đốt vài cái lò, mà đập bỏ hoàn toàn cả cái bếp cũ đi</strong>, chỉ định các vị Bí thư mới từ Trung ương điều về để xóa sạch các ràng buộc nghĩa vụ địa phương.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: VÌ SAO BÂY GIỜ MỚI LÀM? CÔNG NGHỆ                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="vi-sao-bay-gio"
          badge="Phần 2: Vũ khí Công nghệ"
          icon={CpuIcon}
          title="2. Vì Sao Đến Bây Giờ Hà Nội Mới Dám Làm?"
          subtitle="Câu trả lời nằm ở Thanh gươm Dữ liệu số và Định danh điện tử do Bộ Công An nắm giữ"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tại sao hàng ngàn năm qua các triều đại bất lực? Vì họ thiếu công cụ kỹ thuật để giám sát đến tận đáy xã hội. Ngày nay, với <strong>Cơ sở dữ liệu quốc gia về dân cư (Đề án 06), Căn cước công dân gắn chip, ứng dụng VNeID, hóa đơn điện tử và camera AI giám sát</strong>, quyền lực của Trung ương có thể vươn thẳng tới từng cá nhân, xuyên thủng cổng làng.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-03.png"
              alt="Công nghệ giám sát toàn diện"
              caption="Hình 3: Khi mọi biến động nhân khẩu và dòng tiền được số hóa — 'Lệ Làng' chính thức không còn đất dung thân."
            />

            <ArticleQuote
              context="Bản chất của cuộc cách mạng thể chế"
              quote="“Lệ làng không còn đất sống khi mọi giao dịch, mọi biến động đều được số hóa và kiểm soát bởi một hệ thống duy nhất. Bản chất của cuộc đại phẫu này nhằm hiện thực hóa giấc mơ ngàn năm của mọi nhà nước: Xây dựng một bộ máy tập quyền tuyệt đối, nơi 'phép vua' không chỉ thắng mà còn xóa sổ hoàn toàn 'lệ làng'.”"
              onCopy={() =>
                handleCopyText(
                  "“Lệ làng không còn đất sống khi mọi giao dịch, mọi biến động đều được số hóa... Xây dựng một bộ máy tập quyền tuyệt đối, nơi 'phép vua' không chỉ thắng mà còn xóa sổ hoàn toàn 'lệ làng'.” — Bocchi981",
                  "quote-king-law"
                )
              }
              copied={copiedQuote === "quote-king-law"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: TIỀN LỆ QUỐC TẾ                                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="tien-le-the-gioi"
          badge="Phần 3: Đối chiếu Quốc tế"
          icon={GlobeIcon}
          title="3. Chuyện Này Có Tiền Lệ Xảy Ra Trên Thế Giới Chưa?"
          subtitle="So sánh với Đan Mạch (2007), Nhật Bản thời Bình Thành và Mô hình Sốc Hy Lạp (2011)"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Việc sáp nhập đơn vị hành chính không phải là độc nhất vô nhị, nhưng trường hợp Việt Nam lại cực kỳ đặc biệt về <strong>tốc độ siêu tốc, quy mô đồng loạt và mục tiêu kép (Kinh tế + Chính trị)</strong> được thực thi trong một hệ thống tập quyền toàn trị.
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 my-4">
              <div className="rounded-xl border border-blue-200/90 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/20 p-4 space-y-2">
                <div className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">🇩🇰 Đan Mạch (2007)</div>
                <div className="text-xs font-bold text-foreground">Cải cách Kommunalreformen</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Xóa bỏ 13 hạt, giảm đô thị từ 271 xuống 98 theo nguyên lý &ldquo;kinh tế quy mô&rdquo; (economies of scale) để cung cấp dịch vụ công hiệu quả hơn.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200/90 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-2">
                <div className="text-xs font-mono font-bold text-amber-800 dark:text-amber-400">🇯🇵 Nhật Bản (1999-2010)</div>
                <div className="text-xs font-bold text-foreground">Sáp nhập Thời kỳ Bình Thành (Heisei)</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Giảm từ 3.232 xuống 1.727 đô thị do già hóa dân số và khủng hoảng ngân sách địa phương, nhưng trải qua hơn 10 năm tham vấn dân chủ rộng rãi.
                </p>
              </div>

              <div className="rounded-xl border border-rose-200/90 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20 p-4 space-y-2">
                <div className="text-xs font-mono font-bold text-rose-700 dark:text-rose-400">🇬🇷 Hy Lạp (2011)</div>
                <div className="text-xs font-bold text-foreground">Chương trình Kallikratis</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Cắt giảm tàn bạo từ 1.034 xuống 325 đô thị sau khủng hoảng nợ công kinh hoàng. Áp đặt từ trên xuống để cứu vãn nền tài chính kiệt quệ — gần giống Việt Nam nhất.
                </p>
              </div>
            </div>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-04.png"
              alt="Tiền lệ sáp nhập quốc tế"
              caption="Hình 4: Các tiền lệ cải cách hành chính quốc tế — Từ tối ưu hóa phúc lợi đến liệu pháp sốc tài khóa."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: 4 GIAI ĐOẠN CHUẨN BỊ SUỐT MỘT THẬP KỶ            */}
        {/* ============================================================ */}
        <ArticleSection
          id="4-giai-doan-chuan-bi"
          badge="Phần 4: Kế hoạch Ngầm"
          icon={LayersIcon}
          title="4. Chiến Dịch Vây Hãm Suốt Một Thập Kỷ (2016 - 2025)"
          subtitle="Cái cảm giác 'vội vàng' chỉ là cơn rung chấn cuối cùng của trận động đất đã âm ỉ qua 4 giai đoạn"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nhiều người lầm tưởng đây là quyết định bột phát, nhưng thực chất bàn cờ này đã được chuẩn bị vô cùng bài bản và tỉ mỉ qua 4 giai đoạn song song suốt gần 10 năm qua:
            </ArticleParagraph>

            {/* Interactive 4 Stages Component */}
            <div className="my-6 rounded-2xl border border-border/80 dark:border-amber-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-mono font-bold text-amber-900 dark:text-amber-400 uppercase flex items-center gap-2">
                  <HistoryIcon className="size-4 text-amber-800 dark:text-amber-400" /> Tiến Trình 4 Giai Đoạn Chuẩn Bị
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">Bấm từng giai đoạn để xem chi tiết</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PREPARATION_STAGES.map((stg, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveStage(idx)}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1",
                      activeStage === idx
                        ? "border-amber-600 bg-amber-100/80 text-amber-950 dark:border-amber-500 dark:bg-amber-500/20 dark:text-amber-300 shadow-2xs font-bold"
                        : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground"
                    )}
                  >
                    <div className={cn("text-[10px] font-mono", activeStage === idx ? "text-amber-900 dark:text-amber-400 font-bold" : "text-muted-foreground")}>{stg.time}</div>
                    <div className="text-xs font-bold text-foreground truncate">{stg.stage}</div>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-xl border border-stone-200 dark:border-amber-500/30 bg-stone-50/60 dark:bg-amber-950/20 p-4 sm:p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="text-sm font-bold text-amber-950 dark:text-amber-400">
                      {PREPARATION_STAGES[activeStage].stage}: {PREPARATION_STAGES[activeStage].name}
                    </div>
                    <Badge variant="outline" className="font-mono text-xs text-amber-900 border-amber-300 bg-amber-100/50 dark:text-amber-300 dark:border-amber-500/40 dark:bg-transparent">
                      {PREPARATION_STAGES[activeStage].time}
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                    {PREPARATION_STAGES[activeStage].action}
                  </p>
                  <div className="text-xs font-mono text-amber-900 dark:text-amber-300/90 pt-2 border-t border-border/60 dark:border-amber-500/20">
                    🎯 Ý nghĩa chiến lược: {PREPARATION_STAGES[activeStage].significance}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-05.png"
              alt="Các giai đoạn chuẩn bị thể chế"
              caption="Hình 5: Các mảng kiến tạo chính trị, pháp lý và công nghệ đã dịch chuyển ngầm từ nhiều năm trước."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: 4 ĐỘNG CƠ CẠN XĂNG & QUẢ BOM NỢ                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="4-dong-co-can-xang"
          badge="Phần 5: Khủng hoảng Dòng tiền"
          icon={CoinsIcon}
          title="5. Ngân Sách Cạn Kiệt & 4 Động Cơ Kinh Tế Đang Hỏng Hóc"
          subtitle="Đây mới là động lực thực sự: Cỗ máy kinh tế sắp hết xăng và cuộc giải cứu trong cơn nguy kịch"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Yếu tố thâu tóm quyền lực chỉ là bề nổi; <strong>nguyên nhân cốt tử nhất chính là dòng tiền quốc gia đang tắc nghẽn nghiêm trọng.</strong> Nếu không có tiền tươi để nuôi bộ máy khổng lồ, toàn bộ hệ thống sẽ chết đứng.
            </ArticleParagraph>

            {/* 4 Broken Engines Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-4">
              {BROKEN_ENGINES.map((eng) => (
                <div
                  key={eng.id}
                  className={cn("rounded-xl border p-4 space-y-2 transition-all", eng.impactColor)}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono font-bold text-foreground">{eng.title}</div>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {eng.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{eng.desc}</p>
                </div>
              ))}
            </div>

            {/* EvilChart: Phân tích 4 Động Cơ Kinh Tế & Tái Cấu Trúc Nợ */}
            <EvilFourEnginesChart />

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-06.png"
              alt="4 Động cơ kinh tế cạn kiệt"
              caption="Hình 6: Khủng hoảng cấu trúc kinh tế và áp lực thuế quan khắc nghiệt từ bên ngoài."
            />

            <ArticleCallout variant="danger" icon={FlameIcon} title="Bóng ma Quả bom Nợ & Rủi ro Bank Run">
              Nợ của các tập đoàn quốc doanh và đặc biệt là nợ của đám &ldquo;tư bản đỏ&rdquo; (Tân Hoàng Minh, SCB, Vạn Thịnh Phát) phát hành hàng trăm nghìn tỷ trái phiếu rác với lãi suất 20-30% đang treo lơ lửng trên đầu ngân sách. Nếu xảy ra hiện tượng rút tiền hàng loạt (bank run), ký ức siêu lạm phát thập niên 80 sẽ tái hiện.
            </ArticleCallout>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-07.png"
              alt="Quả bom nợ ngân sách"
              caption="Hình 7: Cắt giảm biên chế vài ngàn công chức chỉ là muối bỏ bể so với núi nợ xấu tài chính khổng lồ."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: 3 MỤC TIÊU THỰC SỰ SÂU & TÀN KHỐC                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="3-muc-tieu-thuc-su"
          badge="Phần 6: Thực chất Tài chính"
          icon={BuildingIcon}
          title="6. 3 Mục Tiêu Thực Sự Sâu & Tàn Khốc Đằng Sau Sáp Nhập"
          subtitle="Tái cấu trúc nợ liên tỉnh, gom đất vàng đại dự án và siết kiệt cùng mọi nguồn thu thuế"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Khi đặt hành động sáp nhập tỉnh vào bức tranh tài khóa nguy kịch, đây không phải là một sự lựa chọn cải cách êm đềm, mà là <strong>một cuộc giải phẫu khẩn cấp trên bàn mổ</strong>:
            </ArticleParagraph>

            <div className="space-y-3.5 my-4">
              {THREE_OBJECTIVES.map((obj) => (
                <div
                  key={obj.num}
                  className="rounded-2xl border border-border/80 dark:border-amber-500/20 bg-card p-4 sm:p-5 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="size-6 rounded-lg bg-amber-100 text-amber-900 font-mono font-bold text-xs flex items-center justify-center border border-amber-300 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30">
                        {obj.num}
                      </span>
                      <div className="text-sm font-bold text-foreground">{obj.title}</div>
                    </div>
                    <Badge variant="outline" className="text-[10px] font-mono text-amber-900 border-amber-300 dark:text-amber-400 dark:border-amber-500/30">
                      {obj.tag}
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pt-1 border-t border-border/40">
                    {obj.desc}
                  </p>
                </div>
              ))}
            </div>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-08.png"
              alt="Đại phẫu trong cơn nguy kịch"
              caption="Hình 8: Đập bỏ cỗ máy cũ, thanh lý tài sản xấu và lắp ráp cỗ máy mới chạy bằng nhiên liệu khác."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: TỐC ĐỘ TRUYỀN LỆNH & CƯỜNG ĐỘ KIỂM SOÁT            */}
        {/* ============================================================ */}
        <ArticleSection
          id="toc-do-va-kiem-soat"
          badge="Phần 7: Cơ chế Vận hành"
          icon={GaugeIcon}
          title="7. Tốc Độ Truyền Lệnh Siêu Tốc & Cơ Chế Kiểm Soát Ngược"
          subtitle="Loại bỏ cấp Huyện: Biến dòng chỉ đạo thành 'đường ống thẳng' và mạng lưới cảm biến dập tắt bất ổn"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trước đây dòng chỉ đạo đi qua: <strong>Trung ương ➔ Tỉnh ➔ Huyện ➔ Xã</strong>. Cấp Huyện đóng vai trò như một bức tường lửa (firewall) vừa giảm tốc, vừa lọc và bóp méo mệnh lệnh vì lợi ích cục bộ.
            </ArticleParagraph>

            <ArticleParagraph>
              Bằng cách xóa sổ hoàn toàn cấp Huyện, dòng lệnh trở thành đường ống thẳng trơn láng. Khi cần giải phóng mặt bằng cho đại dự án, lệnh từ Chủ tịch Tỉnh bắn thẳng xuống Chủ tịch Xã thi hành ngay lập tức, không còn phải qua khâu đàm phán lòng vòng.
            </ArticleParagraph>

            {/* EvilChart: Đối sánh Mô hình Quản trị 3 Cấp vs 2 Cấp Siêu Tốc */}
            <EvilAdministrativeSpeedChart />

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-09.png"
              alt="Đường ống truyền lệnh thẳng Tỉnh đến Xã"
              caption="Hình 9: Mạng lưới kiểm soát ngược (Feedback loop) phát hiện và dập tắt nguy cơ phản kháng từ trong trứng nước."
            />

            <ArticleCallout variant="info" icon={RadioIcon} title="Hệ thống cảm biến bất ổn xã hội">
              Cấp Xã là nơi trực tiếp tiếp xúc với dân và nảy sinh các điểm nóng đất đai. Việc bỏ bộ lọc cấp Huyện cho phép &ldquo;đầu não&rdquo; Tỉnh nhận thông tin thô theo thời gian thực để dập tắt ngay mọi mâu thuẫn trước khi nó có cơ hội lan rộng ra quy mô liên tỉnh.
            </ArticleCallout>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-10.png"
              alt="Quy hoạch đại dự án hạ tầng"
              caption="Hình 10: Tái quy hoạch vùng liên tỉnh phục vụ các siêu dự án cao tốc, đường sắt và cụm công nghiệp công nghệ cao."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: TÁI CẤU TRÚC NHÂN SỰ & BÀN CỜ HỌ TÔ                */}
        {/* ============================================================ */}
        <ArticleSection
          id="ban-co-nhan-su"
          badge="Phần 8: Quyền lực Thượng tầng"
          icon={LandmarkIcon}
          title="8. Cuộc Sàng Lọc Nhân Sự Cấp Cao & Bàn Cờ Mới"
          subtitle="Tạo lập cơ chế 'Command-and-Control' để đàm phán với đại bàng quốc tế và thanh trừng phe phái cũ"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Danh sách các Bí thư, Chủ tịch mới được chỉ định vào các &ldquo;siêu tỉnh&rdquo; là kết quả của quá trình thanh lọc cực kỳ kỹ lưỡng: Những người được tin tưởng tuyệt đối về lòng trung thành và năng lực thực thi thiết quân luật hành chính.
            </ArticleParagraph>

            <ArticleParagraph>
              Một nhà đầu tư công nghệ tỷ đô từ Mỹ hay châu Âu sẽ muốn làm việc với một <strong>&ldquo;Siêu Bí thư&rdquo; có toàn quyền quyết định</strong> hơn là phải vượt qua hàng chục cửa ải quan liêu ở các tỉnh lẻ. Đồng thời, việc dôi dư nhân sự sau sáp nhập là cơ hội vàng để loại bỏ những cán bộ không cùng phe nhóm ra khỏi hệ thống một cách &ldquo;hợp quy trình&rdquo;.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-11.png"
              alt="Sàng lọc nhân sự cấp cao"
              caption="Hình 11: Bàn cờ quyền lực được tái thiết lập toàn diện dưới sự chỉ huy của Ban tổ chức Trung ương."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: CANH BẠC F1 & HIỆU ỨNG SỤP ĐỔ DOMINO              */}
        {/* ============================================================ */}
        <ArticleSection
          id="canh-bac-f1-va-rui-ro"
          badge="Phần 9: Điểm Yếu Chết Người"
          icon={ShieldAlertIcon}
          title="9. Canh Bạc Xe Đua F1: Tốc Độ Kinh Hoàng Nhưng Cực Kỳ Giòn Tan"
          subtitle="Khi gỡ bỏ toàn bộ lớp đệm an toàn cấp Huyện, một sai lầm nhỏ ở cấp Xã có thể bùng phát thành khủng hoảng toàn vùng"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Mô hình mới đem lại tốc độ siêu phàm nhưng đi kèm với những hiểm họa cấu trúc chết người:
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 my-3">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold text-rose-900 dark:text-rose-400">1. Đầu Não Tỉnh Bị Quá Tải</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Thay vì quản lý 10-15 huyện, Tỉnh phải xử lý chỉ đạo trực tiếp cho hàng trăm xã. Một quyết định sai lầm từ đỉnh sẽ gây tàn phá trên quy mô rộng lớn với tốc độ ánh sáng.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold text-amber-900 dark:text-amber-400">2. Cấp Xã Bị 'Ngộp Thở'</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Cán bộ xã trở thành tấm lá chắn chịu trận trực tiếp: Vừa nhận lệnh dồn dập từ Tỉnh, vừa hứng trọn mọi cơn giận dữ của dân chúng khi bị thu hồi đất đai.
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-2">
                <div className="text-xs font-mono font-bold text-purple-900 dark:text-purple-400">3. Hiệu Ứng Sụp Đổ Domino</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Không còn vùng đệm cấp Huyện, một đốm lửa phản kháng đất đai ở xã sẽ bắn thẳng lên Tỉnh. Nếu xử lý sai, bất mãn sẽ bùng nổ thành khủng hoảng liên tỉnh ngay lập tức.
                </p>
              </ArticleCard>
            </div>

            <ArticleImage
              src="/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/fig-12.png"
              alt="Mô hình rủi ro xe đua F1"
              caption="Hình 12: Đánh đổi sự trì trệ phân tán để lấy cỗ máy F1 tốc độ cao nhưng mong manh, dễ vỡ vụn khi va chạm."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 10: 'ĐÁM MA' CỰU SỨ QUÂN & CÂU HỎI TƯƠNG LAI          */}
        {/* ============================================================ */}
        <ArticleSection
          id="cau-hoi-cuoi-cung"
          badge="Phần 10: Tổng kết & Dự phóng"
          icon={HistoryIcon}
          title="10. Đám Ma Của Bọn Bị Loại Khỏi Cuộc Chơi & Câu Hỏi Cho Tương Lai"
          subtitle="Hàng trăm ngàn quan chức mất ghế không tan vào không khí — Họ là những bóng ma ngầm đe dọa bộ máy mới"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Ít ai thèm nhắc đến số phận của hàng chục, thậm chí hàng trăm ngàn cán bộ cấp huyện, xã bị mất chức, mất quyền, mất bổng lộc sau sáp nhập. Họ không tan biến vào không khí; họ vẫn ở đó trong cộng đồng với mạng lưới quan hệ ngầm, nắm giữ nhiều thông tin nhạy cảm và sự cay cú âm ỉ. <strong>Đám &ldquo;cựu sứ quân&rdquo; này sẽ là nguồn cơn của các vụ rò rỉ tài liệu, phá hoại ngầm và ngáng chân cỗ máy mới.</strong>
            </ArticleParagraph>

            <ArticleQuote
              context="4 Câu hỏi lớn cho tương lai đất nước"
              quote="“Sau khi cỗ máy mới này được hình thành, nó sẽ được dùng để làm gì tiếp theo? Cuộc thanh lý tài sản sẽ diễn ra khốc liệt như thế nào? Dòng vốn mới sẽ được rót vào đâu và ai sẽ thực sự kiểm soát nó? Kẻ chơi cờ sẽ đi nước tiếp theo nào trên bàn cờ đã được dọn dẹp sạch sẽ này?”"
              onCopy={() =>
                handleCopyText(
                  "“Sau khi cỗ máy mới này được hình thành, nó sẽ được dùng để làm gì tiếp theo? Cuộc thanh lý tài sản sẽ diễn ra như thế nào? Kẻ chơi cờ sẽ đi nước tiếp theo nào trên bàn cờ đã dọn dẹp sạch sẽ này?” — Bocchi981",
                  "quote-future-questions"
                )
              }
              copied={copiedQuote === "quote-future-questions"}
            />

            {/* Community Polls */}
            <div className="my-6 space-y-4">
              <div className="rounded-2xl border border-amber-200/90 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-950/20 p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-900 dark:text-amber-400 uppercase">
                  <VoteIcon className="size-4 text-amber-800 dark:text-amber-400" /> Thăm dò 1: Động Lực Cốt Lõi Của Đại Phẫu 1.7.2025
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Theo bạn, nguyên nhân căn cốt nhất thúc đẩy cuộc sáp nhập hành chính chưa từng có này là gì?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Khủng hoảng ngân sách và nhu cầu cấp bách phải tái cấu trúc nợ, thanh lý tài sản đất đai",
                    "Thâu tóm quyền lực tuyệt đối về Trung ương, xóa bỏ hoàn toàn nạn sứ quân cát cứ địa phương",
                    "Dọn đường thu hút vốn đại dự án FDI công nghệ cao và logistics liên tỉnh",
                  ].map((opt, idx) => {
                    const total = poll1Counts.reduce((a, b) => a + b, 0);
                    const pct = Math.round((poll1Counts[idx] / total) * 100);
                    const isSelected = poll1Vote === idx;

                    return (
                      <button
                        key={idx}
                        onClick={() => handleVotePoll1(idx)}
                        disabled={poll1Vote !== null}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                          isSelected
                            ? "border-amber-600 bg-amber-100/80 font-bold text-amber-950 dark:border-amber-500 dark:bg-amber-500/20 dark:text-foreground"
                            : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll1Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll1Vote !== null && (
                            <span className="font-mono text-xs font-bold text-amber-400 shrink-0 ml-2">
                              {pct}% ({poll1Counts[idx].toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-400 uppercase">
                  <VoteIcon className="size-4" /> Thăm dò 2: Dự Báo Rủi Ro Trong 5 Năm Tới
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Bạn lo ngại rủi ro thể chế nào lớn nhất đối với mô hình tập quyền siêu tốc hai cấp này?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Cỗ máy F1 giòn tan: Đỉnh tỉnh quá tải và nguy cơ bùng nổ hiệu ứng sụp đổ Domino khi có biến cố đất đai",
                    "Sự chống phá ngầm, rò rỉ tài liệu và ngáng chân từ lực lượng cán bộ dôi dư mất quyền lợi",
                    "Bộ máy cơ sở cấp Xã bị ngộp thở, dẫn đến đứt gãy dịch vụ hành chính thiết yếu cho người dân",
                  ].map((opt, idx) => {
                    const total = poll2Counts.reduce((a, b) => a + b, 0);
                    const pct = Math.round((poll2Counts[idx] / total) * 100);
                    const isSelected = poll2Vote === idx;

                    return (
                      <button
                        key={idx}
                        onClick={() => handleVotePoll2(idx)}
                        disabled={poll2Vote !== null}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                          isSelected
                            ? "border-blue-500 bg-blue-500/20 font-bold text-foreground"
                            : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll2Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll2Vote !== null && (
                            <span className="font-mono text-xs font-bold text-blue-400 shrink-0 ml-2">
                              {pct}% ({poll2Counts[idx].toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Author Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-8">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground text-sm">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
                <div className="text-[11px] text-muted-foreground font-mono">12 hình ảnh phân tích chất lượng cao được lưu trữ cục bộ</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors shadow-2xs shrink-0"
              >
                <ExternalLinkIcon className="size-3.5" />
                Đọc bài gốc trên Substack
              </Link>
            </div>
          </div>
        </ArticleSection>
      </div>
    </BlogArticleShell>
  );
}
