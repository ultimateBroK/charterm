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
  TrendingDownIcon,
  ShieldXIcon,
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
  type BlogSectionItem,
} from "../blog-article-shell";
import { NguyenSyCuongSlidev } from "../nguyen-sy-cuong-slidev";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "slide-bao-cao", label: "Slide thuyết trình Slidev (10 Slides)", icon: LayersIcon, cat: "Slidev", badge: "Slide" },
  { id: "tong-quan", label: "Tổng quan & Bản chất sự kiện", icon: SparklesIcon, cat: "Tổng quan" },
  { id: "timeline-14-thang", label: "Timeline 14 tháng & Bước ngoặt Thời sự 17/8/2026", icon: ClockIcon, cat: "Dòng sự kiện" },
  { id: "giai-ma-phap-ly", label: "Giải mã pháp lý: Điều 260 vs. Điều 29 Khoản 3 BLHS", icon: GavelIcon, cat: "Pháp lý" },
  { id: "mang-luoi-quyen-luc", label: "Mạng lưới quyền lực & Nghịch lý thể chế", icon: BuildingIcon, cat: "Thể chế" },
  { id: "cuoc-chien-truyen-thong", label: "Cuộc chiến truyền thông & Nhãn dán 'Phản động'", icon: RadioIcon, cat: "Truyền thông" },
  { id: "phan-ung-xa-hoi", label: "Phản ứng xã hội, 'Cây Công Lý' & Gen Z", icon: MapPinIcon, cat: "Xã hội" },
  { id: "tac-dong-chinh-danh", label: "Tác động tính chính danh & Sự tồn vong chế độ", icon: ScaleIcon, cat: "Chính danh" },
  { id: "so-sanh-quoc-te", label: "So sánh quốc tế: Bài học vụ Lý Cương (TQ 2010)", icon: GlobeIcon, cat: "Quốc tế" },
  { id: "du-bao-ket-luan", label: "Dự báo kịch bản & Tổng kết nghiên cứu", icon: ShieldCheckIcon, cat: "Dự báo & Kết luận" },
];

/* ------------------------------------------------------------------ */
/* Comparison Cases Data                                              */
/* ------------------------------------------------------------------ */

const CASE_COMPARISONS = [
  {
    caseName: "Vụ Nguyễn Sỹ Cương (Hà Nội, 2025–2026)",
    suspect: "Nguyễn Sỹ Cương (64 tuổi) — Cựu ĐBQH Khóa XIII-XIV, Cựu Chánh TT Bộ Nội vụ",
    vehicle: "BMW X3 30H-369.09 (Lấn làn ngược chiều)",
    victim: "Nữ sinh 18 tuổi tử vong (Đỗ Ngọc Phương Thùy), cha gãy chân",
    duration: "14+ tháng im lặng; 17/8/2026 công bố 'gia đình bãi nại đề nghị miễn TNHS'",
    procedureStatus: "Không bắt giam, không khởi tố công khai suốt 14 tháng; vận dụng Đ29 K3 BLHS",
    color: "border-blue-500/40 bg-blue-500/10 text-blue-400",
    badge: "Vụ án nghiên cứu",
  },
  {
    caseName: "Vụ Nguyễn Văn Sáu (Hà Nội)",
    suspect: "Nguyễn Văn Sáu — Cựu Phó Cục trưởng Cảnh sát PCTP về Môi trường (C05)",
    vehicle: "Ô tô con cá nhân",
    victim: "1 người tử vong, 2 người bị thương",
    duration: "Khoảng 3 tháng",
    procedureStatus: "Khởi tố vụ án, khởi tố bị can và đưa ra xét xử công khai theo đúng hạn",
    color: "border-amber-500/40 bg-amber-500/10 text-amber-400",
    badge: "Đối chiếu tố tụng chuẩn",
  },
  {
    caseName: "Vụ Nữ sinh 14 tuổi (Vĩnh Long)",
    suspect: "Đối tượng dân sự bình thường",
    vehicle: "Xe gắn máy / Phương tiện cơ giới",
    victim: "Nữ sinh 14 tuổi tử vong",
    duration: "Phục hồi điều tra sau khi địa phương đình chỉ 2 lần",
    procedureStatus: "Viện kiểm sát nhân dân Tối cao can thiệp trực tiếp để phục hồi điều tra",
    color: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    badge: "VKSND Tối cao can thiệp",
  },
  {
    caseName: "Vụ Lý Cương (Hà Bắc, Trung Quốc 2010)",
    suspect: "Lý Khởi Minh (con trai Phó Cục trưởng Công an Lý Cương)",
    vehicle: "Volkswagen Magotan",
    victim: "1 nữ sinh tử vong, 1 sinh viên bị thương nặng",
    duration: "Xử lý trong vòng 3 tháng",
    procedureStatus: "Truyền hình CCTV phát sóng lời xin lỗi; tòa tuyên án 6 năm tù giam",
    color: "border-rose-500/40 bg-rose-500/10 text-rose-400",
    badge: "Kinh nghiệm quốc tế",
  },
];

/* ------------------------------------------------------------------ */
/* Comparative Matrix: Nguyễn Sỹ Cương vs. Lý Cương                   */
/* ------------------------------------------------------------------ */

const LI_GANG_COMPARISON = [
  {
    category: "Hành vi sau tai nạn & Ứng xử công khai",
    details: [
      "Vụ Lý Cương (TQ 2010): Thủ phạm thét lớn 'Bố tôi là Lý Cương', cố lái xe bỏ chạy nhưng bị sinh viên và bảo vệ chặn giữ ngay tại cổng trường.",
      "Vụ Nguyễn Sỹ Cương (VN 2025): Người điều khiển rời khỏi hiện trường; con trai là ca sĩ Lâm Phúc đăng bài gay gắt quy kết người dùng mạng là 'phản động, chống phá'.",
    ],
  },
  {
    category: "Phản ứng của cơ quan tuyên giáo & truyền thông",
    details: [
      "Vụ Lý Cương (TQ 2010): Ban Tuyên giáo TƯ Trung Quốc ban đầu hạn chế tin tức, nhưng CCTV sau đó phát sóng Lý Cương khóc xin lỗi công khai, xoa dịu áp lực xã hội.",
      "Vụ Nguyễn Sỹ Cương (VN 2025): Báo chí chính thống hoàn toàn im lặng sau các bản tin viết tắt 'N.S.C.'; cơ quan chức năng yêu cầu các mạng xã hội chặn từ khóa.",
    ],
  },
  {
    category: "Quy trình tố tụng & Kết cục pháp lý",
    details: [
      "Vụ Lý Cương (TQ 2010): Khởi tố nhanh chóng, Lý Khởi Minh bị tuyên 6 năm tù, bồi thường cho gia đình nạn nhân.",
      "Vụ Nguyễn Sỹ Cương (VN 2025): Kéo dài 14+ tháng không quyết định tố tụng; ngày 17/8/2026 đưa tin 'gia đình nạn nhân đề nghị miễn TNHS' để mở đường đình chỉ/miễn trách nhiệm.",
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
      topicLabel="Tư pháp & Thể chế Chính sách"
      readTime="20 phút đọc"
    >
      {/* ============================================================ */}
      {/* SECTION 0: Slide Thuyết Trình Slidev (10 Slides Tóm Tắt)     */}
      {/* ============================================================ */}
      <ArticleSection
        id="slide-bao-cao"
        badge="Slidev Presentation Deck"
        title="Tóm Tắt Toàn Diện: Slide Báo Cáo Nghiên Cứu"
        subtitle="Bộ slide trình chiếu tương tác 10 trang phân tích đa chiều về vụ việc, diễn biến xử lý, phản ứng xã hội và bài học tính chính danh thể chế."
        icon={LayersIcon}
        themeColor="blue"
      >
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
          <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-border-subtle bg-black/60 group shadow-md">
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
            Vụ việc <strong className="text-blue-400 font-bold">Nguyễn Sỹ Cương</strong> — cựu Đại biểu Quốc hội điều khiển xe BMW lao sang làn ngược chiều tông tử vong nữ sinh 18 tuổi tại Hà Nội ngày 30/5/2025, sau 14 tháng im lặng được truyền thông đưa tin “đủ điều kiện miễn truy cứu trách nhiệm hình sự” — về bản chất là một{" "}
            <strong className="text-foreground underline decoration-blue-500/40 underline-offset-4 font-bold">
              sự kiện pháp luật - truyền thông có tính biểu tượng cấu trúc sâu sắc
            </strong>
            .
          </ArticleParagraph>

          <ArticleParagraph>
            Nó không đơn thuần là một tai nạn giao thông cá nhân, mà là điểm hội tụ của ba xung lực thể chế then chốt: <strong className="text-foreground">Đặc quyền của mạng lưới quan chức</strong>, <strong className="text-foreground">cơ chế kiểm duyệt gán nhãn chính trị hóa</strong>, và <strong className="text-foreground">sự xói mòn tính chính danh của khẩu hiệu “thượng tôn pháp luật”</strong> trong nhận thức của thế hệ trẻ.
          </ArticleParagraph>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <ArticleCallout
              variant="warning"
              title="Cấp độ Tác động Thực tế"
              icon={AlertTriangleIcon}
            >
              Tác động tiêu cực sâu sắc đến <strong className="text-foreground font-semibold">uy tín của bộ máy tư pháp, truyền thông nhà nước và niềm tin của tầng lớp thị dân Gen Z</strong>.
            </ArticleCallout>

            <ArticleCallout
              variant="info"
              title="Phạm trù Đánh giá Thể chế"
              icon={ShieldCheckIcon}
            >
              Trong cấu trúc kiểm soát toàn diện của chế độ, vụ việc là <strong className="text-foreground font-semibold">"vết nứt niềm tin nghiêm trọng"</strong>, chưa đủ điều kiện chuyển hóa thành khủng hoảng sụp đổ chính trị ngay lập tức.
            </ArticleCallout>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: Timeline 14 Tháng & Bước Ngoặt 17/8/2026          */}
      {/* ============================================================ */}
      <ArticleSection
        id="timeline-14-thang"
        badge="Biên niên sử sự kiện"
        title="2. Timeline 14 Tháng: Từ Hiện Trường Đến Bản Tin Thời Sự 17/8/2026"
        icon={ClockIcon}
        themeColor="amber"
      >
        <ArticleCard className="space-y-4">
          <div className="relative border-l-2 border-blue-500/30 pl-5 ml-2 space-y-6 text-sm sm:text-base text-muted-foreground">
            {/* Timeline Item 1 */}
            <div className="relative">
              <div className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-blue-500 bg-background" />
              <Badge variant="outline" className="mb-1 border-blue-500/40 text-blue-400 bg-blue-500/10 font-mono text-xs">
                13:15 · 30/5/2025 — Hiện trường tai nạn
              </Badge>
              <p className="leading-relaxed mt-1">
                Chiếc BMW X3 màu đen biển kiểm soát <span className="font-mono text-blue-400 font-bold">30H-369.09</span> do ông Nguyễn Sỹ Cương điều khiển lưu thông trên đường Nguyễn Huy Tự (phường Bạch Đằng, Hai Bà Trưng, Hà Nội) bất ngờ lao sang làn ngược chiều với tốc độ cao, tông trực diện vào xe máy của ông Đỗ Việt Hùng chở con gái <strong className="text-foreground">Đỗ Ngọc Phương Thùy (Mina, 18 tuổi)</strong>.
              </p>
            </div>

            {/* Timeline Item 2 */}
            <div className="relative">
              <div className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-rose-500 bg-background" />
              <Badge variant="outline" className="mb-1 border-rose-500/40 text-rose-400 bg-rose-500/10 font-mono text-xs">
                7/6/2025 — Nạn nhân tử vong
              </Badge>
              <p className="leading-relaxed mt-1">
                Sau 8 ngày cấp cứu trong tình trạng đứt lìa chân phải và đa chấn thương nội tạng, nữ sinh Đỗ Ngọc Phương Thùy qua đời tại bệnh viện ngay trước thềm kỳ thi tốt nghiệp THPT năm 2025.
              </p>
            </div>

            {/* Timeline Item 3 */}
            <div className="relative">
              <div className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-amber-500 bg-background" />
              <Badge variant="outline" className="mb-1 border-amber-500/40 text-amber-400 bg-amber-500/10 font-mono text-xs">
                Tháng 6/2025 – Tháng 7/2026 — 14 tháng "Im lặng tuyệt đối"
              </Badge>
              <p className="leading-relaxed mt-1">
                Báo chí nhà nước ban đầu chỉ đưa tin viết tắt <span className="font-mono text-foreground font-bold">"N.S.C. (sinh năm 1961)"</span> rồi hoàn toàn không có cập nhật. Cơ quan CSĐT Công an Hà Nội không ra quyết định khởi tố công khai hay tạm giam tài xế, vi phạm quy định thời hạn 4 tháng tại Điều 147 BLTTHS.
              </p>
            </div>

            {/* Timeline Item 4 */}
            <div className="relative">
              <div className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-purple-500 bg-background" />
              <Badge variant="outline" className="mb-1 border-purple-500/40 text-purple-400 bg-purple-500/10 font-mono text-xs">
                12/8 – 15/8/2026 — Bùng nổ "Cây Công Lý" & 1 Triệu Post Threads
              </Badge>
              <p className="leading-relaxed mt-1">
                Chuỗi kích hoạt từ việc quản lý văn hóa và quan hệ gia đình (vợ là Bộ trưởng Bộ VHTTDL Lâm Thị Phương Thanh) khiến vụ việc bùng nổ trở lại. Giới trẻ tạo tọa độ <em>"Cây BMW NSC 30525"</em> và đặt hoa tưởng niệm tại gốc cây số 55 Nguyễn Huy Tự trước khi bị lực lượng chức năng dọn dẹp.
              </p>
            </div>

            {/* Timeline Item 5 */}
            <div className="relative">
              <div className="absolute -left-[27px] top-0.5 size-3.5 rounded-full border-2 border-emerald-500 bg-emerald-500" />
              <Badge variant="outline" className="mb-1 border-emerald-500/40 text-emerald-400 bg-emerald-500/10 font-mono text-xs">
                17/8/2026 — Bước ngoặt Thời sự 19h: "Miễn truy cứu TNHS"
              </Badge>
              <p className="leading-relaxed mt-1">
                Bản tin Thời sự truyền hình chính thức đưa tin: Khám nghiệm hiện trường xác định tài xế đi sai làn; tuy nhiên gia đình nạn nhân đã nhận bồi thường dân sự và có văn bản <em>"đề nghị miễn truy cứu trách nhiệm hình sự"</em>, do đó ông Cương đủ điều kiện xem xét miễn trách nhiệm hình sự.
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: Giải Mã Pháp Lý Kỹ Thuật                          */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-ma-phap-ly"
        badge="Phân tích Pháp lý Chuyên sâu"
        title="3. Giải Mã Pháp Lý: Điều 260 vs. Khoản 3 Điều 29 Bộ Luật Hình Sự"
        icon={GavelIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5">
          <ArticleParagraph>
            Về mặt kỹ thuật lập pháp, việc cơ quan tố tụng đưa ra nhận định “đủ điều kiện miễn truy cứu trách nhiệm hình sự” không phải là một quyết định ngẫu nhiên, mà là sự vận dụng có tính toán các kẽ hở giữa <strong className="text-foreground">Bộ luật Hình sự 2015</strong> và <strong className="text-foreground">Bộ luật Tố tụng Hình sự 2015</strong>:
          </ArticleParagraph>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-blue-400 font-bold text-sm">
                <FileTextIcon className="size-4" />
                <span>Điều 260 BLHS 2015</span>
              </div>
              <h4 className="font-semibold text-foreground text-sm">Tội Vi Phạm Luật Giao Thông</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Lái xe lấn làn gây chết 1 người thuộc Khoản 1, khung hình phạt <strong>1–5 năm tù</strong>. Tội này có tính chất lỗi vô ý nhưng gây hậu quả chết người đặc biệt nghiêm trọng.
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                <GavelIcon className="size-4" />
                <span>Khoản 3 Điều 29 BLHS 2015</span>
              </div>
              <h4 className="font-semibold text-foreground text-sm">Chế Định Miễn TNHS Do Vô Ý</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Người phạm tội nghiêm trọng do vô ý gây chết người, nếu <em>tự nguyện bồi thường</em> và <em>được người bị hại đề nghị miễn</em> thì <strong>"CÓ THỂ ĐƯỢC MIỄN"</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                <ShieldXIcon className="size-4" />
                <span>Điều 155 BLTTHS 2015</span>
              </div>
              <h4 className="font-semibold text-foreground text-sm">Khởi Tố Theo Yêu Cầu Bị Hại</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Điều 260 <strong>KHÔNG</strong> thuộc danh mục khởi tố theo yêu cầu. Nhà nước có nghĩa vụ công tố độc lập vì an toàn trật tự chung, chứ không phụ thuộc ý chí cá nhân.
              </p>
            </div>
          </div>

          <ArticleCallout
            variant="warning"
            title="3 Điểm Nghịch Lý Về Mặt Bản Chất Pháp Lý"
            icon={AlertTriangleIcon}
          >
            <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-muted-foreground">
              <div>
                <strong className="text-foreground">1. Từ "CÓ THỂ" biến thành "ĐƯƠNG NHIÊN ĐƯỢC MIỄN":</strong> Khoản 3 Điều 29 dùng cụm từ <em>"có thể được miễn"</em> — trao quyền tùy nghi xem xét cho cơ quan điều tra dựa trên tính chất nguy hiểm của hành vi và dư luận xã hội. Khi cơ quan tố tụng chọn áp dụng tối đa quyền miễn trừ này cho cựu quan chức, đó là quyết định mang tính chính trị chứ không phải bắt buộc luật định.
              </div>
              <div>
                <strong className="text-foreground">2. Kịch bản 'Dàn xếp bồi thường + Bãi nại':</strong> Để có được tờ đơn "đề nghị miễn truy cứu", một cuộc thương lượng tài chính ngầm quy mô lớn đã diễn ra giữa gia đình cựu quan chức và thân nhân nạn nhân. Công lý hình sự bị chuyển hóa thành một món nợ dân sự có thể mua đứt bằng tiền.
              </div>
              <div>
                <strong className="text-foreground">3. Vi phạm thủ tục Điều 147 BLTTHS:</strong> Thời hạn 4 tháng bị kéo dài thành 14 tháng chính là "thời gian chết" được tạo ra để các bên hoàn tất thỏa thuận tài chính và đợi dư luận lắng xuống, vi phạm nghiêm trọng tính kịp thời của tố tụng hình sự.
              </div>
            </div>
          </ArticleCallout>
        </ArticleCard>

        {/* Interactive Case Comparison Switcher */}
        <div className="space-y-3.5 pt-3">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
            <LayersIcon className="size-4 text-blue-400" />
            <span>Đối chiếu quy trình tố tụng với các tiền lệ</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CASE_COMPARISONS.map((c, idx) => (
              <button
                key={c.caseName}
                onClick={() => setActiveCompareIdx(idx)}
                className={cn(
                  "rounded-xl p-3 text-left transition-all duration-200 cursor-pointer border",
                  activeCompareIdx === idx
                    ? "border border-border bg-card border-blue-500/50 bg-blue-500/10 text-foreground font-bold shadow-sm"
                    : "border border-border-subtle bg-muted/35 border-border-subtle text-muted-foreground hover:text-foreground hover:border-border-strong font-medium"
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
      {/* SECTION 4: Mạng Lưới Quyền Lực & Nghịch Lý Thể Chế          */}
      {/* ============================================================ */}
      <ArticleSection
        id="mang-luoi-quyen-luc"
        badge="Hồ sơ nhân vật & Thể chế"
        title="4. Mạng Lưới Quyền Lực Gia Thế & Nghịch Lý Lịch Sử"
        icon={BuildingIcon}
        themeColor="indigo"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <ArticleCard className="md:col-span-2 space-y-4">
            <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              <GavelIcon className="size-5 text-blue-400" />
              Hồ sơ cựu Đại biểu Quốc hội Nguyễn Sỹ Cương
            </h3>
            <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
              Sinh ngày <strong className="text-foreground">3/11/1961</strong> tại Hà Nội, có bằng Cử nhân Luật học, là thanh tra viên cao cấp, cao cấp lý luận chính trị và gia nhập Đảng từ năm 1986.
            </p>
            <ul className="space-y-2 text-sm sm:text-base text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2008–2011:</strong> Chánh Thanh tra Bộ Nội vụ.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2011–2016:</strong> ĐBQH khóa XIII, Ủy viên Thường trực Ủy ban Pháp luật Quốc hội.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-blue-400 font-bold text-base">•</span>
                <span><strong className="text-foreground">2016–2021:</strong> ĐBQH khóa XIV, Phó Chủ nhiệm Ủy ban Đối ngoại Quốc hội.</span>
              </li>
            </ul>
          </ArticleCard>

          <ArticleCard variant="indigo" className="flex flex-col justify-between space-y-4">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400">
                Mạng Lưới Gia Đình
              </span>
              <h4 className="text-sm sm:text-base font-bold text-foreground mt-1.5">Vợ Bộ Trưởng & Con Ca Sĩ</h4>
              <div className="mt-3 space-y-2.5 text-sm text-muted-foreground leading-relaxed">
                <p>
                  <strong className="text-foreground">Vợ: Bà Lâm Thị Phương Thanh</strong> — Ủy viên Trung ương Đảng, Bộ trưởng Bộ Văn hóa, Thể thao và Du lịch (bổ nhiệm 8/4/2026).
                </p>
                <p>
                  <strong className="text-foreground">Con trai: Nguyễn Lâm Phúc</strong> — Ca sĩ (á quân Vietnam Idol).
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-indigo-500/10 border border-indigo-500/30 p-3 text-xs sm:text-sm text-indigo-300 font-medium">
              Vị thế quản lý truyền thông và văn hóa tạo ra xung đột lợi ích trực tiếp trong việc kiểm duyệt.
            </div>
          </ArticleCard>
        </div>

        {/* Nghịch lý tư pháp: Trích dẫn Quốc hội 2020 */}
        <ArticleQuote
          context="Nghịch lý Lịch sử: Lời chất vấn bảo vệ ngành Tư pháp ngày 15/6/2020"
          quote="Trong nhiệm kỳ Quốc hội, ông Cương nổi tiếng với hình tượng 'nói thẳng', chất vấn gay gắt về an toàn giao thông. Đặc biệt ngày 15/6/2020, khi ĐBQH Lưu Bình Nhưỡng nêu 'chưa bao giờ niềm tin vào ngành tư pháp thấp như hiện nay', chính ông Cương đã gay gắt phản bác, gọi đó là 'phủ nhận trắng trợn ngành tư pháp'. Sự trớ trêu xuất hiện khi chính ông về sau lại được miễn truy cứu sau một vụ tai nạn chết người rõ ràng."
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
      {/* SECTION 5: Cuộc Chiến Truyền Thông & Nhãn Dán "Phản Động"   */}
      {/* ============================================================ */}
      <ArticleSection
        id="cuoc-chien-truyen-thong"
        badge="Phân tích Tuyên truyền & Kiểm duyệt"
        title="5. Cuộc Chiến Truyền Thông & Vũ Khí Hóa Nhãn Dán 'Phản Động'"
        icon={RadioIcon}
        themeColor="red"
      >
        <ArticleCard className="space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
          <ArticleParagraph>
            Một trong những khía cạnh gây phẫn nộ dư luận sâu sắc nhất không chỉ nằm ở bản thân vụ tai nạn, mà là cách thức bộ máy truyền thông và tuyên giáo phản ứng khi vụ việc được công chúng mổ xẻ:
          </ArticleParagraph>

          <div className="space-y-3 pt-1">
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-2 text-sm">
                <ShieldAlertIcon className="size-4 text-rose-400" />
                Vũ khí hóa nhãn dán "Thế lực thù địch / Phản động"
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Khi dư luận đặt câu hỏi về trách nhiệm hình sự và chiếc xe BMW, phản ứng từ phía gia đình (qua các phát ngôn của con trai trong nhóm chat) và hệ thống kiểm duyệt là quy chụp người chất vấn là <em>"phản động, chống phá Đảng và Nhà nước"</em>. Đây là một mẫu hình (pattern) kinh điển: Khi không thể giải trình minh bạch về mặt pháp lý, hệ thống lựa chọn nâng tầm một vụ tai nạn dân sự thành vấn đề "an ninh quốc gia" để hợp thức hóa việc trừng phạt và bịt miệng dư luận.
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-card/40 p-4 space-y-2">
              <h4 className="font-bold text-foreground flex items-center gap-2 text-sm">
                <FlameIcon className="size-4 text-amber-400" />
                Nghịch lý kiểm duyệt: Hiệu ứng Streisand ngược
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Việc yêu cầu các nền tảng số (Threads, Facebook) lọc từ khóa và chỉ thị báo chí im lặng đã phản tác dụng. Sự im lặng bất thường của báo chí chính thống thúc đẩy người dùng chuyển dịch sang Reddit, TikTok, VOZ và các kênh truyền thông độc lập, đẩy từ khóa lên hơn 1 triệu lượt thảo luận và quốc tế hóa vụ việc qua nhiều bản dịch tiếng Anh.
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: Phản Ứng Xã Hội & "Cây Công Lý"                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="phan-ung-xa-hoi"
        badge="Xã hội học & Không gian số"
        title="6. Phản Ứng Xã Hội: Từ 'Cây Công Lý' Đến Sự Thức Tỉnh Của Gen Z"
        icon={MapPinIcon}
        themeColor="emerald"
      >
        <ArticleCard variant="blue" className="space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
          {/* Justice Tree Memorial Visual */}
          <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-border-subtle bg-black/60 group my-2 shadow-md">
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
              <span className="text-blue-400 font-bold shrink-0">1. Không gian tưởng niệm số & Thực địa:</span>
              <span className="text-muted-foreground">Giới trẻ kết hợp định vị Google Maps <em>("Cây BMW NSC 30525")</em> với hành động đặt hoa tại gốc cây số 55 Nguyễn Huy Tự. Dù hoa bị dọn dẹp và có lực lượng giám sát, hành động này đã biến địa điểm tai nạn thành một "không gian tưởng niệm công dân".</span>
            </div>
            <div className="flex gap-2.5">
              <span className="text-blue-400 font-bold shrink-0">2. Sự chuyển dịch nhận thức Gen Z:</span>
              <span className="text-muted-foreground">Thế hệ Gen Z vốn bị coi là thờ ơ chính trị đã nhận ra: Sự an toàn của một nữ sinh 18 tuổi đi đúng đường có thể bị tước đoạt bởi một chiếc BMW đi sai làn, và công lý sau đó có thể bị vô hiệu hóa bởi quyền lực. Nỗi sợ biến thành sự tỉnh thức về quyền bình đẳng trước pháp luật.</span>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: Tác Động Tính Chính Danh & Sự Tồn Vong Chế Độ     */}
      {/* ============================================================ */}
      <ArticleSection
        id="tac-dong-chinh-danh"
        badge="Khoa học Chính trị & Thể chế"
        title="7. Tác Động Tính Chính Danh & Đánh Giá Sự Tồn Vong Của Thể Chế"
        icon={ScaleIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5">
          <ArticleParagraph>
            Một câu hỏi lớn được đặt ra: <strong className="text-foreground">Vụ việc này có đe dọa sự tồn vong của chế độ hay không?</strong> Dưới góc độ phân tích khoa học chính trị khách quan:
          </ArticleParagraph>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
              <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
                <ShieldCheckIcon className="size-4 text-emerald-400" />
                Về Mặt Ngắn Hạn: Chưa Đe Dọa Sụp Đổ Ngay
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Chế độ vẫn duy trì sự kiểm soát tuyệt đối đối với lực lượng vũ trang, hệ thống công an, bộ máy hành chính và các hạ tầng viễn thông trọng yếu. Việc thiếu vắng một tổ chức đối lập khiến các làn sóng bức xúc mạng xã hội chưa thể chuyển hóa thành hành động chính trị có tổ chức làm sụp đổ chế độ ngay lập tức.
              </p>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
              <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
                <TrendingDownIcon className="size-4 text-rose-400" />
                Về Mặt Dài Hạn: Xói Mòn Vốn Xã Hội & Tính Chính Danh
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Vụ việc là một "vết rạn nứt cấu trúc" nghiêm trọng. Nó làm cạn kiệt nguồn vốn xã hội (Social Capital) và triệt tiêu niềm tin của tầng lớp thị dân trẻ vào khẩu hiệu "Nhà nước pháp quyền". Khi chi phí kiểm duyệt và duy trì quyền lực tăng cao, hệ thống sẽ trở nên xơ cứng và dễ tổn thương trước các khủng hoảng kinh tế - xã hội lớn.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h4 className="text-sm font-bold text-foreground">3 Trụ Cột Bị Xói Mòn Trực Tiếp:</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm">
              <div className="border border-border-subtle bg-muted/35 rounded-xl p-3.5 border border-border-subtle space-y-1">
                <strong className="text-blue-400">1. Uy tín tư pháp:</strong>
                <p className="text-muted-foreground">Khoảng cách giữa luật viết trên giấy và thực tế áp dụng cho thấy luật pháp có thể bị uốn cong bởi tiền và quan hệ.</p>
              </div>
              <div className="border border-border-subtle bg-muted/35 rounded-xl p-3.5 border border-border-subtle space-y-1">
                <strong className="text-indigo-400">2. Tính chính danh "Đốt lò":</strong>
                <p className="text-muted-foreground">Thông điệp "không có vùng cấm" bị thách thức khi một vụ tai nạn giao thông rõ mười mươi lại có "vùng cấm vô hình".</p>
              </div>
              <div className="border border-border-subtle bg-muted/35 rounded-xl p-3.5 border border-border-subtle space-y-1">
                <strong className="text-amber-400">3. Uy tín truyền thông công:</strong>
                <p className="text-muted-foreground">Việc im lặng 14 tháng rồi đưa tin "miễn truy cứu" khiến công chúng mất niềm tin vào các bản tin chính thống.</p>
              </div>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 8: So Sánh Quốc Tế (Vụ Lý Cương 2010)                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-quoc-te"
        badge="Nghiên cứu Đối chiếu Quốc tế"
        title="8. So Sánh Quốc Tế: Bài Học Từ Vụ 'Bố Tôi Là Lý Cương' (Trung Quốc 2010)"
        icon={GlobeIcon}
        themeColor="red"
      >
        <ArticleCard variant="blue" className="space-y-4">
          <ArticleParagraph>
            Vụ án Lý Cương tại Đại học Hà Bắc (Trung Quốc 2010) là một trường hợp đối chiếu kinh điển về cách thức hai chế độ chính trị tương đồng xử lý khủng hoảng đặc quyền quan chức:
          </ArticleParagraph>

          <div className="space-y-3 pt-1">
            {LI_GANG_COMPARISON.map((item, idx) => (
              <div key={idx} className="border border-border-subtle bg-muted/35 rounded-xl p-4 space-y-2 border border-border-subtle bg-card/40">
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

          <div className="rounded-xl border border-border-subtle bg-card/80 p-3.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Bài học rút ra:</strong> Trung Quốc lựa chọn "hy sinh cá nhân" để bảo vệ tính chính danh của toàn bộ hệ thống (kết án 6 năm tù, công khai xin lỗi trên CCTV). Ngược lại, chiến lược tại Việt Nam đến thời điểm hiện tại chọn bảo vệ mạng lưới cá nhân bằng sự im lặng kéo dài và kết thúc bằng việc "miễn truy cứu", dẫn đến rủi ro xói mòn uy tín thể chế lâu dài hơn.
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 9: Dự Báo Kịch Bản & Tổng Kết Nghiên Cứu            */}
      {/* ============================================================ */}
      <ArticleSection
        id="du-bao-ket-luan"
        badge="Kết luận & Dự báo"
        title="9. Dự Báo Kịch Bản Tương Lai & Tổng Kết Nghiên Cứu"
        icon={ShieldCheckIcon}
        themeColor="blue"
      >
        <ArticleCard className="space-y-5 text-sm sm:text-base leading-relaxed text-foreground/90">
          <ArticleParagraph>
            Vụ việc Nguyễn Sỹ Cương để lại một di sản nghiên cứu thể chế quan trọng: Trong kỷ nguyên số hóa và mạng xã hội phi tập trung, mô hình kiểm soát thông tin truyền thống không còn có thể hoàn toàn bưng bít sự thật.
          </ArticleParagraph>

          <ArticleCallout
            variant="info"
            title="Dự báo 2 Kịch bản Chính sách Tiếp Theo:"
          >
            <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              <p>
                <strong className="text-foreground font-semibold">Kịch bản 1 — Khép lại hồ sơ tố tụng và siết chặt không gian số:</strong> Cơ quan điều tra chính thức ra quyết định đình chỉ/không khởi tố căn cứ vào đơn bãi nại của gia đình nạn nhân (Khoản 3 Điều 29 BLHS). Đồng thời đẩy mạnh các biện pháp kỹ thuật ngăn chặn từ khóa trên mạng xã hội.
              </p>
              <p>
                <strong className="text-foreground font-semibold">Kịch bản 2 — Xử lý kỷ luật Đảng nội bộ:</strong> Nếu áp lực dư luận tiếp tục ảnh hưởng tiêu cực tới uy tín của chiến dịch chống tham nhũng trước Đại hội XIV, Ủy ban Kiểm tra Trung ương có thể xem xét kỷ luật Đảng hoặc điều chỉnh nhân sự để xoa dịu xã hội.
              </p>
            </div>
          </ArticleCallout>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-xs sm:text-sm text-muted-foreground border-t border-border/40">
            <span className="font-mono">Tài liệu nghiên cứu: Điều 260, Điều 29 BLHS 2015; Điều 147, Điều 155 BLTTHS 2015; BTI Index 2026.</span>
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
              className="rounded-full text-xs h-8 gap-1.5 shadow-2xs cursor-pointer border-border-subtle hover:bg-muted/40"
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
