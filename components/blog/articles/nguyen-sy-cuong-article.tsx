"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ScaleIcon,
  BookOpenIcon,
  ClockIcon,
  AlertTriangleIcon,
  ShieldCheckIcon,
  Share2Icon,
  CheckIcon,
  CopyIcon,
  FlameIcon,
  BuildingIcon,
  UsersIcon,
  RadioIcon,
  SearchIcon,
  ArrowRightIcon,
  ExternalLinkIcon,
  InfoIcon,
  QuoteIcon,
  CompassIcon,
  GlobeIcon,
  FileTextIcon,
  ShieldAlertIcon,
  EyeIcon,
  CalendarIcon,
  MapPinIcon,
  GavelIcon,
  CarIcon,
  SparklesIcon,
  LayersIcon,
  ActivityIcon,
  ChevronRightIcon,
  HelpCircleIcon,
  LockIcon,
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
} from "../blog-article-shell";
import { NguyenSyCuongSlidev } from "../nguyen-sy-cuong-slidev";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "slide-bao-cao", label: "Slide thuyết trình Slidev (10 Slides)", icon: LayersIcon, cat: "Slidev" },
  { id: "tong-quan", label: "Tổng quan & Bản chất sự kiện", icon: SparklesIcon, cat: "Overview" },
  { id: "tieu-su-boi-canh", label: "Tiểu sử & Bối cảnh chính trị", icon: BuildingIcon, cat: "Context" },
  { id: "dien-bien-su-viec", label: "Diễn biến sự việc & Timeline pháp lý", icon: CarIcon, cat: "Incident" },
  { id: "hai-lan-song-truyen-thong", label: "Phản ứng xã hội & Hai làn sóng", icon: RadioIcon, cat: "Media" },
  { id: "danh-gia-tac-dong", label: "6 Đánh giá tác động chuyên sâu", icon: GavelIcon, cat: "Impact" },
  { id: "tom-luoc-ket-luan", label: "Tóm lược & Dự phóng kịch bản", icon: ScaleIcon, cat: "Summary" },
] as const;

/* ------------------------------------------------------------------ */
/* Comparison Cases Data                                              */
/* ------------------------------------------------------------------ */

const CASE_COMPARISONS = [
  {
    caseName: "Vụ Nguyễn Sỹ Cương (2025–2026)",
    suspect: "Nguyễn Sỹ Cương (64 tuổi) — Cựu ĐBQH Khóa XIII, XIV, Cựu Chánh TT Bộ Nội vụ",
    vehicle: "BMW X3 30H-369.09",
    victim: "Nữ sinh 18 tuổi tử vong (Đỗ Ngọc Phương Thùy)",
    duration: "14+ tháng chưa khởi tố (Tính đến tháng 8/2026)",
    procedureStatus: "Chưa công bố hình ảnh, chưa khởi tố bị can, chưa có quyết định tố tụng công khai",
    color: "border-blue-500/40 bg-blue-500/10 text-blue-400",
    badge: "Vụ việc đang nghiên cứu",
  },
  {
    caseName: "Vụ Nguyễn Văn Sáu (Hà Nội)",
    suspect: "Nguyễn Văn Sáu — Cựu Phó Cục trưởng Cảnh sát PCTP về Môi trường (C05)",
    vehicle: "Ô tô con cá nhân",
    victim: "1 người tử vong, 2 người bị thương",
    duration: "Khoảng 3 tháng",
    procedureStatus: "Khởi tố vụ án, khởi tố bị can theo đúng quy trình tố tụng tiêu chuẩn",
    color: "border-amber-500/40 bg-amber-500/10 text-amber-400",
    badge: "Đối chiếu tố tụng nhanh",
  },
  {
    caseName: "Vụ Nữ sinh 14 tuổi (Vĩnh Long)",
    suspect: "Đối tượng dân sự thông thường",
    vehicle: "Xe gắn máy / Ô tô địa phương",
    victim: "Nữ sinh 14 tuổi tử vong",
    duration: "Khôi phục điều tra sau khi bị từ chối 2 lần",
    procedureStatus: "Viện kiểm sát nhân dân Tối cao trực tiếp can thiệp ra lệnh phục hồi điều tra",
    color: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    badge: "VKSND Tối cao can thiệp",
  },
  {
    caseName: "Vụ Lý Cương (Hà Bắc, Trung Quốc 2010)",
    suspect: "Lý Khởi Minh (con trai Phó Cục trưởng Công an Lý Cương)",
    vehicle: "Volkswagen Magotan",
    victim: "1 nữ sinh tử vong, 1 sinh viên bị thương nặng",
    duration: "Xử lý trong vòng vài tuần đến vài tháng",
    procedureStatus: "Truyền hình quốc gia phát sóng lời xin lỗi; tuyên án 6 năm tù sau 3 tháng",
    color: "border-rose-500/40 bg-rose-500/10 text-rose-400",
    badge: "Bài học khủng hoảng quốc tế",
  },
];

/* ------------------------------------------------------------------ */
/* Comparative Matrix: Nguyễn Sỹ Cương vs. Lý Cương                   */
/* ------------------------------------------------------------------ */

const LI_GANG_COMPARISON = [
  {
    category: "Hành vi sau tai nạn & Ứng xử truyền thông",
    details: [
      "Vụ Lý Cương: Thủ phạm thét lớn 'Bố tôi là Lý Cương', cố lái xe bỏ chạy nhưng bị chặn giữ ngay tại cổng trường.",
      "Vụ Nguyễn Sỹ Cương: Người điều khiển rời khỏi hiện trường; con trai là ca sĩ Lâm Phúc đăng bài gay gắt quy kết người dùng mạng 'chống phá'.",
    ],
  },
  {
    category: "Phản ứng của cơ quan chức năng & Tuyên giáo",
    details: [
      "Vụ Lý Cương: Ban Tuyên giáo TƯ Trung Quốc ban đầu hạn chế tin tức, nhưng CCTV sau đó phát sóng Lý Cương khóc xin lỗi công khai, xoa dịu dư luận.",
      "Vụ Nguyễn Sỹ Cương: Báo chí chính thống hoàn toàn im lặng sau các bản tin ban đầu viết tắt 'N.S.C.'; các nền tảng số bị yêu cầu ẩn từ khóa.",
    ],
  },
  {
    category: "Kết quả xử lý tố tụng & Trách nhiệm pháp lý",
    details: [
      "Vụ Lý Cương: Khởi tố nhanh chóng, Lý Khởi Minh bị tuyên 6 năm tù, bồi thường cho gia đình nạn nhân.",
      "Vụ Nguyễn Sỹ Cương: Sau hơn 14 tháng chưa có quyết định khởi tố bị can công khai, tạo ra khoảng trống niềm tin thể chế kéo dài.",
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Main Article Component                                              */
/* ------------------------------------------------------------------ */

export function NguyenSyCuongArticle() {
  const [activeCompareIdx, setActiveCompareIdx] = useState(0);
  const [activeWaveTab, setActiveWaveTab] = useState<"wave1" | "wave2">("wave2");
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="blue"
      topicLabel="Tư pháp & Thể chế"
      readTime="16 phút đọc"
    >
      {/* ============================================================ */}
      {/* SECTION 0: Slide Thuyết Trình Slidev (10 Slides Tóm Tắt)     */}
      {/* ============================================================ */}
      <ArticleSection
        id="slide-bao-cao"
        badge="Slidev Presentation Deck"
        title="Tóm Tắt Toàn Diện: Slide Báo Cáo Nghiên Cứu"
        subtitle="Bộ slide trình chiếu tương tác 10 trang phân tích đa chiều về vụ việc, diễn biến xử lý, phản ứng xã hội và bài học tính chính danh."
        icon={LayersIcon}
        themeColor="blue"
      >
        {/* Interactive Slidev Presentation Component */}
        <NguyenSyCuongSlidev />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 1: Tổng quan & Bản chất sự kiện                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="tong-quan"
        badge="Tổng quan nghiên cứu"
        title="1. Bản chất sự kiện & Giới hạn tác động chính trị"
        icon={SparklesIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5">
          {/* Editorial Hero Visual Banner */}
          <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-black/60 group shadow-md">
            <img
              src="/images/blog/nguyen-sy-cuong-cover.jpg"
              alt="Biểu tượng Cán cân Tư pháp và Thể chế tại Hà Nội"
              className="w-full h-52 sm:h-80 object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-zinc-300 font-mono">
              <span className="flex items-center gap-1.5 font-medium">
                <ScaleIcon className="size-4 text-blue-400" />
                Ảnh minh họa nghiên cứu: Thể chế tư pháp & Nguyên tắc Thượng tôn pháp luật
              </span>
              <Badge variant="outline" className="text-[10px] border-blue-400/40 text-blue-300 bg-blue-950/80 hidden sm:inline-flex">
                Policy Insights Desk
              </Badge>
            </div>
          </div>

          <ArticleParagraph>
            Vụ việc <strong className="text-blue-400 font-bold">Nguyễn Sỹ Cương</strong> — cựu đại biểu Quốc hội điều khiển xe BMW tông tử vong một nữ sinh 18 tuổi tại Hà Nội ngày 30/5/2025 nhưng sau hơn 14 tháng chưa bị khởi tố — về bản chất là một{" "}
            <strong className="text-foreground underline decoration-blue-500/40 underline-offset-4 font-bold">
              sự kiện pháp luật - truyền thông có tính biểu tượng cao
            </strong>
            , phản ánh sự giằng co căng thẳng giữa cơ chế kiểm duyệt thông tin, đặc quyền của giới chức và niềm tin công chúng, chứ không phải một biến cố có khả năng định hình sinh mạng của chế độ chính trị Việt Nam.
          </ArticleParagraph>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <ArticleCallout
              variant="warning"
              title="Cấp độ Tác động Thực tế"
              icon={AlertTriangleIcon}
            >
              Tác động sâu sắc đến <strong className="text-foreground font-semibold">uy tín của bộ máy tư pháp và hệ thống truyền thông nhà nước</strong> ở mức độ chính sách - xã hội và niềm tin thế hệ trẻ.
            </ArticleCallout>

            <ArticleCallout
              variant="info"
              title="Phạm trù Đánh giá Thể chế"
              icon={ShieldCheckIcon}
            >
              Trong khuôn khổ kiểm soát của ĐCSVN, vụ việc nằm ở phạm trù <strong className="text-foreground font-semibold">"sự cố niềm tin"</strong>, chưa chuyển hóa thành khủng hoảng chính trị tồn vong chế độ.
            </ArticleCallout>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: Tiểu sử và bối cảnh chính trị                     */}
      {/* ============================================================ */}
      <ArticleSection
        id="tieu-su-boi-canh"
        badge="Hồ sơ nhân vật"
        title="2. Tiểu sử & Bối cảnh chính trị của Nguyễn Sỹ Cương"
        icon={BuildingIcon}
        themeColor="indigo"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <ArticleCard className="md:col-span-2 space-y-4">
            <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <GavelIcon className="size-5 text-blue-400" />
              Quá trình công tác & Học vị
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
              Nguyễn Sỹ Cương sinh ngày <strong className="text-foreground">3/11/1961</strong> tại Khương Đình, Thanh Xuân, Hà Nội. Ông sở hữu bằng Cử nhân Đại học Luật, là thanh tra viên cao cấp, cao cấp lý luận chính trị và gia nhập ĐCSVN ngày 17/12/1986.
            </p>
            <ul className="space-y-2 text-sm sm:text-base text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2008–2011:</strong> Chánh Thanh tra Bộ Nội vụ.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2011–2016:</strong> Đại biểu Quốc hội khóa XIII (Đoàn Ninh Thuận), Ủy viên Thường trực Ủy ban Pháp luật.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2016–2021:</strong> Đại biểu Quốc hội khóa XIV, Phó Chủ nhiệm Ủy ban Đối ngoại của Quốc hội, Chủ tịch Nhóm nghị sĩ hữu nghị Việt Nam – Thổ Nhĩ Kỳ.</span>
              </li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="indigo" className="flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400">
                Mạng lưới Chính trị Gia đình
              </span>
              <h4 className="text-sm sm:text-base font-bold text-foreground mt-1.5">Yếu tố Vợ & Con trai</h4>
              <div className="mt-3 space-y-2.5 text-sm text-muted-foreground leading-relaxed">
                <p>
                  <strong className="text-foreground">Vợ: Bà Lâm Thị Phương Thanh</strong> — Ủy viên Trung ương Đảng, giữ chức Bộ trưởng Bộ Văn hóa, Thể thao và Du lịch (bổ nhiệm 8/4/2026).
                </p>
                <p>
                  <strong className="text-foreground">Con trai: Nguyễn Lâm Phúc</strong> — Ca sĩ chuyên nghiệp (nghệ danh Lâm Phúc).
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/30 p-3 text-xs sm:text-sm text-indigo-300 font-medium">
              Vị thế quyền lực gia đình là tâm điểm chú ý trong làn sóng dư luận tháng 8/2026.
            </div>
          </ArticleCard>
        </div>

        {/* Nghịch lý tư pháp: Trích dẫn Quốc hội 2020 */}
        <ArticleQuote
          context="Nghịch lý Lịch sử: Phát ngôn bảo vệ ngành Tư pháp (15/6/2020)"
          quote="Trong nhiệm kỳ Quốc hội, ông Cương nổi tiếng với hình tượng 'nói thẳng', chất vấn gay gắt về tai nạn giao thông và trục lợi chính sách. Đặc biệt ngày 15/6/2020, khi ĐBQH Lưu Bình Nhưỡng nêu 'chưa bao giờ niềm tin vào ngành tư pháp thấp như hiện nay', chính ông Cương đã gay gắt phản bác, gọi đó là 'phủ nhận trắng trợn ngành tư pháp'. Sự trớ trêu xuất hiện khi chính ông về sau lại chưa bị truy cứu trách nhiệm sau tai nạn chết người."
          onCopy={() =>
            handleCopyText(
              "Ngày 15/6/2020, khi ĐBQH Lưu Bình Nhưỡng nhận định 'chưa bao giờ niềm tin vào ngành tư pháp thấp như hiện nay', ông Nguyễn Sỹ Cương đã phản bác, gọi nhận định này là 'phủ nhận trắng trợn ngành tư pháp'.",
              "quote-1"
            )
          }
          copied={copiedQuote === "quote-1"}
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: Diễn biến sự việc & Timeline pháp lý             */}
      {/* ============================================================ */}
      <ArticleSection
        id="dien-bien-su-viec"
        badge="Hồ sơ vụ án & Đối chiếu tố tụng"
        title="3. Diễn biến vụ tai nạn & Cơ sở pháp lý"
        icon={CarIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5">
          {/* Timeline Steps */}
          <div className="space-y-4 text-sm sm:text-base text-muted-foreground">
            <div className="flex gap-3.5 items-start">
              <Badge variant="outline" className="shrink-0 mt-0.5 border-blue-500/40 text-blue-400 bg-blue-500/10 font-mono text-xs px-2.5 py-0.5">
                13:15 · 30/5/2025
              </Badge>
              <div className="leading-relaxed">
                <strong className="text-foreground">Hiện trường tai nạn:</strong> Chiếc BMW X3 màu đen, biển số <span className="font-mono text-blue-400 font-bold">30H-369.09</span> chạy trên đường Nguyễn Huy Tự (phường Bạch Đằng, Hai Bà Trưng, Hà Nội) bất ngờ lao sang làn ngược chiều với tốc độ cao, tông trực diện xe máy chở 2 cha con đi đúng chiều.
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <Badge variant="outline" className="shrink-0 mt-0.5 border-rose-500/40 text-rose-400 bg-rose-500/10 font-mono text-xs px-2.5 py-0.5">
                Hậu quả
              </Badge>
              <div className="leading-relaxed">
                Người cha (ông Đỗ Việt Hùng) gãy chân; con gái 18 tuổi (<strong className="text-foreground">Đỗ Ngọc Phương Thùy</strong>, sinh năm 2007, tên thường gọi Mina) bị đứt lìa chân phải, nguy kịch. Chiếc BMW đâm vào gốc cây số 55 biến dạng đầu xe.
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <Badge variant="outline" className="shrink-0 mt-0.5 border-amber-500/40 text-amber-400 bg-amber-500/10 font-mono text-xs px-2.5 py-0.5">
                7/6/2025
              </Badge>
              <div className="leading-relaxed">
                Nạn nhân Đỗ Ngọc Phương Thùy tử vong tại bệnh viện sau 8 ngày cấp cứu, chỉ ít ngày trước kỳ thi tốt nghiệp THPT. Lễ viếng tổ chức ngày 11/6 tại Nhà tang lễ Quốc gia.
              </div>
            </div>

            <div className="flex gap-3.5 items-start">
              <Badge variant="outline" className="shrink-0 mt-0.5 border-emerald-500/40 text-emerald-400 bg-emerald-500/10 font-mono text-xs px-2.5 py-0.5">
                Tố tụng hiện tại
              </Badge>
              <div className="leading-relaxed">
                Hồ sơ được chuyển sang Cơ quan CSĐT Công an TP. Hà Nội. Báo chí trong nước chỉ đưa tên viết tắt <span className="font-mono text-foreground font-bold">"N.S.C."</span> (sinh năm 1961). Sau hơn <strong className="text-foreground">14 tháng</strong>, ông Cương vẫn chưa bị bắt giam hay khởi tố công khai.
              </div>
            </div>
          </div>

          {/* Legal Code Box */}
          <ArticleCallout
            variant="info"
            title="Đối chiếu Điều 147 Bộ luật Tố tụng Hình sự 2015"
            icon={GavelIcon}
          >
            <p className="leading-relaxed">
              Theo <strong className="text-foreground">Điều 147 BLTTHS 2015</strong>, cơ quan điều tra phải ra một trong ba quyết định (Khởi tố vụ án hình sự, Không khởi tố vụ án, hoặc Tạm đình chỉ giải quyết) trong thời hạn <span className="font-bold text-foreground">20 ngày</span> kể từ khi tiếp nhận tố giác. Trường hợp phức tạp có thể gia hạn 2 lần nhưng <strong className="text-amber-400">tối đa không quá 4 tháng</strong>.
            </p>
            <div className="text-xs sm:text-sm text-blue-300 font-mono pt-1">
              * Về mặt pháp lý: Do đã kết thúc nhiệm kỳ ĐBQH từ năm 2021, ông Nguyễn Sỹ Cương hiện là công dân bình thường, không còn quyền miễn trừ tư pháp.
            </div>
          </ArticleCallout>
        </ArticleCard>

        {/* Interactive Case Comparison Switcher */}
        <div className="space-y-3.5">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <LayersIcon className="size-4 text-blue-400" />
            <span>Đối chiếu quy trình tố tụng với các vụ việc tương tự</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CASE_COMPARISONS.map((c, idx) => (
              <button
                key={c.caseName}
                onClick={() => setActiveCompareIdx(idx)}
                className={cn(
                  "rounded-xl p-3 text-left transition-all duration-200 cursor-pointer border",
                  activeCompareIdx === idx
                    ? "liquid-glass border-blue-500/50 bg-blue-500/10 text-foreground font-bold shadow-sm"
                    : "liquid-glass-subtle border-white/10 text-muted-foreground hover:text-foreground hover:border-white/20 font-medium"
                )}
              >
                <div className="text-[11px] font-mono text-muted-foreground truncate">{c.badge}</div>
                <div className="text-xs sm:text-sm font-bold truncate mt-0.5">{c.caseName}</div>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeCompareIdx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <ArticleCard variant="blue" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
                  <h4 className="text-base font-bold text-foreground">{CASE_COMPARISONS[activeCompareIdx].caseName}</h4>
                  <Badge variant="outline" className="text-xs font-mono border-blue-500/40 text-blue-400 bg-blue-500/10 px-2.5 py-0.5">
                    {CASE_COMPARISONS[activeCompareIdx].badge}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Người liên quan:</span>
                    <p className="font-semibold text-foreground mt-0.5 leading-relaxed">{CASE_COMPARISONS[activeCompareIdx].suspect}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Hậu quả & Nạn nhân:</span>
                    <p className="font-semibold text-foreground mt-0.5 leading-relaxed">{CASE_COMPARISONS[activeCompareIdx].victim}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Thời gian xử lý tố tụng:</span>
                    <p className="font-mono font-bold text-blue-400 mt-0.5">{CASE_COMPARISONS[activeCompareIdx].duration}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-xs uppercase tracking-wider font-semibold">Tình trạng thực thi:</span>
                    <p className="font-semibold text-foreground mt-0.5 leading-relaxed">{CASE_COMPARISONS[activeCompareIdx].procedureStatus}</p>
                  </div>
                </div>
              </ArticleCard>
            </motion.div>
          </AnimatePresence>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: Phản ứng xã hội & Hai làn sóng truyền thông       */}
      {/* ============================================================ */}
      <ArticleSection
        id="hai-lan-song-truyen-thong"
        badge="Phân tích Truyền thông & Mạng Xã hội"
        title="4. Phản ứng xã hội & Hai làn sóng truyền thông"
        icon={RadioIcon}
        themeColor="blue"
      >
        {/* Interactive Wave Switcher */}
        <div className="flex rounded-xl liquid-glass-subtle p-1 border border-white/10">
          <button
            onClick={() => setActiveWaveTab("wave1")}
            className={cn(
              "flex-1 rounded-lg py-2.5 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer",
              activeWaveTab === "wave1"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            )}
          >
            Làn sóng thứ nhất (Tháng 5–6/2025)
          </button>
          <button
            onClick={() => setActiveWaveTab("wave2")}
            className={cn(
              "flex-1 rounded-lg py-2.5 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer",
              activeWaveTab === "wave2"
                ? "bg-blue-600 text-white shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
            )}
          >
            Làn sóng thứ hai (Tháng 8/2026) — Bùng nổ đa nền tảng
          </button>
        </div>

        {activeWaveTab === "wave1" ? (
          <ArticleCard className="space-y-3.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
            <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <FlameIcon className="size-4.5 text-amber-500" />
              Giai đoạn 1: Bất bình ban đầu & Nghi vấn "chìm xuồng"
            </h3>
            <p>
              Sự việc ban đầu gây phẫn nộ trên mạng xã hội sau thông tin nữ sinh tử vong. Tuy nhiên, báo chí chính thống đưa tin rất dè dặt, sử dụng tên viết tắt "N.S.C." và không cập nhật tiến trình điều tra.
            </p>
            <p>
              Cư dân mạng đặt nghi vấn về nguồn gốc chiếc xe BMW đắt tiền khi đối chiếu với mức lương công chức nhà nước. Con trai ông Cương là ca sĩ Lâm Phúc đã đăng bài phản bác gay gắt, cáo buộc người chỉ trích là "phản động", "chống phá" với ngôn từ đe dọa, khiến dư luận thêm bức xúc trước khi vụ việc dần lắng xuống vì thiếu thông tin tiếp nối.
            </p>
          </ArticleCard>
        ) : (
          <ArticleCard variant="blue" className="space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
            <h3 className="text-sm sm:text-base font-bold text-blue-400 flex items-center gap-2">
              <RadioIcon className="size-4.5 text-blue-400" />
              Giai đoạn 2: Chuỗi kích hoạt domino & "Cây Công Lý" (Tháng 8/2026)
            </h3>

            {/* Justice Tree Memorial Visual */}
            <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-white/10 bg-black/60 group my-3 shadow-md">
              <img
                src="/images/blog/justice-tree-memorial.jpg"
                alt="Hiện trường tưởng niệm tại Cây Công Lý số 55 Nguyễn Huy Tự, Hà Nội"
                className="w-full h-48 sm:h-72 object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-zinc-300 font-mono">
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPinIcon className="size-3.5 text-amber-400" />
                  Biểu tượng "Cây Công Lý" (55 Nguyễn Huy Tự, Hà Nội) — Hoa và nến tưởng niệm nạn nhân Mina
                </span>
                <Badge variant="outline" className="text-[10px] border-amber-400/40 text-amber-300 bg-black/80 hidden sm:inline-flex">
                  Tháng 8/2026
                </Badge>
              </div>
            </div>

            <div className="space-y-3 text-foreground/90">
              <div className="flex gap-2.5">
                <span className="text-blue-400 font-bold shrink-0">1. Ngòi nổ văn hóa:</span>
                <span className="text-muted-foreground">Sau khi bà Lâm Thị Phương Thanh nhậm chức Bộ trưởng Bộ VHTTDL (8/4/2026), việc cơ quan chức năng yêu cầu rapper MCK gỡ album đã dẫn dắt cộng đồng người hâm mộ phát hiện mối liên hệ gia đình với ca sĩ Lâm Phúc.</span>
              </div>
              <div className="flex gap-2.5">
                <span className="text-blue-400 font-bold shrink-0">2. Bùng nổ Threads:</span>
                <span className="text-muted-foreground">Ngày 12/8/2026, từ khóa <strong className="text-foreground">"Nguyễn Sỹ Cương"</strong> lọt Top thịnh hành Threads với hơn 1 triệu bài viết, nhanh chóng lan rộng sang VOZ, Reddit, Facebook, TikTok và YouTube.</span>
              </div>
              <div className="flex gap-2.5">
                <span className="text-blue-400 font-bold shrink-0">3. Biểu tượng "Cây Công Lý":</span>
                <span className="text-muted-foreground">Cư dân mạng đánh dấu gốc cây số 55 Nguyễn Huy Tự trên Google Maps là <em>"Cây BMW NSC 30525"</em> với hàng nghìn lượt đánh giá 5 sao, kêu gọi đặt hoa tưởng niệm nạn nhân Mina. Chiều 14/8, hoa bị thu dọn dưới sự giám sát của lực lượng chức năng.</span>
              </div>
            </div>
          </ArticleCard>
        )}
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: 6 Đánh giá tác động chính trị - xã hội            */}
      {/* ============================================================ */}
      <ArticleSection
        id="danh-gia-tac-dong"
        badge="Phân tích Tác động Đa chiều"
        title="5. 6 Đánh giá tác động chính trị - xã hội chuyên sâu"
        icon={GavelIcon}
        themeColor="blue"
      >
        {/* Dimension 1: Uy tín tư pháp */}
        <ArticlePillarCard
          pillarNumber="1"
          title="Tác động đến uy tín tư pháp và nguyên tắc thượng tôn pháp luật"
          badgeColor="blue"
        >
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Vụ việc bộc lộ khoảng cách sâu sắc giữa các quy định của Bộ luật Tố tụng Hình sự và thực tế thi hành. Khi một cựu ĐBQH có thân nhân là Bộ trưởng – Ủy viên Trung ương Đảng gây tai nạn chết người nhưng sau 14 tháng chưa có quyết định tố tụng công khai, công chúng có cơ sở vững chắc để nghi ngờ tính bình đẳng trước pháp luật.
          </p>
          <div className="rounded-xl border border-white/10 bg-card/80 p-3.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Đối chiếu BTI 2026:</strong> Báo cáo Chỉ số Chuyển đổi Bertelsmann 2026 nhận định các chiến dịch chống tiêu cực tại Việt Nam thường có nguy cơ hoạt động như công cụ nội bộ nếu không thể xử lý triệt để các vấn đề tham nhũng mang tính cấu trúc.
          </div>
        </ArticlePillarCard>

        {/* Dimension 2: Nghịch lý kiểm duyệt */}
        <ArticlePillarCard
          pillarNumber="2"
          title="Uy tín truyền thông nhà nước & Nghịch lý của chiến lược kiểm duyệt"
          badgeColor="indigo"
        >
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Chiến lược im lặng của báo chí chính thống cùng yêu cầu các nền tảng mạng xã hội hạn chế hiển thị — do chính cơ quan của người có quan hệ gia đình quản lý — đã gây phản ứng ngược (hiệu ứng Streisand). Sự im lặng không làm giảm quan tâm mà trở thành chất xúc tác khiến làn sóng thứ hai bùng nổ đa nền tảng và vươn tầm quốc tế hóa qua nhiều bản dịch.
          </p>
        </ArticlePillarCard>

        {/* Dimension 3: Niềm tin giới trẻ */}
        <ArticlePillarCard
          pillarNumber="3"
          title="Niềm tin xã hội & Sự chuyển dịch nhận thức của thế hệ trẻ"
          badgeColor="emerald"
        >
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Chủ thể phản ứng lần này phần lớn là giới trẻ Gen Z trên Threads và Reddit — những không gian số phi tập trung. Đáng chú ý, cảm xúc không chỉ dừng ở sự phẫn nộ với một vụ tai nạn cá nhân mà chuyển dịch sang phản biện các vấn đề cấu trúc: đặc quyền gia thế, sự bất bình đẳng tư pháp và giới hạn tự do biểu đạt văn hóa.
          </p>
        </ArticlePillarCard>

        {/* Dimension 4: Bối cảnh "Đốt lò" */}
        <ArticlePillarCard
          pillarNumber="4"
          title="Đặt trong bối cảnh chiến dịch chống tham nhũng dưới sự lãnh đạo của Tô Lâm"
          badgeColor="amber"
        >
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Vụ việc diễn ra khi Tổng Bí thư Tô Lâm tiếp tục đẩy mạnh công cuộc phòng chống tham nhũng với cam kết "không có vùng cấm, không có ngoại lệ". Việc một cựu quan chức cấp cao chưa bị xử lý sau một vụ việc rõ ràng như tai nạn giao thông tạo ra sự tương phản với thông điệp chính thức, đe dọa làm tổn thương tính chính danh của chiến dịch.
          </p>
        </ArticlePillarCard>

        {/* Dimension 5: So sánh Lý Cương (Trung Quốc 2010) */}
        <ArticlePillarCard
          pillarNumber="5"
          title="So sánh quốc tế: Bài học từ 'Vụ tai nạn Lý Cương' (Trung Quốc 2010)"
          badgeColor="red"
        >
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Vụ tai nạn năm 2010 tại Đại học Hà Bắc khi Lý Khởi Minh thét lớn <em className="text-foreground font-bold">"Bố ta là Lý Cương!"</em> đã trở thành biểu tượng toàn cầu về đặc quyền quan chức. So sánh hai trường hợp giúp nhận diện rõ sự khác biệt trong chiến lược quản trị khủng hoảng:
          </p>

          <div className="space-y-3 pt-1">
            {LI_GANG_COMPARISON.map((item, idx) => (
              <div key={idx} className="liquid-glass-subtle rounded-xl p-4 space-y-2 border border-white/10 bg-card/40">
                <h4 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
                  <GlobeIcon className="size-4 text-blue-400" />
                  {item.category}
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-muted-foreground">
                  {item.details.map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-blue-400 font-bold">•</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </ArticlePillarCard>

        {/* Dimension 6: Giới hạn phương pháp luận */}
        <ArticlePillarCard
          pillarNumber="6"
          title="Ba giới hạn phương pháp luận trong nghiên cứu chính sách"
          badgeColor="slate"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs sm:text-sm text-muted-foreground">
            <div className="liquid-glass-subtle rounded-xl p-4 space-y-1.5 border border-white/10 bg-card/40">
              <span className="font-bold text-foreground">1. Nguồn tin chính thống:</span>
              <p className="leading-relaxed">Thông tin chính thức từ cơ quan chức năng còn hạn chế, nhiều dữ liệu dựa trên nguồn quan sát xã hội và truyền thông hải ngoại.</p>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-4 space-y-1.5 border border-white/10 bg-card/40">
              <span className="font-bold text-foreground">2. Độ trễ chính sách:</span>
              <p className="leading-relaxed">Cần thêm thời gian quan sát các động thái tố tụng và xử lý kỷ luật của Đảng trong các tuần tới.</p>
            </div>
            <div className="liquid-glass-subtle rounded-xl p-4 space-y-1.5 border border-white/10 bg-card/40">
              <span className="font-bold text-foreground">3. Khác biệt thể chế:</span>
              <p className="leading-relaxed">Mô hình so sánh quốc tế (như Trung Quốc 2010) chỉ mang tính đối chiếu tham khảo do bối cảnh kinh tế - xã hội có sự khác biệt.</p>
            </div>
          </div>
        </ArticlePillarCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: Tóm lược & Dự phóng kịch bản                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="tom-luoc-ket-luan"
        badge="Kết luận & Dự phóng"
        title="6. Tóm lược & Khả năng vận hành của hệ thống"
        icon={ScaleIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5 text-sm sm:text-base leading-relaxed text-foreground/90">
          <ArticleParagraph>
            Vụ Nguyễn Sỹ Cương hội tụ ba yếu tố làm nên tính biểu tượng: <strong className="text-foreground">Cựu ĐBQH từng tham gia làm luật</strong>, <strong className="text-foreground">tai nạn gây chết người có nạn nhân trẻ tuổi dễ gây đồng cảm</strong>, và <strong className="text-foreground">phản ứng chính thức bất thường</strong> (im lặng kéo dài về mặt tố tụng, kiểm duyệt mạng xã hội do chính cơ quan của thân nhân người liên quan thực hiện).
          </ArticleParagraph>

          <ArticleCallout
            variant="info"
            title="Dự báo Kịch bản Khả dĩ nhất (Most Probable Scenario):"
          >
            <p className="leading-relaxed sm:leading-7 text-muted-foreground">
              Trong cấu trúc thể chế hiện hành, các phong trào tự phát trên không gian mạng chưa đủ sức trở thành khủng hoảng chính trị đe dọa sinh mạng chế độ. Khả năng cao nhất là hệ thống sẽ thực hiện các bước <strong className="text-foreground">"gỡ rối" vào thời điểm thích hợp</strong> (như công bố khởi tố theo đúng luật, thực hiện các biện pháp kỷ luật hoặc điều chỉnh nhân sự) để tái lập uy tín tư pháp mà không làm xáo trộn cấu trúc quyền lực, đồng thời tiếp tục hoàn thiện các cơ chế quản trị thông tin không gian mạng.
            </p>
          </ArticleCallout>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-xs sm:text-sm text-muted-foreground border-t border-border/40">
            <span className="font-mono">Tài liệu tham khảo: Điều 147 BLTTHS 2015, BTI 2026, Tư liệu Quốc hội khóa XIV.</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const mainEl = document.querySelector("main.overflow-y-auto") as HTMLElement | null;
                if (mainEl) {
                  mainEl.scrollTo({ top: 0, behavior: "smooth" });
                }
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rounded-full text-xs h-8 gap-1.5 shadow-2xs cursor-pointer border-white/10 hover:bg-muted/40"
            >
              <span>Lên đầu trang</span>
              <ChevronRightIcon className="size-3.5 -rotate-90" />
            </Button>
          </div>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
