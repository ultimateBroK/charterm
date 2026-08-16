"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  FlameIcon,
  GlobeIcon,
  ShieldAlertIcon,
  TrendingDownIcon,
  DollarSignIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  ExternalLinkIcon,
  ScaleIcon,
  FactoryIcon,
  Building2Icon,
  UsersIcon,
  AlertTriangleIcon,
  LayersIcon,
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
  { id: "nguon-goc-maga", label: "1. Ảo ảnh Toàn Cầu Hóa & Nguồn gốc MAGA", icon: GlobeIcon, cat: "Khởi nguồn" },
  { id: "rust-belt-bi-bo-roi", label: "2. Bi kịch Rust Belt: 'Vành đai Rỉ sét'", icon: FactoryIcon, cat: "Hiện thực" },
  { id: "lien-minh-tinh-hoa", label: "3. Wall Street & Silicon Valley làm giàu", icon: DollarSignIcon, cat: "Bóc lột" },
  { id: "qua-bom-phan-no", label: "4. Quả Bom Phẫn Nộ Giai Cấp Bùng Nổ", icon: FlameIcon, cat: "Bùng nổ" },
  { id: "su-tra-thu-forgotten", label: "5. Cuộc Trả Thù của Kẻ Bị Lãng Quên", icon: ShieldAlertIcon, cat: "Chính trị" },
  { id: "quay-lai-can-chu", label: "6. Con Quái Vật Quay Lại Cắn Kẻ Đẻ Ra Nó", icon: AlertTriangleIcon, cat: "Nghịch lý" },
  { id: "phan-cuc-khong-dao-nguoc", label: "7. Sự Phân Cực Không Thể Đảo Ngược", icon: LayersIcon, cat: "Tương lai" },
  { id: "khao-sat-maga", label: "8. Khảo sát & Bài học Cho Các Quốc Gia", icon: SparklesIcon, cat: "Tổng kết" },
];

export function MagaConQuaiVatArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1780, 290, 640]);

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
      themeColor="amber"
      topicLabel="Địa chính trị & Kinh tế"
      readTime="22 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="nguon-goc-maga"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/40 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-amber-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Kinh tế Chính trị & Toàn Cầu Hóa
            </div>
            <Link
              href="https://viettalk.substack.com/p/maga-con-quai-vat-sinh-ra-tu-toan"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Đừng hỏi vì sao có MAGA. Hãy hỏi vì sao cả một hệ thống chính trị và tài phiệt đã dựng nên nó – rồi giờ đây bất lực nhìn nó quay lại cắn chính cổ họng mình.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-amber-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-amber-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: NGUỒN GỐC TOÀN CẦU HÓA                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="nguon-goc-maga"
          badge="Phần 1: Lịch sử 40 năm"
          icon={GlobeIcon}
          title="Ảo ảnh Toàn Cầu Hóa & Cội Rễ của Phong trào MAGA"
          subtitle="Khi bài toán tối đa hóa lợi nhuận của giới tinh hoa bỏ rơi hàng chục triệu người lao động"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong suốt 4 thập kỷ từ thập niên 1980 đến 2016, một giáo điều duy nhất thống trị cả hai đảng Dân chủ và Cộng hòa tại Washington: <strong>Chủ nghĩa Tân tự do (Neoliberalism) và Toàn cầu hóa không giới hạn</strong>.
            </ArticleParagraph>

            <ArticleParagraph>
              Lời hứa hẹn rất hào nhoáng: Rỡ bỏ thuế quan, tự do hóa thương mại, chuyển dịch nhà máy sang các quốc gia có nhân công giá rẻ (Trung Quốc, Mexico, Đông Nam Á). Hàng hóa sẽ rẻ hơn, GDP sẽ tăng, và mọi người dân Mỹ đều sẽ trở thành những "chuyên gia tri thức" ngồi phòng máy lạnh. Nhưng thực tế là một vụ cướp bóc giai cấp quy mô lớn nhất lịch sử hiện đại.
            </ArticleParagraph>

            {/* Illustration 1 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[400px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/maga-quai-vat-cover.png"
                  alt="MAGA - Con quái vật sinh ra từ toàn cầu hóa"
                  fill
                  className="object-contain bg-zinc-950/60"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Sự trỗi dậy của phong trào MAGA là phản ứng miễn dịch dữ dội của những người dân lao động bị hệ thống toàn cầu hóa bỏ rơi.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: BI KỊCH RUST BELT                                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="rust-belt-bi-bo-roi"
          badge="Phần 2: Vùng Đất Hoang Phế"
          icon={FactoryIcon}
          title="Bi kịch Rust Belt: 'Vành Đai Rỉ Sét' và Thế Hệ Bị Bỏ Rơi"
          subtitle="Sự sụp đổ của các trung tâm công nghiệp Ohio, Michigan, Pennsylvania và Wisconsin"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Hàng triệu việc làm công nghiệp sản xuất (thép, ô tô, chế tạo máy) vốn là trụ cột giúp tầng lớp trung lưu Mỹ nuôi sống cả gia đình với một người đi làm đã biến mất chỉ sau vài năm.
            </ArticleParagraph>

            {/* Illustration 2 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/maga-rust-belt.png"
                  alt="Nhà máy bỏ hoang tại Rust Belt"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Các nhà máy hoang tàn, thị trấn biến thành thị trấn ma và đại dịch thuốc giảm đau Opioid quét qua Rust Belt.
              </p>
            </div>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Vết thương xã hội không được chữa lành">
              Khi nhà máy đóng cửa, cộng đồng tan vỡ, tỷ lệ ly hôn, tội phạm và tử vong do sốc thuốc (Opioid / Fentanyl) tăng vọt. Trong khi đó, giới tinh hoa ở New York và Washington chỉ nhún vai bảo họ: <em>“Hãy học viết code đi” (Learn to code)</em>.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: LIÊN MINH TINH HOA                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="lien-minh-tinh-hoa"
          badge="Phần 3: Kẻ Hưởng Lợi"
          icon={DollarSignIcon}
          title="Wall Street & Silicon Valley: Bữa Tiệc Siêu Lợi Nhuận"
          subtitle="Dòng tiền chảy về đâu trong khi các thị trấn công nghiệp chết mòn?"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Toàn cầu hóa không làm nước Mỹ nghèo đi về tổng tài sản, nhưng nó tạo ra sự <strong>bất bình đẳng phân phối tài sản tàn khốc</strong>:
            </ArticleParagraph>

            {/* Illustration 3 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/maga-wall-street.png"
                  alt="Wall Street và bất bình đẳng tài sản"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Top 1% tinh hoa tài chính và công nghệ gom hết 90% thành quả tăng trưởng của toàn cầu hóa.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-500">Giới Tài phiệt & Công nghệ</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Cổ phiếu tăng phi mã nhờ cắt giảm chi phí nhân công, trốn thuế qua các thiên đường hải ngoại, thu lợi hàng ngàn tỷ USD.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">Công nhân Lao động Bản địa</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Thu nhập thực tế (điều chỉnh lạm phát) đình trệ suốt 40 năm, mất bảo hiểm y tế, mất lương hưu và mất đi phẩm giá lao động.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: QUẢ BOM PHẪN NỘ BÙNG NỔ                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="qua-bom-phan-no"
          badge="Phần 4: Ngòi nổ Chính trị"
          icon={FlameIcon}
          title="Quả Bom Phẫn Nộ Giai Cấp & Sự Xuất Hiện của Donald Trump"
          subtitle="Trump không tạo ra MAGA — MAGA đã tạo ra hiện tượng Trump"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Năm 2016, Donald Trump không tranh cử như một chính trị gia truyền thống. Ông nói đúng thứ ngôn ngữ thô ráp, giận dữ mà hàng chục triệu người lao động Mỹ khao khát được nghe:
            </ArticleParagraph>

            <ArticleQuote
              context="Thông điệp đánh trúng tâm can người lao động"
              quote="“Các chính trị gia Washington đã làm giàu cho các quốc gia khác trong khi làm kiệt quệ đất nước chúng ta. Nhà máy của các bạn bị đóng cửa, công việc của các bạn bị đánh cắp. Kể từ hôm nay, chỉ có NƯỚC MỸ TRÊN HẾT (America First)!”"
              onCopy={() =>
                handleCopyText(
                  "“Các chính trị gia Washington đã làm giàu cho các quốc gia khác trong khi làm kiệt quệ đất nước chúng ta. Kể từ hôm nay, chỉ có NƯỚC MỸ TRÊN HẾT!” — Donald Trump (2016)",
                  "quote-trump-2016"
                )
              }
              copied={copiedQuote === "quote-trump-2016"}
            />

            <ArticleParagraph>
              Đám đông không quan tâm Trump là tỷ phú ăn nói bặm trợn hay có đời tư phức tạp. Họ nhìn thấy ở ông một <strong>“chiếc gậy bóng chày”</strong> để họ ném thẳng vào mặt bộ máy cai trị Washington và giới tài phiệt truyền thông đã lừa dối họ suốt nhiều thập kỷ.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: CUỘC TRẢ THÙ CỦA KẺ BỊ LÃNG QUÊN                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="su-tra-thu-forgotten"
          badge="Phần 5: Đảo ngược Trật tự"
          icon={ShieldAlertIcon}
          title="Cuộc Trả Thù của Những Kẻ Bị Lãng Quên"
          subtitle="Thuế quan, bảo hộ mậu dịch và đập vỡ các hiệp ước thương mại tự do"
          themeColor="amber"
        >
          <div className="space-y-4">
            {/* Illustration 4 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/maga-trade-war.png"
                  alt="Chiến tranh thương mại và bảo hộ mậu dịch"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Chiến tranh thương mại Mỹ - Trung và sự chấm dứt của kỷ nguyên thương mại tự do không kiểm soát.
              </p>
            </div>

            <ArticleParagraph>
              Chính sách áp thuế trừng phạt lên thép, nhôm và hàng hóa nhập khẩu, rút khỏi TPP, đàm phán lại NAFTA (USMCA) không chỉ là kinh tế — đó là <strong>hành động trả thù chính trị</strong> của tầng lớp lao động đối với trật tự toàn cầu hóa. Họ sẵn sàng chịu giá hàng hóa tiêu dùng đắt đỏ hơn để bảo vệ việc làm trong nước.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: QUAY LẠI CẮN CHỦ                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="quay-lai-can-chu"
          badge="Phần 6: Nghịch lý Toàn cầu"
          icon={AlertTriangleIcon}
          title="Con Quái Vật Quay Lại Cắn Kẻ Đẻ Ra Nó"
          subtitle="Giới tinh hoa phương Tây hoảng loạn trước trật tự do chính mình tạo ra"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticlePillarCard pillarNumber="1" title="Nghịch lý Toàn Cầu Hóa" badgeColor="amber">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                KẺ NUÔI DƯỠNG SỰ BẤT BÌNH ĐẲNG CUỐI CÙNG SẼ BỊ CHÍNH SỰ BẤT BÌNH ĐẲNG TIÊU DIỆT.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Giới tinh hoa nghĩ rằng họ có thể hưởng thụ siêu lợi nhuận vô tận mà không phải trả giá xã hội. Giờ đây, họ phải đối mặt với một phong trào dân túy cực đoan không thể kiểm soát, sẵn sàng lật đổ các thể chế dân chủ, từ chối kết quả bầu cử, và xóa bỏ các liên minh quốc tế truyền thống.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: PHÂN CỰC KHÔNG ĐẢO NGƯỢC                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="phan-cuc-khong-dao-nguoc"
          badge="Phần 7: Tương lai Nước Mỹ"
          icon={LayersIcon}
          title="Sự Phân Cực Không Thể Đảo Ngược & Cục Diện Mới"
          subtitle="Nước Mỹ bị xé đôi giữa hai thế giới không còn nói chung một ngôn ngữ"
          themeColor="amber"
        >
          <div className="space-y-4">
            {/* Illustration 5 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/maga-polarization.png"
                  alt="Nước Mỹ phân cực sâu sắc"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Hố sâu ngăn cách giữa các thành phố ven biển giàu có và vùng nội địa nông thôn - công nghiệp.
              </p>
            </div>

            <ArticleParagraph>
              Dù ai thắng cử Tổng thống, phong trào MAGA và sự giận dữ của tầng lớp lao động sẽ không biến mất. Nó đã trở thành một lực lượng văn hóa - chính trị ăn sâu vào căn tính của nửa nước Mỹ.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: KHẢO SÁT & TỔNG KẾT                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="khao-sat-maga"
          badge="Phần 8: Đúc kết"
          icon={SparklesIcon}
          title="Khảo sát Độc giả & Bài học Cho Các Quốc Gia Đang Phát Triển"
          subtitle="Khi bài học phân hóa giai cấp của phương Tây gõ cửa mọi nền kinh tế"
          themeColor="amber"
        >
          <div className="space-y-4">
            <ArticleQuote
              context="Bocchi981 — Lời cảnh báo"
              quote="“Bất kỳ quốc gia nào chạy theo tăng trưởng GDP bằng mọi giá mà bỏ rơi an sinh của tầng lớp lao động dưới đáy, sớm muộn gì cũng sẽ nuôi dưỡng một con quái vật dân túy nuốt chửng chính nền hòa bình của mình.”"
              onCopy={() =>
                handleCopyText(
                  "“Bất kỳ quốc gia nào chạy theo tăng trưởng GDP bằng mọi giá mà bỏ rơi an sinh của tầng lớp lao động dưới đáy, sớm muộn gì cũng sẽ nuôi dưỡng một con quái vật dân túy nuốt chửng chính nền hòa bình của mình.” — Bocchi981 (VietTalk)",
                  "quote-maga-lesson"
                )
              }
              copied={copiedQuote === "quote-maga-lesson"}
            />

            {/* Poll */}
            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Kinh tế Chính trị
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, nguyên nhân cốt lõi nhất dẫn đến sự trỗi dậy của phong trào MAGA là gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Bi kịch kinh tế thực sự của hàng chục triệu công nhân bị toàn cầu hóa và Wall Street bỏ rơi",
                  "Chủ nghĩa mị dân và khả năng kích động đám đông tài tình của Donald Trump",
                  "Sự xung đột văn hóa và phân hóa sâu sắc giữa giới tinh hoa thành thị và nông thôn",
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

            {/* Author Attribution and Source link */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/maga-con-quai-vat-sinh-ra-tu-toan"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors shadow-2xs"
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
