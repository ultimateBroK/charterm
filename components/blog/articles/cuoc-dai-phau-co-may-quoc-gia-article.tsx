"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  BuildingIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ScaleIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  ExternalLinkIcon,
  FlameIcon,
  TrendingUpIcon,
  LockIcon,
  LayersIcon,
  CpuIcon,
  CreditCardIcon,
  LandmarkIcon,
  MapPinIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "cot-moc-1-7-2025", label: "1. Cột mốc 1/7/2025: 'Phép Vua' Kết Liễu 'Lệ Làng'", icon: LandmarkIcon, cat: "Bản chất" },
  { id: "giai-ma-sinh-trac-hoc", label: "2. Quyết định 2345 & Sinh trắc học Tài chính", icon: CreditCardIcon, cat: "Công nghệ" },
  { id: "sat-nhap-tinh-thanh", label: "3. Sáp nhập Địa giới: Triệt tiêu 'Vua con'", icon: MapPinIcon, cat: "Địa lý" },
  { id: "luat-dat-dai-2024", label: "4. Luật Đất Đai: Siết van Dòng tiền Đầu cơ", icon: LayersIcon, cat: "Kinh tế" },
  { id: "tap-quyen-so-hoa", label: "5. Tập quyền Tuyệt đối & Nhà nước Kỹ thuật số", icon: CpuIcon, cat: "Thể chế" },
  { id: "xoa-so-phi-chinh-thuc", label: "6. Sự Cáo Chung của Kinh Tế Ngầm", icon: ShieldAlertIcon, cat: "Xã hội" },
  { id: "cuc-dien-10-nam-toi", label: "7. Cục Diện 5–10 Năm Tới", icon: TrendingUpIcon, cat: "Dự phóng" },
  { id: "khao-sat-the-che", label: "8. Khảo sát & Kịch bản Ứng biến", icon: SparklesIcon, cat: "Tổng kết" },
];

export function CuocDaiPhauCoMayQuocGiaArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1920, 480, 710]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  const handleVote = (idx: number) => {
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
      themeColor="red"
      topicLabel="Thể chế & Kinh tế Chính trị"
      readTime="20 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="cot-moc-1-7-2025"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-950/40 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-rose-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Mổ xẻ Cải cách Thể chế & Kinh tế Việt Nam
            </div>
            <Link
              href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Muốn biết chuyện gì đã, đang và sẽ xảy ra trong ít nhất 5-10 năm tới với chính đất nước này? Ngày 1/7/2025 chính là phát súng mở màn cho cuộc đại phẫu cỗ máy quốc gia, nơi 'Phép Vua' chính thức kết liễu 'Lệ Làng'.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-rose-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-rose-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: CỘT MỐC 1/7/2025                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="cot-moc-1-7-2025"
          badge="Phần 1: Cột mốc Lịch sử"
          icon={LandmarkIcon}
          title="Cột mốc 1/7/2025: 'Phép Vua' Kết Liễu 'Lệ Làng'"
          subtitle="Bước ngoặt tái cấu trúc quyền lực trung ương và xóa bỏ cát cứ địa phương"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Ngày 1 tháng 7 năm 2025 không phải là một ngày bình thường như bao ngày khác. Đó là thời điểm hàng loạt đạo luật và quy định mang tính bản lề đồng loạt có hiệu lực: <strong>Quyết định 2345 của Ngân hàng Nhà nước về sinh trắc học</strong>, <strong>Luật Căn cước mới</strong>, <strong>Cải cách tiền lương</strong>, và ngay sau đó là <strong>Luật Đất đai 2024</strong> được đẩy hiệu lực sớm lên ngày 1/8/2024.
            </ArticleParagraph>

            {/* Illustration 1 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/dai-phau-co-may-cover.png"
                  alt="Cuộc đại phẫu cỗ máy quốc gia 1.7.2025"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Cỗ máy nhà nước bước vào giai đoạn chuyển đổi tập quyền số hóa toàn diện chưa từng có trong lịch sử.
              </p>
            </div>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Sự cáo chung của 'Lệ Làng'">
              Suốt hàng trăm năm qua, câu thành ngữ <em>“Phép vua thua lệ làng”</em> phản ánh tính cát cứ, phân mảnh và sự lộng quyền của các nhóm lợi ích địa phương. Nhưng bắt đầu từ 1/7/2025, với sự hỗ trợ của công nghệ dữ liệu lớn (Big Data) và định danh sinh trắc học tập trung, Trung ương đã nắm trọn từng mạch máu kinh tế, không để bất kỳ 'vua con' nào tự tung tự tác.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: SINH TRẮC HỌC TÀI CHÍNH                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="giai-ma-sinh-trac-hoc"
          badge="Phần 2: Mạch máu Tiền tệ"
          icon={CreditCardIcon}
          title="Quyết định 2345 & Sinh trắc học Tài chính"
          subtitle="Cú siết toàn diện lên mọi tài khoản 'rác', tiền bẩn và giao dịch không rõ nguồn gốc"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Quy định bắt buộc quét khuôn mặt và khớp dữ liệu căn cước gắn chip (NFC) khi chuyển khoản trên 10 triệu đồng hoặc tổng giao dịch ngày vượt quá 20 triệu đồng là đòn chí mạng giáng vào:
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">Triệt tiêu Tài khoản Mua bán / Thuê mướn</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Hàng triệu tài khoản ngân hàng ảo được các đường dây cờ bạc trực tuyến, lừa đảo xuyên biên giới và rửa tiền sử dụng đã bị vô hiệu hóa trong một đêm vì không thể đưa mặt thật ra xác thực.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-500">Thuế & Minh bạch Doanh thu Cá nhân</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Mọi dòng tiền kinh doanh online, kiều hối không chính thức và giao dịch thương mại phi chính thức đều được liên kết trực tiếp với mã định danh cá nhân và cơ quan thuế.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: SÁP NHẬP ĐỊA GIỚI HÀNH CHÍNH                       */}
        {/* ============================================================ */}
        <ArticleSection
          id="sat-nhap-tinh-thanh"
          badge="Phần 3: Tái cấu trúc Địa lý"
          icon={MapPinIcon}
          title="Sáp nhập Địa giới: Triệt tiêu 'Vua con' Địa phương"
          subtitle="Cuộc tinh gọn bộ máy cấp huyện, xã và liên kết vùng lớn nhất lịch sử"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Song song với siết dòng tiền là đề án sáp nhập hàng trăm huyện, xã trên khắp cả nước và nhen nhóm kế hoạch sáp nhập các tỉnh thành nhỏ không đủ tiêu chí dân số hoặc diện tích.
            </ArticleParagraph>

            {/* Illustration 2 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/dai-phau-sat-nhap-tinh.png"
                  alt="Sáp nhập tỉnh thành và tinh gọn bộ máy"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Cắt giảm các tầng nấc trung gian, giảm bớt chi phí nuôi bộ máy và xóa bỏ các 'vùng đệm' cát cứ của quan chức tỉnh.
              </p>
            </div>

            <ArticleParagraph>
              Khi địa giới hành chính được sáp nhập, số lượng ghế lãnh đạo giảm đi một nửa, các mạng lưới sân sau quen thói ăn bám ngân sách huyện/xã bị chặt đứt. Quyền điều phối ngân sách và quy hoạch đất đai được rút thẳng lên cấp vùng và trung ương.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: LUẬT ĐẤT ĐAI 2024                                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="luat-dat-dai-2024"
          badge="Phần 4: Thị trường Bất động sản"
          icon={LayersIcon}
          title="Luật Đất Đai: Siết van Dòng tiền Đầu cơ"
          subtitle="Bỏ khung giá đất, tính giá theo thị trường và minh bạch hóa cơ sở dữ liệu quốc gia"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Bất động sản — nơi trú ẩn và rửa tiền an toàn nhất của giới giàu và quan chức suốt 30 năm qua — đã chính thức bị đưa vào kính hiển vi:
            </ArticleParagraph>

            {/* Illustration 3 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/dai-phau-luat-dat-dai.png"
                  alt="Luật Đất đai 2024 và siết thuế bất động sản"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bỏ khung giá đất, áp giá thị trường và định danh quyền sở hữu bất động sản qua số CCCD.
              </p>
            </div>

            <ArticleQuote
              context="Bản chất cuộc chuyển dịch Đất đai"
              quote="“Thời kỳ mua bán đất 'hai giá' (giá kê khai công chứng thấp hơn giá thực tế để trốn thuế) đã chết. Khi cơ sở dữ liệu đất đai kết nối với ngân hàng và thuế, bất kỳ dòng tiền bất minh nào chảy vào bất động sản đều để lại dấu vết không thể tẩy xóa.”"
              onCopy={() =>
                handleCopyText(
                  "“Thời kỳ mua bán đất 'hai giá' đã chết. Khi cơ sở dữ liệu đất đai kết nối với ngân hàng và thuế, bất kỳ dòng tiền bất minh nào chảy vào bất động sản đều để lại dấu vết không thể tẩy xóa.” — Bocchi981 (VietTalk)",
                  "quote-land"
                )
              }
              copied={copiedQuote === "quote-land"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: TẬP QUYỀN SỐ HÓA                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="tap-quyen-so-hoa"
          badge="Phần 5: Mô hình Quản trị"
          icon={CpuIcon}
          title="Tập quyền Tuyệt đối & Nhà nước Kỹ thuật số"
          subtitle="Dữ liệu trở thành công cụ tối thượng để kiểm soát toàn diện xã hội"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cơ sở dữ liệu quốc gia về dân cư (VNeID) không còn đơn thuần là một ứng dụng hành chính, mà đã trở thành <strong>hệ điều hành của toàn bộ xã hội</strong>. Từ bằng lái xe, bảo hiểm y tế, sổ hộ khẩu, tài sản, thuế cho đến lịch sử di chuyển và giao dịch đều được tích hợp vào một mã định danh duy nhất.
            </ArticleParagraph>

            <ArticlePillarCard pillarNumber="1" title="Nguyên lý Vận hành của Nhà nước Số" badgeColor="red">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                KHÔNG CẦN DÙNG BẠO LỰC CƠ HỌC — CHỈ CẦN VÔ HIỆU HÓA DANH TÍNH SỐ.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Trong mô hình này, nếu một cá nhân bị khóa tài khoản định danh số hoặc tài khoản ngân hàng, họ sẽ lập tức bị cô lập khỏi toàn bộ nền kinh tế: không thể mua vé tàu xe, không thể thuê nhà, không thể chuyển tiền, không thể khám bệnh. Đó là hình thức cưỡng chế vô hình nhưng có sức mạnh tuyệt đối.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: SỰ CÁO CHUNG CỦA KINH TẾ NGẦM                     */}
        {/* ============================================================ */}
        <ArticleSection
          id="xoa-so-phi-chinh-thuc"
          badge="Phần 6: Tác động Xã hội"
          icon={ShieldAlertIcon}
          title="Sự Cáo Chung của Khu vực Kinh Tế Ngầm"
          subtitle="Tầng lớp kinh doanh tự do, tiểu thương và người lao động phi chính thức sẽ đi về đâu?"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Việt Nam từng có một khu vực kinh tế phi chính thức khổng lồ (ước tính 25–30% GDP) dựa trên tiền mặt, buôn bán vỉa hè, cho vay mượn truyền miệng và trốn thuế tự nhiên. Khu vực này giúp hàng triệu người nghèo sinh tồn qua các cuộc khủng hoảng.
            </ArticleParagraph>

            <ArticleParagraph>
              Nhưng khi dòng tiền bị số hóa 100%, biên lợi nhuận của các mô hình kinh doanh nhỏ lẻ sẽ bị bào mòn bởi thuế VAT, thuế thu nhập cá nhân và chi phí tuân thủ quy định. Kẻ sống sót chỉ còn là các tập đoàn lớn có năng lực tối ưu hóa chi phí quy mô.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: CỤC DIỆN 5-10 NĂM TỚI                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="cuc-dien-10-nam-toi"
          badge="Phần 7: Dự phóng Tương lai"
          icon={TrendingUpIcon}
          title="Cục Diện 5–10 Năm Tới: 3 Xu Hướng Không Thể Đảo Ngược"
          subtitle="Chuẩn bị gì trước bức tranh kinh tế và thể chế mới?"
          themeColor="red"
        >
          <div className="space-y-4">
            {/* Illustration 4 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/dai-phau-cuc-dien-tuong-lai.png"
                  alt="Cục diện phát triển 5-10 năm tới"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bức tranh kinh tế phân hóa mạnh mẽ: Tinh hoa số hóa vs Tầng lớp bị đào thải.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3.5 rounded-2xl border border-rose-500/30 bg-rose-950/20 space-y-1.5">
                <div className="text-xs font-bold text-rose-400">1. Thuế & Minh bạch Gắt gao</div>
                <p className="text-xs text-muted-foreground">
                  Thuế sẽ trở thành nguồn thu sống còn của ngân sách. Mọi kẽ hở chuyển giá, trốn thuế sẽ bị AI quét và xử phạt tự động.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-amber-950/20 space-y-1.5">
                <div className="text-xs font-bold text-amber-500">2. Bất động sản Dòng tiền</div>
                <p className="text-xs text-muted-foreground">
                  Đất nền đầu cơ bỏ hoang sẽ bị đánh thuế cao hoặc ứ đọng thanh khoản. Dòng tiền dịch chuyển sang BĐS tạo ra dòng tiền khai thác thật.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-blue-500/30 bg-blue-950/20 space-y-1.5">
                <div className="text-xs font-bold text-blue-400">3. Chuyên nghiệp hóa Kỹ năng</div>
                <p className="text-xs text-muted-foreground">
                  Lao động tay chân đơn giản bị ép vào khuôn khổ pháp lý. Ai nắm bắt được công nghệ số và kỹ năng chuyên sâu mới trụ vững.
                </p>
              </div>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: KHẢO SÁT & TỔNG KẾT                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="khao-sat-the-che"
          badge="Phần 8: Đúc kết"
          icon={SparklesIcon}
          title="Khảo sát Độc giả & Lời khuyên Chiến lược"
          subtitle="Thích nghi hay bị đào thải trong cỗ máy quốc gia mới"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleQuote
              context="Bocchi981 — Thông điệp cốt lõi"
              quote="“Đừng bao giờ đối đầu với một cỗ máy nhà nước đang trong quá trình số hóa và siết chặt kỷ cương. Cách duy nhất để sống sót là: Hiểu rõ luật chơi mới, hợp pháp hóa dòng tiền của mình, và chuẩn bị sẵn phương án đa dạng hóa tài sản phòng vệ.”"
              onCopy={() =>
                handleCopyText(
                  "“Đừng bao giờ đối đầu với một cỗ máy nhà nước đang trong quá trình số hóa và siết chặt kỷ cương. Cách duy nhất để sống sót là: Hiểu rõ luật chơi mới, hợp pháp hóa dòng tiền của mình, và chuẩn bị sẵn phương án đa dạng hóa tài sản phòng vệ.” — Bocchi981 (VietTalk)",
                  "quote-strategy-17"
                )
              }
              copied={copiedQuote === "quote-strategy-17"}
            />

            {/* Poll */}
            <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-rose-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Cải cách Thể chế
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Bạn đánh giá tác động lớn nhất của đợt đại phẫu thể chế 1/7/2025 là gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Trung ương siết chặt kiểm soát dòng tiền và xóa bỏ hoàn toàn tính cát cứ của 'vua con' địa phương",
                  "Minh bạch hóa nền kinh tế, giảm thiểu tội phạm lừa đảo và rửa tiền qua tài khoản rác",
                  "Gia tăng gánh nặng thuế và chi phí tuân thủ lên vai các hộ kinh doanh nhỏ lẻ",
                ].map((opt, idx) => {
                  const total = pollCounts.reduce((a, b) => a + b, 0);
                  const pct = Math.round((pollCounts[idx] / total) * 100);
                  const isSelected = pollVote === idx;

                  return (
                    <button
                      key={idx}
                      onClick={() => handleVote(idx)}
                      disabled={pollVote !== null}
                      className={cn(
                        "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                        isSelected
                          ? "border-rose-500 bg-rose-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {pollVote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-rose-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {pollVote !== null && (
                          <span className="font-mono text-xs font-bold text-rose-400 shrink-0 ml-2">
                            {pct}% ({pollCounts[idx].toLocaleString()})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Author Attribution and Source link */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors shadow-2xs"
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
