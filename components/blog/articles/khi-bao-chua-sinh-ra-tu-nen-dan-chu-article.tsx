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
  TrendingDownIcon,
  LandmarkIcon,
  AlertTriangleIcon,
  GlobeIcon,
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
  { id: "plato-book-viii", label: "1. Lời Cảnh Báo 2400 Năm", icon: SparklesIcon, cat: "Cổ điển" },
  { id: "5-hinh-thai-the-che", label: "2. Chu Kỳ 5 Hình Thái Nhà Nước", icon: LayersIcon, cat: "Triết học" },
  { id: "de-che-chet-tu-trong", label: "3. Nước Mỹ Uống Chén Thuốc Độc", icon: FlameIcon, cat: "Khủng hoảng" },
  { id: "ao-giac-ve-ban-do", label: "4. Ảo Giác 'Vẽ Bản Đồ Thế Giới'", icon: GlobeIcon, cat: "Địa chính trị" },
  { id: "bang-tan-khong-tieng-dong", label: "5. Cái Chết Của Đế Chế", icon: TrendingDownIcon, cat: "Suy tàn" },
  { id: "su-troi-day-demagogue", label: "6. Sự Trỗi Dậy của Kẻ Mị Dân", icon: ShieldAlertIcon, cat: "Bạo chúa" },
  { id: "du-bao-2026-ket-luan", label: "7. Dự Đoán 2026 & Kết Luận", icon: LandmarkIcon, cat: "Dự phóng" },
];

export function KhiBaoChuaSinhRaTuNenDanChuArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Interactive Poll
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([2150, 480, 890]);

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
      themeColor="blue"
      topicLabel="Triết học Chính trị Cổ điển"
      readTime="16 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="plato-book-viii"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-card/80 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-28 text-blue-500/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-blue-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Triết Học Chính Trị & Khủng Hoảng Nền Dân Chủ
            </div>
            <Link
              href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-400 hover:text-blue-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Bạo chúa sinh ra từ nền dân chủ. Đó không phải là lời của tao mà là lời cảnh báo của Plato cách đây 2400 năm trước trong Book VIII — The Republic. Không ai là nô lệ giỏi hơn kẻ từng mê tự do nhất.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-blue-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-blue-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: LỜI CẢNH BÁO 2400 NĂM                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="plato-book-viii"
          badge="Phần 1: Cổ thư Hy Lạp"
          icon={SparklesIcon}
          title="Lời Cảnh Báo 2400 Năm Của Plato (The Republic - Book VIII)"
          subtitle="Tại sao nền dân chủ luôn tự đào hố chôn mình khi sự tự do bị biến chất?"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cách đây 24 thế kỷ, triết gia Hy Lạp Plato đã quan sát sự sụp đổ của nền dân chủ Athens và đúc kết một quy luật sắt đá: <strong>Bạo quyền không sinh ra từ chế độ quân chủ hay quý tộc, mà sinh ra trực tiếp từ lòng một nền dân chủ suy đồi.</strong>
            </ArticleParagraph>

            <ArticleQuote
              context="Plato — The Republic (Book VIII)"
              quote="“Một căn bệnh thừa mứa tự do sẽ hủy hoại nền dân chủ, hệt như căn bệnh thừa mứa sự giàu có đã hủy hoại nền tài phiệt. Khi mọi người đòi hỏi bình đẳng tuyệt đối trong mọi ngóc ngách, sự vô chính phủ bắt đầu bén rễ... Và bạo chúa sẽ xuất hiện như một người bảo vệ đám đông, để rồi biến thành một con sói ăn thịt chính đồng loại.”"
              onCopy={() =>
                handleCopyText(
                  "“Một căn bệnh thừa mứa tự do sẽ hủy hoại nền dân chủ, hệt như căn bệnh thừa mứa sự giàu có đã hủy hoại nền tài phiệt... Và bạo chúa sẽ xuất hiện như một người bảo vệ đám đông, để rồi biến thành một con sói ăn thịt chính đồng loại.” — Plato",
                  "quote-plato-tyrant"
                )
              }
              copied={copiedQuote === "quote-plato-tyrant"}
            />

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/tyrant-democracy-cover.png"
                  alt="Bạo chúa sinh ra từ nền dân chủ"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Lời cảnh báo muôn đời: Bạo chúa luôn khoác áo đấng cứu thế của đám đông phẫn nộ.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: 5 HÌNH THÁI THỂ CHẾ                               */}
        {/* ============================================================ */}
        <ArticleSection
          id="5-hinh-thai-the-che"
          badge="Phần 2: Chu kỳ Suy vong"
          icon={LayersIcon}
          title="Chu Kỳ 5 Hình Thái Nhà Nước Theo Plato"
          subtitle="Hành trình thoái hóa tất yếu từ Trí tuệ đến Bạo quyền"
          themeColor="blue"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-3 space-y-1 text-center">
                <div className="text-[11px] font-mono font-bold text-blue-400">1. Aristocracy</div>
                <div className="text-xs font-bold text-foreground">Chính thể Tinh hoa</div>
                <p className="text-[10px] text-muted-foreground">Cai trị bằng triết lý và đạo đức</p>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3 space-y-1 text-center">
                <div className="text-[11px] font-mono font-bold text-amber-500">2. Timocracy</div>
                <div className="text-xs font-bold text-foreground">Chính thể Danh dự</div>
                <p className="text-[10px] text-muted-foreground">Cai trị bằng tham vọng quân sự</p>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3 space-y-1 text-center">
                <div className="text-[11px] font-mono font-bold text-purple-400">3. Oligarchy</div>
                <div className="text-xs font-bold text-foreground">Chính thể Tài phiệt</div>
                <p className="text-[10px] text-muted-foreground">Kẻ giàu thâu tóm luật lệ</p>
              </div>

              <div className="rounded-xl border border-border/80 bg-card p-3 space-y-1 text-center">
                <div className="text-[11px] font-mono font-bold text-emerald-400">4. Democracy</div>
                <div className="text-xs font-bold text-foreground">Chính thể Dân chủ</div>
                <p className="text-[10px] text-muted-foreground">Say xỉn tự do và hỗn loạn</p>
              </div>

              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 space-y-1 text-center">
                <div className="text-[11px] font-mono font-bold text-rose-500">5. Tyranny</div>
                <div className="text-xs font-bold text-foreground">Chính thể Bạo chúa</div>
                <p className="text-[10px] text-muted-foreground">Kẻ mị dân độc tài xuất hiện</p>
              </div>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: ĐẾ CHẾ CHẾT TỪ TRONG                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="de-che-chet-tu-trong"
          badge="Phần 3: Khủng hoảng Đương đại"
          icon={FlameIcon}
          title="Mọi Đế Chế Đều Chết Từ Trong: Nước Mỹ Đang Uống Chén Thuốc Độc"
          subtitle="Nợ công 35.000 tỷ USD, phân cực chính trị cực đoan và cuộc chiến văn hóa tự hủy"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nước Mỹ đang uống đúng chén thuốc độc mà chính nó tự chế, rót ra, rồi bắt toàn dân uống chung. Đế chế La Mã không sụp đổ vì người rợ xâm lăng; nó sụp đổ vì bên trong đã mục ruỗng bởi sự thối nát đạo đức, suy thoái tiền tệ và nội chiến phe phái.
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold text-rose-400">1. Quả Bom Nợ 35.000 Tỷ $</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  In tiền vô tội vạ để tài trợ cho chiến tranh và phúc lợi mị dân. Tiền lãi nợ công nay đã vượt qua toàn bộ ngân sách quốc phòng hàng năm.
                </p>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold text-blue-400">2. Chính Trị Bản Sắc (Wokeism)</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Xé nhỏ xã hội thành hàng trăm nhóm thiểu số đấu tố lẫn nhau, biến sự tài năng và nỗ lực thành tội lỗi bị kỳ thị.
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-2">
                <div className="text-xs font-mono font-bold text-purple-400">3. Phân Cực Thù Địch</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Hai đảng xem nhau như kẻ thù không thể đội trời chung, sẵn sàng vô hiệu hóa Tòa án, Truyền thông và Hiến pháp để triệt hạ đối phương.
                </p>
              </ArticleCard>
            </div>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/tyrant-mob-rule.png"
                  alt="Sự hỗn loạn của đám đông phân cực"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Khi pháp quyền bị thay thế bằng sự phẫn nộ của đám đông và chính trị đấu tố.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: ẢO GIÁC VẼ BẢN ĐỒ                                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="ao-giac-ve-ban-do"
          badge="Phần 4: Địa chính trị"
          icon={GlobeIcon}
          title="Ảo Giác 'Vẽ Bản Đồ Thế Giới' & Sự Thức Tỉnh Của Trật Tự Đa Cực"
          subtitle="Khi gậy gộc trừng phạt kinh tế và đô la hóa mất dần quyền năng tuyệt đối"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nước Mỹ từng tự hào là kẻ vẽ bản đồ trật tự thế giới sau Thế chiến II. Nhưng khi các công cụ cấm vận bị lạm dụng quá đà, phần còn lại của thế giới (BRICS, Trung Đông, Toàn cầu phương Nam) đã bắt đầu tìm đường thoát khỏi sự phụ thuộc vào đồng USD.
            </ArticleParagraph>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Quy luật của sự quá đà (Hubris)">
              Sự ngạo mạn địa chính trị khiến Washington dàn trải nguồn lực khắp nơi trong khi nền tảng hạ tầng công nghiệp và xã hội nội địa đang rệu rã.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: BĂNG TAN KHÔNG TIẾNG ĐỘNG                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="bang-tan-khong-tieng-dong"
          badge="Phần 5: Quy luật Suy thoái"
          icon={TrendingDownIcon}
          title="Cái Chết Của Đế Chế: Như Băng Tan Chảy Không Một Tiếng Động"
          subtitle="Sự suy vong diễn ra từng ngày qua sự xói mòn lòng tin vào các định chế"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cái chết của một đế chế không xảy ra trong một ngày. Nó như băng tan, chảy không một tiếng động. Người dân vẫn đi làm, vẫn uống cà phê Starbucks, vẫn lướt TikTok... cho đến ngày nhận ra mọi trụ cột bảo vệ họ đã không còn hoạt động.
            </ArticleParagraph>

            <ArticlePillarCard pillarNumber="1" title="Sự Xói Mòn Của 3 Trụ Cột Niềm Tin" badgeColor="blue">
              <ul className="text-xs sm:text-sm text-muted-foreground space-y-2 list-disc list-inside">
                <li><strong>Niềm tin vào Pháp luật:</strong> Tòa án và Bộ Tư pháp bị chính trị hóa thành công cụ trừng phạt phe đối lập.</li>
                <li><strong>Niềm tin vào Truyền thông:</strong> Báo chí chính thống trở thành cơ quan tuyên truyền cho các tập đoàn tài phiệt.</li>
                <li><strong>Niềm tin vào Đồng tiền:</strong> Lạm phát bào mòn sức mua của người lao động trung lưu.</li>
              </ul>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: SỰ TRỖI DẬY CỦA DEMAGOGUE                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="su-troi-day-demagogue"
          badge="Phần 6: Kịch bản Bạo chúa"
          icon={ShieldAlertIcon}
          title="Sự Trỗi Dậy Của Kẻ Mị Dân (Demagogue)"
          subtitle="Khi đám đông tuyệt vọng trao toàn quyền cho kẻ hứa hẹn đập tan hệ thống cũ"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong môi trường hỗn loạn đó, nhân vật mà Plato dự báo sẽ xuất hiện: Một <strong>Kẻ mị dân (Demagogue)</strong> có tài hùng biện, dám chửi thẳng vào giới tinh hoa tham nhũng, tự xưng là tiếng nói duy nhất của những người bị bỏ rơi.
            </ArticleParagraph>

            <ArticleCard variant="red" className="space-y-3">
              <div className="text-sm font-bold text-rose-500">Quy trình biến hình từ Cứu Tinh sang Bạo Chúa:</div>
              <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground list-disc list-inside">
                <li>Bước 1: Tận dụng sự giận dữ của đám đông để giành quyền lực bằng lá phiếu dân chủ.</li>
                <li>Bước 2: Tuyên bố tình trạng khẩn cấp và vô hiệu hóa các cơ chế kìm chế quyền lực (Check & Balance).</li>
                <li>Bước 3: Tạo ra kẻ thù thường trực (trong nước và ngoài nước) để duy trì sự ủng hộ cuồng tín.</li>
              </ul>
            </ArticleCard>

            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/tyrant-demagogue-rise.png"
                  alt="Sự trỗi dậy của Kẻ mị dân"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Khi lá phiếu dân chủ tự đưa bạo quyền lên ngôi vị tối cao.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: DỰ BÁO 2026 & KẾT LUẬN                            */}
        {/* ============================================================ */}
        <ArticleSection
          id="du-bao-2026-ket-luan"
          badge="Phần 7: Dự phóng Tương lai"
          icon={LandmarkIcon}
          title="Dự Đoán 2026 & Bài Học Lịch Sử"
          subtitle="Không có đế chế nào tồn tại vĩnh viễn khi đánh mất những giá trị nền tảng"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Bầu cử giữa nhiệm kỳ 2026 và tương lai chính trị nước Mỹ sẽ tiếp tục chứng kiến sự rạn nứt sâu sắc hơn. Dù đảng nào nắm quyền, quỹ đạo tập quyền hóa và xung đột xã hội sẽ không thể đảo ngược nếu cội nguồn của vấn đề không được giải quyết.
            </ArticleParagraph>

            {/* Substack Poll */}
            <div className="rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-400 uppercase">
                <VoteIcon className="size-4" /> Thăm dò Ý kiến Độc giả
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, nguyên nhân cốt lõi dẫn đến sự suy yếu của nền dân chủ phương Tây hiện nay là gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Sự suy đồi đạo đức, lạm phát và nợ công khổng lồ không thể thanh toán",
                  "Chính trị phân cực cực đoan và sự thao túng của giới tài phiệt công nghệ",
                  "Quy luật lịch sử tất yếu của các đế chế sau thời kỳ cực thịnh",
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
                          ? "border-blue-500 bg-blue-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {pollVote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {pollVote !== null && (
                          <span className="font-mono text-xs font-bold text-blue-400 shrink-0 ml-2">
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
                href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors shadow-2xs"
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
