"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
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
} from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "tong-quan-1-7-2025", label: "1. Bước Ngoặt 1.7.2025", icon: SparklesIcon, cat: "Bối cảnh" },
  { id: "vi-sao-bay-gio", label: "2. Vì Sao Bây Giờ Mới Làm?", icon: LandmarkIcon, cat: "Nguyên nhân" },
  { id: "tien-le-minh-mang", label: "3. Tiền Lệ Lịch Sử (1831 vs 2025)", icon: BookOpenIcon, cat: "Lịch sử" },
  { id: "4-giai-doan-chuan-bi", label: "4. 4 Giai Đoạn Chuẩn Bị Ngầm", icon: LayersIcon, cat: "Chiến lược" },
  { id: "ngan-sach-qua-bom-no", label: "5. Ngân Sách & Quả Bom Nợ", icon: CoinsIcon, cat: "Tài chính" },
  { id: "muc-tieu-thuc-su", label: "6. 3 Mục Tiêu Tái Cấu Trúc", icon: BuildingIcon, cat: "Mục tiêu" },
  { id: "rui-ro-nut-co-chai", label: "7. Áp Lực & Nút Cổ Chai", icon: ShieldAlertIcon, cat: "Rủi ro" },
  { id: "tuong-lai-va-khuyen-nghi", label: "8. Kịch Bản & Lời Khuyên Thực Chiến", icon: ShieldCheckIcon, cat: "Khuyến nghị" },
];

export function CuocDaiPhauCoMayQuocGiaArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Interactive Poll state
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1890, 420, 780]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  const handleVotePoll = (idx: number) => {
    if (pollVote !== null) return;
    setPollVote(idx);
    setPollCounts((prev) => {
      const next = [...prev];
      next[idx] += 1;
      return next;
    });
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Cải cách Thể chế & Kinh tế"
      readTime="20 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="tong-quan-1-7-2025"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/40 via-card/80 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-28 text-amber-500/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Đại Phẫu Thể Chế & Kinh Tế Chính Trị
            </div>
            <Link
              href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Muốn biết chuyện gì đã, đang và sẽ xảy ra trong ít nhất là 5–10 năm tới với chính đất nước này không? Đây là cuộc tập trung quyền lực theo chiều dọc quy mô chưa từng có trong lịch sử: Ngày 'Phép Vua' chính thức kết liễu 'Lệ Làng'.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-amber-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-amber-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: BƯỚC NGOẶT 1.7.2025                               */}
        {/* ============================================================ */}
        <ArticleSection
          id="tong-quan-1-7-2025"
          badge="Phần 1: Khởi nguồn Cải cách"
          icon={SparklesIcon}
          title="Bước Ngoặt 1.7.2025: Ngày 'Phép Vua' Kết Liễu 'Lệ Làng'"
          subtitle="Cuộc tập trung quyền lực theo chiều dọc với quy mô chưa từng có trong lịch sử hiện đại"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Ngày <strong>1 tháng 7 năm 2025</strong> không đơn thuần là một mốc thay đổi hành chính thông thường. Đây là ngày đánh dấu sự chấm dứt của kỷ nguyên <em>“Lệ làng lấn át Phép vua”</em>, xóa bỏ tình trạng phân tán quyền lực cục bộ kéo dài hàng thập kỷ của các “sứ quân tỉnh lẻ”.
            </ArticleParagraph>

            <ArticleCard variant="amber" className="space-y-3">
              <div className="text-sm font-bold text-amber-400">Bản chất của cuộc đại phẫu:</div>
              <div className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">
                Thu hồi toàn bộ quyền tài phán, dòng tiền ngân sách và quản lý đất đai từ cấp địa phương về thẳng Trung ương.
              </div>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Hàng loạt quyết sách lịch sử được kích hoạt đồng thời: Xóa bỏ cấp trung gian (huyện/xã), sáp nhập tỉnh thành, tinh giản triệt để biên chế công chức, và kiểm soát toàn diện tài sản công dân qua hệ sinh thái định danh số.
              </ArticleParagraph>
            </ArticleCard>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/surgery-state-cover.png"
                  alt="Cuộc đại phẫu cỗ máy quốc gia"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Tái cấu trúc cỗ máy nhà nước: Tập trung quyền lực tuyệt đối để chuẩn bị cho kỷ nguyên mới.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: VÌ SAO BÂY GIỜ MỚI LÀM?                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="vi-sao-bay-gio"
          badge="Phần 2: Động lực Bắt buộc"
          icon={LandmarkIcon}
          title="Vì Sao Đến Bây Giờ Hà Nội Mới Dám Làm?"
          subtitle="Khi mô hình cũ đã cạn kiệt dư địa và đe dọa trực tiếp sự tồn vong của chế độ"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tại sao suốt hàng chục năm qua không ai dám động vào ổ kiến lửa này mà đến thời điểm 2024–2025 mới quyết liệt hành động?
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">1. Cạn kiệt Tài nguyên Đất đai & FDI</div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Mô hình phân lô bán nền và thâm dụng lao động giá rẻ đã chạm trần. Không thể tiếp tục dựa vào việc các tỉnh tự xé rào thu hút FDI bằng cách phá giá đất và phá vỡ quy hoạch chung.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-400">2. Sự cồng kềnh ăn mòn Ngân sách</div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hơn <strong>70% ngân sách thường xuyên</strong> chỉ dùng để trả lương cho bộ máy công chức hàng triệu người cồng kềnh, kém hiệu quả, không còn tiền để đầu tư hạ tầng chiến lược.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: TIỀN LỆ MINH MẠNG                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="tien-le-minh-mang"
          badge="Phần 3: So sánh Lịch sử"
          icon={BookOpenIcon}
          title="Tiền Lệ Lịch Sử: Cải Cách Minh Mạng (1831–1832)"
          subtitle="Đối chiếu bài học xóa bỏ Bắc Thành & Gia Định Thành với đại phẫu thể chế 2025"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Chuyện này có tiền lệ chưa? Trong lịch sử Việt Nam, cuộc cải cách của Vua Minh Mạng năm 1831–1832 chính là hình mẫu tương đồng nhất:
            </ArticleParagraph>

            <ArticleQuote
              context="Đối chiếu Lịch sử Minh Mạng vs Cải cách 2025"
              quote="“Để chấm dứt sự cát cứ của các Tổng trấn quyền lực tại Bắc Thành và Gia Định Thành (như Lê Văn Duyệt), Vua Minh Mạng đã thẳng tay bãi bỏ cấp Thành, chia cả nước thành 30 tỉnh và 1 phủ Thừa Thiên, trực thuộc triều đình Huế. Năm 2025, quy trình tương tự được lặp lại nhưng với công cụ giám sát số hóa tối tân.”"
              onCopy={() =>
                handleCopyText(
                  "“Để chấm dứt sự cát cứ của các Tổng trấn quyền lực tại Bắc Thành và Gia Định Thành, Vua Minh Mạng đã thẳng tay bãi bỏ cấp Thành, chia cả nước thành 30 tỉnh và 1 phủ Thừa Thiên... Năm 2025, quy trình tương tự được lặp lại nhưng với công cụ giám sát số hóa tối tân.”",
                  "quote-minhmang"
                )
              }
              copied={copiedQuote === "quote-minhmang"}
            />

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/surgery-le-lang-law.png"
                  alt="Phép vua và Lệ làng qua các thời kỳ"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Cuộc đụng độ muôn thuở giữa Trung ương tập quyền và các nhóm lợi ích cát cứ địa phương.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: 4 GIAI ĐOẠN CHUẨN BỊ NGẦM                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="4-giai-doan-chuan-bi"
          badge="Phần 4: Lộ trình Chiến lược"
          icon={LayersIcon}
          title="4 Giai Đoạn Chuẩn Bị Ngầm Cho Bước Ngoặt Lịch Sử"
          subtitle="Một kế hoạch được bài binh bố trận công phu qua nhiều năm"
          themeColor="amber"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ArticleCard variant="red" className="space-y-1.5">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">Giai đoạn 1: Đốt Lò Quét Sạch Sứ Quân</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Hạ bệ các liên minh tư bản thân hữu và các nhóm tài phiệt địa phương (Vạn Thịnh Phát, FLC, Tân Hoàng Minh, Thuận An, Phúc Sơn...).
                </p>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-1.5">
                <div className="text-xs font-mono font-bold uppercase text-blue-400">Giai đoạn 2: Số Hóa VNeID & Căn Cước</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Định danh toàn bộ tài khoản ngân hàng, sinh trắc học, dữ liệu đất đai và phương tiện — khóa chặt mọi kẽ hở rửa tiền và trốn thuế.
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-1.5">
                <div className="text-xs font-mono font-bold uppercase text-purple-400">Giai đoạn 3: Bố Trí Lực Lượng Vũ Trang</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cài cắm các tướng lĩnh công an, quân đội vào nắm giữ các vị trí Bí thư, Chủ tịch tỉnh và cơ quan quản lý đầu não.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-1.5">
                <div className="text-xs font-mono font-bold uppercase text-amber-400">Giai đoạn 4: Kích Hoạt Cải Cách Thể Chế</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Ban hành các luật sửa đổi về đất đai, ngân sách, tổ chức chính quyền địa phương — chính thức khởi động đại phẫu 1.7.2025.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: NGÂN SÁCH & QUẢ BOM NỢ                            */}
        {/* ============================================================ */}
        <ArticleSection
          id="ngan-sach-qua-bom-no"
          badge="Phần 5: Bài toán Dòng tiền"
          icon={CoinsIcon}
          title="Ngân Sách Quốc Gia & Quả Bom Nợ Địa Phương"
          subtitle="Thu hồi 'bầu sữa tài khóa' để cứu vãn dòng máu kinh tế quốc gia"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Ngân sách quốc gia như một dòng sông đang cạn dần. Trong mô hình cũ, các tỉnh giữ lại phần lớn nguồn thu từ đất đai để tự chi tiêu cho các dự án tượng đài, cổng chào, trụ sở lãng phí.
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Xóa bỏ Quỹ Đen Tỉnh Lẻ">
              Khi thu hồi quyền điều tiết ngân sách về Trung ương, các địa phương sẽ không còn cơ chế “tự tung tự tác”. Mọi dòng tiền thu từ thuế, đất đai, đấu giá sẽ chảy thẳng về Kho bạc Nhà nước tập trung.
            </ArticleCallout>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/surgery-fiscal-autonomy.png"
                  alt="Tái cấu trúc dòng tiền ngân sách"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Kiểm soát dòng tiền: Mọi nguồn thu từ địa phương được kéo về một đầu mối duy nhất.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: 3 MỤC TIÊU TÁI CẤU TRÚC                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="muc-tieu-thuc-su"
          badge="Phần 6: Đích đến Chiến lược"
          icon={BuildingIcon}
          title="3 Mục Tiêu Tái Cấu Trúc: Quyền Lực, Kinh Tế & Nhân Sự"
          subtitle="Dọn đường cho các siêu dự án thế kỷ và cuộc sàng lọc lớn nhất lịch sử"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticlePillarCard pillarNumber="1" title="Tăng Tốc Độ Truyền Lệnh & Cường Độ Kiểm Soát" badgeColor="amber">
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Xóa bỏ các cấp bậc trung gian giúp mệnh lệnh từ Bộ Chính trị và Chính phủ đi thẳng xuống cấp cơ sở chỉ trong vài giờ thay vì mất hàng tháng trời qua các ban bệ nhũng nhiễu.
              </ArticleParagraph>
            </ArticlePillarCard>

            <ArticlePillarCard pillarNumber="2" title="Tái Quy Hoạch Không Gian Kinh Tế Cho Siêu Dự Án" badgeColor="amber">
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Dọn đường cho Dự án Đường sắt Tốc độ cao Bắc – Nam 70 tỷ USD, các cảng trung chuyển quốc tế và tổ hợp năng lượng hạt nhân — những công trình đòi hỏi mặt bằng liên tỉnh mà mô hình cát cứ cũ không thể giải phóng được.
              </ArticleParagraph>
            </ArticlePillarCard>

            <ArticlePillarCard pillarNumber="3" title="Sàng Lọc & Thay Máu Bộ Máy Nhân Sự Cấp Cao" badgeColor="amber">
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Loại bỏ hàng vạn cán bộ quen thói đi cửa sau, thay thế bằng thế hệ kỹ trị trẻ, được trang bị công nghệ và tuyệt đối trung thành với trục quyền lực Trung ương.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: ÁP LỰC & NÚT CỔ CHAI                              */}
        {/* ============================================================ */}
        <ArticleSection
          id="rui-ro-nut-co-chai"
          badge="Phần 7: Thách thức & Rủi ro"
          icon={ShieldAlertIcon}
          title="Áp Lực & Rủi Ro 'Nút Cổ Chai' Tại Trung Ương"
          subtitle="Khi quyền lực quá tập trung, nguy cơ tê liệt vì quá tải và phản kháng thụ động"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tuy nhiên, mô hình tập quyền tuyệt đối cũng mang lại những rủi ro cấu trúc không nhỏ:
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">Hội chứng 'Nằm im thở khẽ'</div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Khi quan chức sợ sai, không ai dám ký duyệt dự án, dẫn tới tình trạng trì trệ toàn bộ các thủ tục đầu tư công và cấp phép doanh nghiệp.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-400">Nút Cổ Chai Quyết Định</div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Hàng ngàn hồ sơ đổ dồn về một vài cơ quan đầu não Trung ương gây tắc nghẽn nghiêm trọng vì không đủ nhân lực thẩm định chuyên sâu.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: KỊCH BẢN & KHUYẾN NGHỊ                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="tuong-lai-va-khuyen-nghi"
          badge="Phần 8: Hành động Thực tế"
          icon={ShieldCheckIcon}
          title="Kịch Bản Tương Lai & Lời Khuyên Thực Chiến Cho Người Dân"
          subtitle="Làm sao để bảo vệ tài sản và vị thế của bản thân trong kỷ nguyên mới?"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleCard variant="amber" className="space-y-3">
              <div className="text-sm font-bold text-amber-400 flex items-center gap-2">
                <ShieldCheckIcon className="size-4.5" />
                4 Khuyến Nghị Sống Còn từ Bocchi981
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 list-disc list-inside">
                <li>
                  <strong>Không dựa vào quan hệ sân sau địa phương:</strong> Các đường dây bảo kê cũ sẽ bị quét sạch. Dựa vào quan chức tỉnh lẻ lúc này là tự sát.
                </li>
                <li>
                  <strong>Tái cơ cấu danh mục Bất động sản:</strong> Bỏ ngay tư duy gom đất nông nghiệp, đất chờ quy hoạch ảo. Thuế tài sản và định danh BĐS thứ hai sẽ đánh rất nặng vào tài sản đầu cơ không tạo ra dòng tiền.
                </li>
                <li>
                  <strong>Minh bạch dòng tiền & Tuân thủ thuế:</strong> Sinh trắc học và kiểm soát tài khoản sẽ khiến mọi khoản tiền mặt trôi nổi trở nên nguy hiểm. Hãy kinh doanh hợp chuẩn.
                </li>
                <li>
                  <strong>Trang bị Phương án B:</strong> Đa dạng hóa tài sản (Vàng, Ngoại tệ, Kỹ năng quốc tế) để giữ vững thế chủ động trong mọi kịch bản vĩ mô.
                </li>
              </ul>
            </ArticleCard>

            {/* Substack Poll */}
            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400 uppercase">
                <VoteIcon className="size-4" /> Thăm dò Độc giả
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, tác động lớn nhất của đợt cải cách 1.7.2025 đối với nền kinh tế là gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Chấm dứt nạn nhũng nhiễu cát cứ, tạo sân chơi minh bạch hơn",
                  "Làm thị trường BĐS đầu cơ đóng băng và sàng lọc doanh nghiệp",
                  "Tạo ra sự trì trệ trong ngắn hạn do bộ máy nằm im sợ sai",
                ].map((opt, idx) => {
                  const total = pollCounts.reduce((a, b) => a + b, 0);
                  const pct = Math.round((pollCounts[idx] / total) * 100);
                  const isSelected = pollVote === idx;

                  return (
                    <button
                      key={idx}
                      onClick={() => handleVotePoll(idx)}
                      disabled={pollVote !== null}
                      className={cn(
                        "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                        isSelected
                          ? "border-amber-500 bg-amber-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {pollVote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {pollVote !== null && (
                          <span className="font-mono text-xs font-bold text-amber-400 shrink-0 ml-2">
                            {pct}% ({pollCounts[idx].toLocaleString()})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Author and Source Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-6">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black font-semibold hover:bg-amber-400 transition-colors shadow-2xs"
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
