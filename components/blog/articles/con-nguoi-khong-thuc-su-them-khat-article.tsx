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
  CompassIcon,
  EyeIcon,
  LockIcon,
  LayersIcon,
  UsersIcon,
  AlertTriangleIcon,
  BrainIcon,
  ActivityIcon,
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
  { id: "khoi-nguon-quyen-luc", label: "1. Khởi nguồn Quyền lực từ Dưới đáy", icon: SparklesIcon, cat: "Cốt lõi" },
  { id: "dai-phan-quan-dostoevsky", label: "2. Huyền thoại Đại Phán Quan", icon: BookOpenIcon, cat: "Triết học" },
  { id: "nhu-cau-nguoi-cam-den", label: "3. Nhu cầu 'Người Cầm Đèn'", icon: EyeIcon, cat: "Tâm lý" },
  { id: "plato-say-xin-tu-do", label: "4. Plato & Cái bẫy Say xỉn Tự do", icon: ScaleIcon, cat: "Cổ điển" },
  { id: "muon-gio-be-mang", label: "5. Chiêu 'Mượn Gió Bẻ Măng'", icon: FlameIcon, cat: "Thao túng" },
  { id: "tam-giac-quy-bien-khung-hoang", label: "6. 3 Bài học Lịch sử Toàn cầu", icon: ShieldAlertIcon, cat: "Lịch sử" },
  { id: "3-chan-kieng-quyen-luc", label: "7. Ba Chân Kiềng Sụp Đổ", icon: LayersIcon, cat: "Cơ chế" },
  { id: "vong-lap-sau-sup-do", label: "8. Vòng lặp Bạo chúa Kế tiếp", icon: ActivityIcon, cat: "Hệ quả" },
  { id: "loi-thoat-khac-ky", label: "9. Lối Thoát & Tự Do Nội Tâm", icon: CompassIcon, cat: "Giải pháp" },
];

export function ConNguoiKhongThucSuThemKhatArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Interactive Poll
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1420, 210, 680]);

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
      themeColor="purple"
      topicLabel="Triết học Chính trị & Tâm lý"
      readTime="18 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="khoi-nguon-quyen-luc"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-950/40 via-card/80 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-28 text-purple-500/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-purple-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Tâm lý Chính trị & Hiện sinh
            </div>
            <Link
              href="https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-400 hover:text-purple-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Con người không thực sự thèm khát tự do, mà muốn được cai trị. Vì tự do đi kèm với gánh nặng của trách nhiệm khủng khiếp và bắt buộc phải tự quyết giữa vô vàn lựa chọn mà chỉ cần sai một cái là rớt xuống vực sâu.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-purple-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-purple-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: KHỞI NGUỒN QUYỀN LỰC TỪ DƯỚI ĐÁY                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="khoi-nguon-quyen-luc"
          badge="Phần 1: Cốt lõi Vấn đề"
          icon={SparklesIcon}
          title="Khởi Nguồn Quyền Lực: Được Kéo Lên Từ Dưới Đáy"
          subtitle="Tại sao đám đông lại tự nguyện chấp nhận và tôn vinh sự cai trị bạo tàn?"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tại sao con người lại chấp nhận sự cai trị? Bản chất của mối quan hệ giữa tự do và trật tự là gì? Quyền lực thực sự đến từ đâu?
            </ArticleParagraph>

            <ArticleParagraph>
              Người ta nói rất nhiều về các chế độ độc tài trong lịch sử: Đức Quốc Xã, Liên Xô, Trung Quốc... Nhưng làm sao bọn chúng leo được tới đỉnh cao quyền lực đó mà không bị lật đổ dù sự sai trái rành rành trước mắt?
            </ArticleParagraph>

            <ArticleCard variant="purple" className="space-y-3">
              <div className="text-sm font-bold text-purple-400">Đáp án trần trụi:</div>
              <div className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">
                Quyền lực độc tài không chỉ được áp đặt từ trên xuống. Nó được kéo lên từ dưới đáy. Nó là một nhu cầu, một cơn khát của chính đám đông tuyệt vọng.
              </div>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Như mọi kịch bản hoàn hảo nhất trong lịch sử, những bạo chúa không tự nhiên xuất hiện trong chân không. Họ xuất hiện khi đám đông mệt mỏi vì bất an, đói khát và sợ hãi, sẵn sàng dâng hiến tự do của mình để đổi lấy một chiếc bánh mì và một lời hứa hẹn bình yên giả tạo.
              </ArticleParagraph>
            </ArticleCard>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/freedom-cage-cover.png"
                  alt="Con người và chiếc lồng tự do"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Chiếc lồng tâm lý: Khi sự an toàn trong ngục tù trở nên hấp dẫn hơn sự bất định ngoài hoang dã.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: ĐẠI PHÁN QUAN DOSTOEVSKY                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="dai-phan-quan-dostoevsky"
          badge="Phần 2: Triết học Hiện sinh"
          icon={BookOpenIcon}
          title="Huyền Thoại 'Đại Phán Quan' (Dostoevsky)"
          subtitle="3 Cám dỗ trói buộc nhân loại: Phép màu, Điều bí ẩn và Uy quyền tối thượng"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong tuyệt tác <em>“Anh em nhà Karamazov”</em> của nhà văn Nga Fyodor Dostoevsky (ở quyển V, chương <em>“Đại Phán Quan”</em>), câu chuyện đối thoại giữa viên Đại Phán Quan già và Chúa Jesus khi Ngài tái lâm đã vạch trần bản chất yếu đuối nhất của con người:
            </ArticleParagraph>

            <ArticleQuote
              context="Trích The Grand Inquisitor (Dostoevsky)"
              quote="“Tự do lựa chọn giữa thiện và ác là một gánh nặng không thể chịu nổi đối với con người. Chúa đã đánh giá quá cao loài người khi trao cho họ sự tự do. Thứ con người thực sự thèm khát không phải là tự do, mà là Bánh Mì và một kẻ để quỳ lạy.”"
              onCopy={() =>
                handleCopyText(
                  "“Tự do lựa chọn giữa thiện và ác là một gánh nặng không thể chịu nổi đối với con người. Chúa đã đánh giá quá cao loài người khi trao cho họ sự tự do. Thứ con người thực sự thèm khát không phải là tự do, mà là Bánh Mì và một kẻ để quỳ lạy.” — Dostoevsky (The Grand Inquisitor)",
                  "quote-dostoevsky"
                )
              }
              copied={copiedQuote === "quote-dostoevsky"}
            />

            <ArticleParagraph>
              Đại Phán Quan chỉ ra 3 lần Chúa bị quỷ Sa-tăng cám dỗ trong sa mạc, tương ứng với 3 thứ trói buộc linh hồn nhân loại:
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <ArticleCard variant="purple" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-purple-400">1. Phép màu (Miracle)</div>
                <p className="text-xs sm:text-sm text-foreground/90 font-semibold">Biến đá thành bánh mì</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  “Hãy cho họ bánh mì, rồi nhân loại sẽ ngoan ngoãn bò theo như một đàn cừu biết ơn.” Con người thà làm nô lệ no bụng còn hơn làm kẻ tự do chết đói.
                </p>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-blue-400">2. Điều bí ẩn (Mystery)</div>
                <p className="text-xs sm:text-sm text-foreground/90 font-semibold">Gieo mình từ nóc đền thờ</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Con người không chịu nổi sự mơ hồ của lương tâm. Họ cần một giáo điều bí ẩn, một tín điều tuyệt đối để gửi gắm niềm tin mà không cần suy nghĩ.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">3. Uy quyền (Authority)</div>
                <p className="text-xs sm:text-sm text-foreground/90 font-semibold">Toàn bộ vương quốc trần gian</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Một quyền lực duy nhất, tập trung, có khả năng thống nhất toàn nhân loại dưới một trật tự sắt đá, giải phóng họ khỏi trách nhiệm tự quyết định.
                </p>
              </ArticleCard>
            </div>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/11] max-h-[400px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/freedom-grand-inquisitor.png"
                  alt="Đại Phán Quan và Chúa Jesus"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Hình ảnh minh họa: Cuộc đối thoại giữa Đại Phán Quan và Chúa — Trao bánh mì để tước đoạt linh hồn.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: NHU CẦU NGƯỜI CẦM ĐÈN                            */}
        {/* ============================================================ */}
        <ArticleSection
          id="nhu-cau-nguoi-cam-den"
          badge="Phần 3: Tâm lý Đám đông"
          icon={EyeIcon}
          title="Nhu Cầu 'Người Cầm Đèn' & Cơn Khát Trút Bỏ Trách Nhiệm"
          subtitle="Tại sao một lời nói dối có định hướng lại dễ chịu hơn một sự thật hỗn loạn?"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Con người đa phần không thể sống mà chấp nhận <em>“không có lối thoát rõ ràng”</em> giữa một thế giới đầy biến động. Ai cũng mù, nhưng tất cả chúng ta đều tuyệt vọng cần một kẻ ra vẻ mình là <strong>“người cầm đèn”</strong>.
            </ArticleParagraph>

            <ArticleParagraph>
              Gã cầm đèn không cần phải đưa ra một lối thoát thật sự. Gã chỉ cần chiếu ngọn đèn vào một con đường duy nhất, dù con đường đó có thể dẫn thẳng vào lò mổ. Gã chỉ tay và hô lớn: <em>“Hãy đi theo ta! Kẻ thù chính là bọn chúng kia kìa! Mọi vấn đề của các người là do bọn ngoại bang, bọn phản bội gây ra!”</em>
            </ArticleParagraph>

            <ArticlePillarCard pillarNumber="1" title="3 Thứ mà 'Kẻ Cầm Đèn' làm thỏa mãn đám đông" badgeColor="purple">
              <ul className="text-xs sm:text-sm text-muted-foreground space-y-2 list-disc list-inside">
                <li>
                  <strong>Đơn giản hóa thế giới:</strong> Mọi sự phức tạp của kinh tế, chính trị, khủng hoảng bỗng chốc thu gọn lại thành một kẻ thù chung cụ thể để căm ghét.
                </li>
                <li>
                  <strong>Xóa bỏ trách nhiệm cá nhân:</strong> Người dân không cần phải suy nghĩ, phân tích hay tự trách bản thân về những thất bại của chính mình. Mọi tội lỗi đã có kẻ khác gánh.
                </li>
                <li>
                  <strong>Mang lại cảm giác thuộc về:</strong> Họ không còn là những cá nhân cô đơn, lạc lõng, mà trở thành một phần của tập thể vĩ đại đang chiến đấu vì lý tưởng chung.
                </li>
              </ul>
            </ArticlePillarCard>

            <ArticleCallout variant="neutral" icon={LockIcon} title="Nhà tù trật tự vs Khu rừng tự do">
              Cái khao khát này mạnh đến mức người ta sẵn sàng bỏ qua những lời nói dối và tội ác trơ trẽn. Bởi vì một lời nói dối có định hướng còn dễ chịu hơn một sự thật hỗn loạn. <strong>Một nhà tù có trật tự còn an toàn hơn một khu rừng tự do đầy hiểm nguy.</strong>
            </ArticleCallout>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/freedom-crowd-psychology.png"
                  alt="Tâm lý đám đông và kẻ dẫn đường"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Đám đông chạy theo ngọn đuốc duy nhất trong đêm đen, dù ngọn đuốc đó đang dẫn về bờ vực.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: PLATO & CÁI BẪY SAY XỈN TỰ DO                     */}
        {/* ============================================================ */}
        <ArticleSection
          id="plato-say-xin-tu-do"
          badge="Phần 4: Triết học Cổ điển"
          icon={ScaleIcon}
          title="Plato & Cái Bẫy 'Say Xỉn Tự Do' Sinh Ra Bạo Chúa"
          subtitle="Khi tự do vô độ phá hủy mọi chuẩn mực, xã hội sẽ tự tìm đến chiếc gông cùm"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Bi kịch lớn nhất không phải là việc một bạo chúa tước đi tự do. Bi kịch lớn nhất là một đám đông, khi đã đủ tuyệt vọng, sẽ <strong>tự tay mang tự do của mình dâng nộp cho bạo chúa</strong>.
            </ArticleParagraph>

            <ArticleParagraph>
              Hơn 2400 năm trước trong tác phẩm <em>Cộng Hòa (The Republic)</em>, Plato đã lập luận rằng nền dân chủ là một hệ thống không bền vững. Vì sao? Vì nó tôn thờ tự do một cách vô độ.
            </ArticleParagraph>

            <ArticleQuote
              context="Plato — The Republic (Book VIII)"
              quote="“Khi một xã hội say xỉn tự do, nó sẽ rơi vào tình trạng vô chính phủ. Cha sợ con, thầy sợ trò, luật pháp bị xem thường. Và từ chính đống tro tàn hỗn loạn đó, người dân vì quá mệt mỏi sẽ tôn vinh một kẻ mị dân mạnh mẽ lên nắm quyền cứu thế — kẻ sau đó sẽ nhanh chóng biến thành một bạo chúa tàn bạo nhất.”"
              onCopy={() =>
                handleCopyText(
                  "“Khi một xã hội say xỉn tự do, nó sẽ rơi vào tình trạng vô chính phủ... Và từ chính đống tro tàn hỗn loạn đó, người dân vì quá mệt mỏi sẽ tôn vinh một kẻ mị dân mạnh mẽ lên nắm quyền cứu thế — kẻ sau đó sẽ nhanh chóng biến thành một bạo chúa tàn bạo nhất.” — Plato",
                  "quote-plato"
                )
              }
              copied={copiedQuote === "quote-plato"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: CHIÊU MƯỢN GIÓ BẺ MĂNG                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="muon-gio-be-mang"
          badge="Phần 5: Chiến thuật Thao túng"
          icon={FlameIcon}
          title="Chiêu 'Mượn Gió Bẻ Măng' — Khai Thác Khủng Hoảng"
          subtitle="Kẻ thù nguy hiểm nhất của kẻ độc tài luôn nằm ở bên trong, không phải bên ngoài"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Hãy nhìn vào ví dụ thực tế: Chỉ 12 ngày sau khi Iran bị Israel không kích, việc đầu tiên chế độ Tehran làm khi có lệnh ngừng bắn không phải là lo cứu trợ người dân hay tái thiết cơ sở hạ tầng, mà là <strong>tăng cường đàn áp nội bộ, săn lùng người bất đồng chính kiến</strong>.
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Quy luật của các chế độ bạo quyền">
              Kẻ thù lớn nhất của bọn độc tài không phải là thế lực nước ngoài, mà nằm chính bên trong lòng đất nước. Vì quyền lực mong manh nên chúng phải liên tục tạo ra cảm giác “nguy cơ ngoại xâm” để hợp thức hóa việc siết chặt nắm đấm cai trị.
            </ArticleCallout>

            <ArticleParagraph>
              Chiêu bài <strong>“Mượn Gió Bẻ Măng”</strong> hay <em>“Khai thác Khủng hoảng để Củng cố Quyền lực”</em> vận hành bằng cách xóa nhòa ranh giới giữa <strong>“phản biện”</strong> và <strong>“phản quốc”</strong>. Bất cứ ai cất tiếng chỉ trích chính quyền về kinh tế, giáo dục hay tham nhũng đều bị dán nhãn là “tiếp tay cho giặc”, “phá hoại an ninh quốc gia”.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: 3 BÀI HỌC LỊCH SỬ TOÀN CẦU                       */}
        {/* ============================================================ */}
        <ArticleSection
          id="tam-giac-quy-bien-khung-hoang"
          badge="Phần 6: Đối chiếu Lịch sử"
          icon={ShieldAlertIcon}
          title="3 Bài Học Lịch Sử: Chiếc Séct Trắng của Nỗi Sợ Hãi"
          subtitle="Những cột mốc toàn cầu khi nỗi sợ biến công dân tự do thành đối tượng bị giám sát"
          themeColor="purple"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <ArticleCard variant="purple" className="space-y-2">
                <div className="text-xs font-mono font-bold text-purple-400">Nước Mỹ sau 11/9/2001</div>
                <div className="text-xs sm:text-sm font-bold text-foreground">Đạo luật PATRIOT ACT</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Lợi dụng cú sốc khủng bố để thông qua quyền nghe lén, theo dõi hàng loạt công dân không cần trát tòa, biến tự do cá nhân thành vật hiến tế cho an ninh.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold text-rose-400">Nước Nga 1999</div>
                <div className="text-xs sm:text-sm font-bold text-foreground">Vụ Nổ Chung Cư Bí Ẩn</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Các vụ nổ chung cư làm hàng trăm người chết đã tạo cớ cho cuộc chiến Chechnya lần 2, đưa một sĩ quan KGB vô danh lên đỉnh cao quyền lực tuyệt đối suốt 25 năm.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold text-amber-400">Thổ Nhĩ Kỳ 2016</div>
                <div className="text-xs sm:text-sm font-bold text-foreground">Cuộc Đảo Chính Hụt</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Erdogan gọi vụ đảo chính là "món quà của thượng đế" để thanh trừng hơn 100.000 thẩm phán, giáo viên, nhà báo và chuyển sang chế độ Tổng thống độc tôn.
                </p>
              </ArticleCard>
            </div>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/freedom-panopticon.png"
                  alt="Nhà tù Panopticon kỹ thuật số"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Panopticon hiện đại: Nơi công dân tự kiểm duyệt hành vi dưới ánh mắt vô hình của bộ máy giám sát.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: BA CHÂN KIỀNG SỤP ĐỔ                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="3-chan-kieng-quyen-luc"
          badge="Phần 7: Quy luật Suy tàn"
          icon={LayersIcon}
          title="Khi Nào Khối U Chết? Ba Chân Kiềng Của Quyền Lực"
          subtitle="Lòng tin, Tiền bạc và Bạo lực — Khi nguồn cạn kiệt thì chế độ sụp đổ ra sao?"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Một chế độ cai trị độc tài dựa trên sự đồng thuận cưỡng ép sẽ không tồn tại vĩnh viễn. Nó đứng trên một chiếc kiềng 3 chân:
            </ArticleParagraph>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl border border-purple-500/30 bg-purple-950/20 p-3.5 space-y-1.5 text-center">
                <div className="text-xs font-mono font-bold text-purple-400 uppercase">Chân 1: Lòng Tin</div>
                <p className="text-xs text-muted-foreground">
                  Lời hứa hẹn về sự ổn định và bánh mì. Khi kinh tế kiệt quệ và bánh mì không còn, chân kiềng đầu tiên gãy vụn.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3.5 space-y-1.5 text-center">
                <div className="text-xs font-mono font-bold text-amber-400 uppercase">Chân 2: Tài Nguyên / Tiền</div>
                <p className="text-xs text-muted-foreground">
                  Ngân sách để nuôi bộ máy quan liêu, truyền thông và mua chuộc các phe nhóm lợi ích trung thành.
                </p>
              </div>

              <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-3.5 space-y-1.5 text-center">
                <div className="text-xs font-mono font-bold text-rose-400 uppercase">Chân 3: Bạo Lực Cưỡng Chế</div>
                <p className="text-xs text-muted-foreground">
                  Lực lượng vũ trang và cảnh sát. Nhưng súng đạn cần tiền nuôi lính; khi hết tiền trả lương, nòng súng sẽ quay đầu.
                </p>
              </div>
            </div>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Khi cả 3 chân kiềng cùng gãy">
              Sự sụp đổ không diễn ra từ từ theo đường thẳng mà diễn ra theo hàm mũ: <strong>Âm ỉ rất lâu, rồi sụp đổ trong chớp mắt</strong> (như Liên Xô năm 1991 hay Mùa Xuân Ả Rập).
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: VÒNG LẶP BẠO CHÚA KẾ TIẾP                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="vong-lap-sau-sup-do"
          badge="Phần 8: Cảnh báo Hiện thực"
          icon={ActivityIcon}
          title="Vòng Lặp Sau Sụp Đổ: Bạo Chúa Mới Trong Chiếc Áo Mới"
          subtitle="Nếu nhận thức của đám đông không thay đổi, ngục tù cũ sẽ chỉ nhường chỗ cho ngục tù mới"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nhưng sau khi bạo chúa ngã xuống, điều gì sẽ xảy ra? Liệu tự do có tự động nở hoa?
            </ArticleParagraph>

            <ArticleParagraph>
              Lịch sử chứng minh một sự thật nghiệt ngã: Một đám đông quen sống trong sự chăn dắt, khi đột ngột bị ném vào tự do, sẽ hoảng loạn và tìm kiếm ngay một <strong>kẻ chăn dắt mới</strong>. Cách mạng Pháp lật đổ Vua Louis XVI để rồi đưa Napoleon lên làm Hoàng đế. Cách mạng Nga lật đổ Sa hoàng để rồi đưa Stalin lên nắm quyền sinh sát.
            </ArticleParagraph>

            {/* Interactive Poll */}
            <div className="rounded-2xl border border-purple-500/30 bg-purple-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-purple-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Nhận thức Độc giả
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, rào cản lớn nhất ngăn cản một xã hội tiến tới tự do thực sự là gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Sự sợ hãi trách nhiệm và thói quen muốn được bao bọc của đám đông",
                  "Sự tàn bạo và tinh vi của bộ máy bạo lực cai trị",
                  "Sự thiếu hụt giáo dục khai phóng và tư duy phản biện độc lập",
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
                          ? "border-purple-500 bg-purple-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {pollVote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-purple-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {pollVote !== null && (
                          <span className="font-mono text-xs font-bold text-purple-400 shrink-0 ml-2">
                            {pct}% ({pollCounts[idx].toLocaleString()})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: LỐI THOÁT KHẮC KỶ                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="loi-thoat-khac-ky"
          badge="Phần 9: Giải pháp Cá nhân"
          icon={CompassIcon}
          title="Lối Thoát Thực Sự: Chủ Nghĩa Khắc Kỷ & Tự Do Nội Tâm"
          subtitle="Không ai có thể giải phóng bạn nếu chính bạn không dám tự chịu trách nhiệm cho cuộc đời mình"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Vậy có lối thoát không? Câu trả lời không nằm ở một cuộc biểu tình rầm rộ hay việc trông chờ một vị cứu tinh khác xuất hiện.
            </ArticleParagraph>

            <ArticleCard variant="purple" className="space-y-3">
              <div className="text-sm font-bold text-purple-400 flex items-center gap-2">
                <ShieldCheckIcon className="size-4.5" />
                Nguyên tắc Tự chủ của Chủ nghĩa Khắc kỷ (Stoicism)
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 list-disc list-inside">
                <li>
                  <strong>Tách biệt những gì ta kiểm soát được và không kiểm soát được:</strong> Bạn không thể thay đổi cả một thể chế trong một đêm, nhưng bạn hoàn toàn kiểm soát được tư duy, kỹ năng, tài chính và tự do trong tâm trí của chính mình.
                </li>
                <li>
                  <strong>Chấp nhận gánh nặng tự do:</strong> Dám tự ra quyết định, dám chấp nhận rủi ro và không đổ lỗi cho hoàn cảnh hay bất kỳ giáo điều nào.
                </li>
                <li>
                  <strong>Xây dựng năng lực độc lập:</strong> Giảm sự phụ thuộc vào sự phân phát của nhà nước, trang bị kỹ năng toàn cầu, bảo vệ sức khỏe và tự do tài chính.
                </li>
              </ul>
            </ArticleCard>

            <ArticleQuote
              context="Lời kết từ Bocchi981"
              quote="“Một người thực sự tự do không phải là người sống trong một đất nước hoàn hảo, mà là người không bao giờ trao chìa khóa tâm trí mình cho bất kỳ kẻ cầm đèn nào.”"
              onCopy={() =>
                handleCopyText(
                  "“Một người thực sự tự do không phải là người sống trong một đất nước hoàn hảo, mà là người không bao giờ trao chìa khóa tâm trí mình cho bất kỳ kẻ cầm đèn nào.” — Bocchi981 (r/VietTalk)",
                  "quote-final"
                )
              }
              copied={copiedQuote === "quote-final"}
            />

            {/* Author and Source Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-6">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 transition-colors shadow-2xs"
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
