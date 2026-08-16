"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  LandmarkIcon,
  CrownIcon,
  ShieldAlertIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  ExternalLinkIcon,
  FlameIcon,
  UsersIcon,
  ScaleIcon,
  BookOpenIcon,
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
  { id: "loi-canh-bao-plato", label: "1. Lời Cảnh Báo 2400 Năm của Plato", icon: BookOpenIcon, cat: "Cội nguồn" },
  { id: "4-giai-doan-thoai-hoa", label: "2. 4 Giai Đoạn Suy Thoái Chính Thể", icon: LayersIcon, cat: "Quy luật" },
  { id: "tu-do-qua-da", label: "3. Khi Tự Do Biến Thành Vô Chính Phủ", icon: FlameIcon, cat: "Bệnh lý" },
  { id: "ke-mi-dan-xuat-hien", label: "4. Sự Ra Đời của Kẻ Mị Dân (Demagogue)", icon: UsersIcon, cat: "Cơ chế" },
  { id: "tu-champion-den-tyrant", label: "5. Từ 'Anh Hùng Nhân Dân' đến Bạo Chúa", icon: CrownIcon, cat: "Biến chất" },
  { id: "soi-chieu-nuoc-my", label: "6. Soi Chiếu Thực Trạng Nước Mỹ Hiện Đại", icon: LandmarkIcon, cat: "Thực tế" },
  { id: "khao-sat-dan-chu", label: "7. Khảo sát & Lời Kết của Triết học", icon: SparklesIcon, cat: "Tổng kết" },
];

export function KhiBaoChuaSinhRaArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1650, 420, 580]);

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
      themeColor="indigo"
      topicLabel="Triết học Chính trị"
      readTime="16 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="loi-canh-bao-plato"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/40 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-indigo-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Plato • The Republic (Book VIII)
            </div>
            <Link
              href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Bạo chúa không tự nhiên từ trên trời rơi xuống, cũng không sinh ra từ chế độ quân chủ. Bạo chúa sinh ra từ chính lòng một nền dân chủ tha hóa, nơi sự tự do vô độ đã biến thành hỗn loạn.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-indigo-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-indigo-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: LỜI CẢNH BÁO PLATO                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="loi-canh-bao-plato"
          badge="Phần 1: Cội nguồn Triết học"
          icon={BookOpenIcon}
          title="Lời Cảnh Báo 2400 Năm của Plato trong 'The Republic'"
          subtitle="Tại sao nền dân chủ cổ đại Athens lại dẫn đến cái chết oan nghiệt của Socrates?"
          themeColor="indigo"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cách đây 2400 năm, chứng kiến người thầy Socrates kính yêu bị nền dân chủ Athens kết án tử hình bằng chén thuốc độc chỉ vì những lời hùng biện mị dân của đám đông, Plato đã dành cả cuộc đời để nghiên cứu về <strong>bản chất của các thể chế chính trị</strong>.
            </ArticleParagraph>

            {/* Illustration 1 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/bao-chua-dan-chu-cover.png"
                  alt="Plato và lời cảnh báo về sự sụp đổ của nền dân chủ"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bức họa kinh điển: Nền dân chủ khi đạt đến giới hạn cực đoan sẽ tự đào hố chôn chính mình để nhường chỗ cho bạo quyền.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: 4 GIAI ĐOẠN THOÁI HÓA CHÍNH THỂ                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="4-giai-doan-thoai-hoa"
          badge="Phần 2: Chu trình Thoái hóa"
          icon={LayersIcon}
          title="4 Giai Đoạn Thoái Hóa Chính Thể (Platonic Cycle)"
          subtitle="Quy luật tiến hóa không thể tránh khỏi từ Aristocracy đến Tyranny"
          themeColor="indigo"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong Quyển VIII của tác phẩm <em>Cộng Hòa</em>, Plato mô tả vòng lặp suy tàn của các xã hội loài người qua 4 bước:
            </ArticleParagraph>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <ArticleCard variant="blue" className="space-y-1.5">
                <div className="text-xs font-bold text-blue-400">1. Aristocracy (Quý tộc Trí tuệ) ➔ Timocracy</div>
                <p className="text-xs text-muted-foreground">
                  Ban đầu cai trị bởi các triết gia có đạo đức và trí tuệ. Theo thời gian, lòng kiêu hãnh và danh dự quân sự chiếm ưu thế, biến thành chế độ chiến binh (Timocracy).
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-1.5">
                <div className="text-xs font-bold text-amber-500">2. Timocracy ➔ Oligarchy (Tài phiệt trị)</div>
                <p className="text-xs text-muted-foreground">
                  Lòng tham tiền bạc thay thế lòng yêu danh dự. Người giàu nắm quyền, người nghèo bị tước đoạt tiếng nói, phân hóa giàu nghèo ngày càng sâu sắc.
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-1.5">
                <div className="text-xs font-bold text-purple-400">3. Oligarchy ➔ Democracy (Dân chủ)</div>
                <p className="text-xs text-muted-foreground">
                  Người nghèo nổi dậy lật đổ giới tài phiệt, thiết lập nền dân chủ nơi mọi người đều bình đẳng và tự do làm mọi điều mình muốn.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-1.5">
                <div className="text-xs font-bold text-rose-500">4. Democracy ➔ Tyranny (Bạo chúa trị)</div>
                <p className="text-xs text-muted-foreground">
                  Sự tự do quá đà biến thành hỗn loạn, xã hội mất phương hướng. Một kẻ mị dân xuất hiện tự xưng là "đấng cứu thế" và thâu tóm toàn bộ quyền lực độc tài.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: TỰ DO QUÁ ĐÀ & VÔ CHÍNH PHỦ                      */}
        {/* ============================================================ */}
        <ArticleSection
          id="tu-do-qua-da"
          badge="Phần 3: Mầm mống Bệnh tật"
          icon={FlameIcon}
          title="Khi Tự Do Biến Thành Vô Chính Phủ"
          subtitle="Căn bệnh ung thư của nền dân chủ khi mọi trật tự đạo đức bị xóa nhòa"
          themeColor="indigo"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Plato chỉ ra rằng điểm yếu chí mạng của nền dân chủ là <strong>sự say xỉn trong cơn khát tự do</strong>:
            </ArticleParagraph>

            <ArticleQuote
              context="Plato — The Republic (Book VIII)"
              quote="“Khi một nhà nước dân chủ say sưa trong thứ rượu tự do nguyên chất do những kẻ dâng rượu tồi phục vụ, trật tự bắt đầu đảo lộn: Cha mẹ sợ con cái, thầy giáo nịnh bợ học sinh, và luật pháp bị xem như thứ xiềng xích lỗi thời cần phải đạp đổ.”"
              onCopy={() =>
                handleCopyText(
                  "“Khi một nhà nước dân chủ say sưa trong thứ rượu tự do nguyên chất... Cha mẹ sợ con cái, thầy giáo nịnh bợ học sinh, và luật pháp bị xem như thứ xiềng xích lỗi thời.” — Plato (The Republic)",
                  "quote-plato-freedom"
                )
              }
              copied={copiedQuote === "quote-plato-freedom"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: SỰ RA ĐỜI CỦA KẺ MỊ DÂN                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="ke-mi-dan-xuat-hien"
          badge="Phần 4: Kịch bản Mị dân"
          icon={UsersIcon}
          title="Sự Ra Đời của Kẻ Mị Dân (Demagogue / Champion of the People)"
          subtitle="Cách thức một bạo chúa tương lai chiếm trọn trái tim của đám đông phẫn nộ"
          themeColor="indigo"
        >
          <div className="space-y-4">
            {/* Illustration 2 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/bao-chua-demagogue.png"
                  alt="Kẻ mị dân thao túng đám đông"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Kẻ mị dân luôn hứa hẹn trừng phạt kẻ thù của nhân dân và đem lại sự giàu sang dễ dàng.
              </p>
            </div>

            <ArticleParagraph>
              Trong một xã hội dân chủ bị xé nát bởi bất bình đẳng giữa giới tài phiệt và người nghèo, kẻ mị dân xuất hiện với tư cách là <strong>“Người Bảo Vệ Nhân Dân”</strong>. Hắn hứa hẹn chia lại tài sản của người giàu, xóa nợ cho người nghèo và trừng phạt các nhóm thiểu số hoặc kẻ thù bên ngoài. Đám đông mê muội tôn sùng hắn như một vị cứu tinh.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: TỪ ANH HÙNG ĐẾN BẠO CHÚA                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="tu-champion-den-tyrant"
          badge="Phần 5: Sự Biến chất"
          icon={CrownIcon}
          title="Từ 'Anh Hùng Nhân Dân' Biến Thành Bạo Chúa Tàn Độc"
          subtitle="Khi quyền lực tuyệt đối được củng cố bằng nỗi sợ hãi và chiến tranh liên miên"
          themeColor="indigo"
        >
          <div className="space-y-4">
            <ArticlePillarCard pillarNumber="1" title="Chiến lược Giữ Quyền của Bạo Chúa (Theo Plato)" badgeColor="purple">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                LUÔN KÍCH ĐỘNG CHIẾN TRANH ĐỂ DÂN CHÚNG CẦN MỘT LÃNH TỤ TỐI CAO.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Để không ai có thời gian phản biện hay chất vấn về kinh tế, bạo chúa liên tục tạo ra các kẻ thù tưởng tượng. Hắn thanh trừng những người thông minh và trung thực nhất xung quanh mình (vì sợ bị lật đổ), và chỉ giữ lại những kẻ nịnh bợ, tay sai bạo lực.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: SOI CHIẾU NƯỚC MỸ HIỆN ĐẠI                        */}
        {/* ============================================================ */}
        <ArticleSection
          id="soi-chieu-nuoc-my"
          badge="Phần 6: Thực tế Đương đại"
          icon={LandmarkIcon}
          title="Soi Chiếu Nước Mỹ Hiện Đại Qua Lăng Kính Plato"
          subtitle="Nước Mỹ đang ở giai đoạn nào trong chu trình sụp đổ chính thể?"
          themeColor="indigo"
        >
          <div className="space-y-4">
            {/* Illustration 3 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/bao-chua-tyranny-birth.png"
                  alt="Nước Mỹ giữa lằn ranh dân chủ và độc tài"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Sự suy yếu của niềm tin thể chế và sự trỗi dậy của các phong trào tôn sùng cá nhân.
              </p>
            </div>

            <ArticleCallout variant="danger" icon={AlertTriangleIcon} title="Dấu hiệu cảnh báo khẩn cấp">
              Nước Mỹ đang trải qua giai đoạn chuyển tiếp đầy nguy hiểm giữa <strong>Oligarchy tha hóa</strong> và <strong>Dân chủ mị dân</strong>. Khi người dân mất niềm tin vào tòa án, bầu cử và báo chí chính thống, mảnh đất màu mỡ cho một bạo chúa thực sự đã được dọn sẵn.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: KHẢO SÁT & TỔNG KẾT                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="khao-sat-dan-chu"
          badge="Phần 7: Đúc kết"
          icon={SparklesIcon}
          title="Khảo sát Độc giả & Lời Kết của Triết học"
          subtitle="Bài học bảo vệ thể chế tự do trước bóng ma độc tài"
          themeColor="indigo"
        >
          <div className="space-y-4">
            <ArticleQuote
              context="Bocchi981 — Kết luận bài luận"
              quote="“Một xã hội muốn duy trì tự do bền vững không phải là một xã hội hô hào khẩu hiệu tự do to nhất, mà là một xã hội có những công dân biết tự kỷ luật, tôn trọng chân lý và không bao giờ trao quyền lực tối thượng cho bất kỳ cá nhân cứu thế nào.”"
              onCopy={() =>
                handleCopyText(
                  "“Một xã hội muốn duy trì tự do bền vững... là một xã hội có những công dân biết tự kỷ luật, tôn trọng chân lý và không bao giờ trao quyền lực tối thượng cho bất kỳ cá nhân cứu thế nào.” — Bocchi981 (VietTalk)",
                  "quote-democracy-final"
                )
              }
              copied={copiedQuote === "quote-democracy-final"}
            />

            {/* Poll */}
            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-indigo-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Triết học Chính trị
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, yếu tố nào nguy hiểm nhất đe dọa sự tồn vong của một nền dân chủ?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Sự trỗi dậy của các chính trị gia mị dân khai thác nỗi sợ và sự tức giận của đám đông",
                  "Sự bất bình đẳng tài sản tột cùng do giới tài phiệt lũng đoạn chính sách",
                  "Sự thờ ơ và thiếu hiểu biết chính trị của đại đa số cử tri",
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
                          ? "border-indigo-500 bg-indigo-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {pollVote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-indigo-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {pollVote !== null && (
                          <span className="font-mono text-xs font-bold text-indigo-400 shrink-0 ml-2">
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
                href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-colors shadow-2xs"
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
