"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  CodeIcon,
  ShieldAlertIcon,
  SearchIcon,
  FileCodeIcon,
  FlameIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  ExternalLinkIcon,
  BriefcaseIcon,
  Building2Icon,
  AlertTriangleIcon,
  LayersIcon,
  TerminalIcon,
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
  { id: "con-sot-than-dong", label: "1. Cơn Sốt 'Thiên Tài IT 13 Tuổi'", icon: SparklesIcon, cat: "Hiện tượng" },
  { id: "soi-profile-github", label: "2. Soi Profile GitHub & Chứng Chỉ MIT", icon: FileCodeIcon, cat: "Kỹ thuật" },
  { id: "ao-anh-cgo-13-tuoi", label: "3. Ảo Ảnh CGO & Luật Lao Động ESOP", icon: BriefcaseIcon, cat: "Pháp lý" },
  { id: "he-sinh-thai-gosu-opla", label: "4. Cấu Trúc Deal B2B: GOSU & BowNow", icon: Building2Icon, cat: "Kinh doanh" },
  { id: "kich-ban-delay-series-a", label: "5. Kịch Bản Delay Gọi Vốn Series A", icon: FlameIcon, cat: "Mục đích" },
  { id: "co-may-agency-pr", label: "6. Cỗ Máy Agency Đằng Sau 'Storytelling'", icon: SearchIcon, cat: "Truyền thông" },
  { id: "bai-hoc-tinh-tao", label: "7. Bài Học Tỉnh Táo Cho Cộng Đồng Tech", icon: ShieldAlertIcon, cat: "Tổng kết" },
];

export function HuyenThoaiThienTaiItArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);
  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([2150, 180, 420]);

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
      themeColor="blue"
      topicLabel="Công nghệ & Bóc trần PR"
      readTime="15 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="con-sot-than-dong"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-950/40 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-blue-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Điều tra Truyền thông & Bóc trần Chiêu trò PR Startup
            </div>
            <Link
              href="https://viettalk.substack.com/p/huyen-thoai-thien-tai-it-13-tuoi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-400 hover:text-blue-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Chớ vội tin câu chuyện cậu bé Intern ở cái độ tuổi vẫn còn vắt mũi chưa sạch mà đã 'thành thạo nhiều ngôn ngữ lập trình, Giám đốc học thuật CGO, Giảng viên quốc tế'. Đây không phải câu chuyện truyền cảm hứng, mà là sân khấu dàn dựng để bán hàng và gọi vốn.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-blue-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-blue-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: CƠN SỐT THẦN ĐỒNG                                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="con-sot-than-dong"
          badge="Phần 1: Hiện tượng Mạng"
          icon={SparklesIcon}
          title="Cơn Sốt 'Thiên Tài IT 13 Tuổi' & Bẫy Cảm Xúc Truyền Thông"
          subtitle="Cách thức một câu chuyện thổi phồng chiếm sóng mạng xã hội và báo chí công nghệ"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Những ngày qua, mạng xã hội và các trang tin kinh doanh rầm rộ chia sẻ câu chuyện về một <strong>cậu bé 13 tuổi</strong> được phong danh hiệu "Thần đồng IT", giữ chức <em>Giám đốc Tăng trưởng (CGO)</em> tại một startup CRM của Việt Nam, được học viện danh tiếng MIT cấp chứng nhận, và thậm chí còn đứng lớp giảng dạy cho người lớn.
            </ArticleParagraph>

            {/* Illustration 1 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/thien-tai-it-cover.png"
                  alt="Huyền thoại thần đồng IT 13 tuổi"
                  fill
                  className="object-contain bg-zinc-950/60"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Cơn sốt truyền thông về 'CGO 13 tuổi' thực chất là một chiến dịch PR được chuẩn bị công phu.
              </p>
            </div>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Nhận diện Bẫy Truyền thông">
              Đám đông công chúng vốn rất chuộng các mô típ "thần đồng tuổi trẻ tài cao" để tự hào hoặc so sánh với con nhà người ta. Nhưng trong thế giới kỹ thuật và kinh doanh phần mềm thực chiến, không có chỗ cho những điều kỳ diệu không có cơ sở xác minh.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: SOI PROFILE GITHUB                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="soi-profile-github"
          badge="Phần 2: Bằng chứng Kỹ thuật"
          icon={FileCodeIcon}
          title="Soi Profile GitHub & Chứng Chỉ Khóa Học 'MIT'"
          subtitle="Bóc tách năng lực lập trình thực tế phía sau những danh xưng mỹ miều"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Khi cộng đồng lập trình viên kỳ cựu bắt tay vào kiểm tra lịch sử đóng góp mã nguồn (GitHub) và các chứng chỉ được rêu rao, mọi sự thật lập tức phơi bày:
            </ArticleParagraph>

            {/* Illustration 2 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/11] max-h-[420px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/thien-tai-it-github-exposed.png"
                  alt="Bóc trần GitHub và chứng chỉ online"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Các commit rỗng, fork mã nguồn mẫu từ người khác và chứng chỉ khóa học online mở (MOOC) ai đóng tiền cũng có.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-blue-400">Danh xưng PR</div>
                <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
                  <li>“Nghiên cứu sinh / Học viện MIT cấp chứng nhận”</li>
                  <li>“Thành thạo Python, Java, C++, AI Machine Learning”</li>
                  <li>“Xây dựng hệ thống CRM phục vụ hàng ngàn doanh nghiệp”</li>
                </ul>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-400">Sự thật Kỹ thuật</div>
                <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
                  <li>Chỉ là khóa học online mở (edX / Coursera) xem video trắc nghiệm.</li>
                  <li>Mã nguồn GitHub toàn bài tập mẫu Hello World và fork repos có sẵn.</li>
                  <li>Không tham gia vào bất kỳ dòng code kiến trúc lõi nào của sản phẩm.</li>
                </ul>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: ẢO ẢNH CGO & LUẬT LAO ĐỘNG                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="ao-anh-cgo-13-tuoi"
          badge="Phần 3: Khía cạnh Pháp lý"
          icon={BriefcaseIcon}
          title="Ảo Ảnh CGO & Luật Lao Động, Cổ Phần ESOP"
          subtitle="Trẻ em 13 tuổi không thể ký hợp đồng lao động và không sở hữu bất kỳ cổ phần nào"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Theo Bộ luật Lao động Việt Nam, người dưới 15 tuổi chỉ được làm một số công việc nhẹ theo danh mục đặc thù (nghệ thuật, thể thao) với sự giám sát chặt chẽ của cha mẹ, tuyệt đối không được bổ nhiệm giữ chức vụ quản lý doanh nghiệp (C-level).
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Vở kịch danh xưng không có cổ phần">
              Một CGO thực thụ phải chịu trách nhiệm về tăng trưởng doanh thu hàng triệu USD, quản lý ngân sách marketing và sở hữu cổ phần ESOP (Employee Stock Ownership Plan). Ở đây, đứa trẻ không sở hữu 1% cổ phần nào, không có tiếng nói trong hội đồng quản trị — hoàn toàn chỉ là <strong>một diễn viên truyền thông</strong> được người lớn mượn danh.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: HỆ SINH THÁI GOSU & BOWNOW                        */}
        {/* ============================================================ */}
        <ArticleSection
          id="he-sinh-thai-gosu-opla"
          badge="Phần 4: Bản chất Kinh doanh"
          icon={Building2Icon}
          title="Cấu Trúc Deal B2B: Khi Nhà Phát Hành Game Đi Tìm Lối Thoát"
          subtitle="Cái bắt tay giữa GOSU, BowNow (Nhật Bản) và OplaCRM để bán combo SaaS"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tại sao startup này lại cần tạo sóng truyền thông lớn đến vậy? Hãy nhìn vào cấu trúc liên minh phía sau:
            </ArticleParagraph>

            {/* Illustration 3 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/thien-tai-it-course-business.png"
                  alt="Cấu trúc kinh doanh và hệ sinh thái B2B"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Chiêu bài bán combo phần mềm SaaS cho các doanh nghiệp SME Việt Nam dưới vỏ bọc 'chuyển đổi số'.
              </p>
            </div>

            <ArticleParagraph>
              Nhà phát hành game GOSU đang đối mặt với sự sụt giảm của thị trường game truyền thống, cần mở rộng sang mảng B2B SaaS. OplaCRM liên kết với công cụ BowNow của Nhật để bán gói giải pháp phần mềm thuê bao hàng tháng (Cloud Subscription) cho các doanh nghiệp vừa và nhỏ (SME). Câu chuyện thần đồng được dựng lên để <strong>hút sự chú ý của các chủ doanh nghiệp</strong>.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: KỊCH BẢN DELAY SERIES A                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="kich-ban-delay-series-a"
          badge="Phần 5: Động cơ Gọi vốn"
          icon={FlameIcon}
          title="Kịch Bản Delay Gọi Vốn Series A"
          subtitle="Khi chỉ số tăng trưởng chưa đủ để justify định giá hàng chục triệu USD"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticlePillarCard pillarNumber="1" title="Bơm Giá Trị Cảm Xúc Thay Vì Giá Trị Kỹ Thuật" badgeColor="blue">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                DÙNG PROFILE THẦN ĐỒNG ĐỂ THU HÚT SPOTLIGHT VÀ KÉO DÀI THỜI GIAN VÒNG SEED.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Để tiến từ vòng Seed (5-10 triệu USD) lên Series A (15-45 triệu USD), startup cần chứng minh số lượng khách hàng trả phí thực tế và tỷ lệ giữ chân khách hàng (Retention Rate). Khi các chỉ số này chưa đủ thuyết phục quỹ đầu tư ngoại, tạo sóng PR "startup Việt có thiên tài 13 tuổi làm CGO" là chiêu thức ngắn hạn để giữ độ nóng và tạo ấn tượng ảo về năng lực công nghệ.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: CỖ MÁY AGENCY PR                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="co-may-agency-pr"
          badge="Phần 6: Hậu trường Truyền thông"
          icon={SearchIcon}
          title="Cỗ Máy Agency Đằng Sau Kịch Bản 'Storytelling'"
          subtitle="Không phải báo chí tự tìm đến — Tất cả đều là bài booking trả phí theo chiến dịch"
          themeColor="blue"
        >
          <div className="space-y-4">
            {/* Illustration 4 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/thien-tai-it-pr-article.png"
                  alt="Bài PR đặt hàng trên các trang tin"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Các bài viết theo format 'Storytellers PR' có trả phí được rải link đồng loạt trên các trang tin kinh tế - công nghệ.
              </p>
            </div>

            <ArticleParagraph>
              Đội ngũ viết nội dung (Content Writers) và các agency truyền thông đã thiết kế bài bản: từ việc booking bài viết mẫu trên BrandsVietnam, gài headline giật gân, canh thời điểm ra mắt đối tác quốc tế, đến việc đẩy tin chéo qua các hội nhóm khởi nghiệp để tạo hiệu ứng đám đông.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: BÀI HỌC TỈNH TÁO                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="bai-hoc-tinh-tao"
          badge="Phần 7: Đúc kết"
          icon={ShieldAlertIcon}
          title="Bài Học Tỉnh Táo Cho Cộng Đồng Công Nghệ & Khởi Nghiệp"
          subtitle="Tôn trọng giá trị thực tế của kỹ thuật thay vì chạy theo những bong bóng truyền thông"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleQuote
              context="Bocchi981 — Thông điệp kết luận"
              quote="“Một sản phẩm công nghệ tốt được chứng minh bằng chất lượng mã nguồn, độ ổn định của hệ thống và giá trị đem lại cho khách hàng — không phải bằng việc dựng lên một thần tượng trẻ con để che đậy cấu trúc gọi vốn yếu kém.”"
              onCopy={() =>
                handleCopyText(
                  "“Một sản phẩm công nghệ tốt được chứng minh bằng chất lượng mã nguồn, độ ổn định của hệ thống và giá trị đem lại cho khách hàng — không phải bằng việc dựng lên một thần tượng trẻ con để che đậy cấu trúc gọi vốn yếu kém.” — Bocchi981 (VietTalk)",
                  "quote-it-real"
                )
              }
              copied={copiedQuote === "quote-it-real"}
            />

            {/* Poll */}
            <div className="rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Cộng đồng Tech
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Bạn nhìn nhận thế nào về các chiến dịch PR mượn danh 'thần đồng tuổi trẻ' của các startup?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Chiêu trò thổi phồng bịp bợm, làm méo mó nhận thức của phụ huynh và cộng đồng công nghệ",
                  "Chiến thuật marketing thông thường, dù hơi quá đà nhưng giúp startup thu hút chú ý",
                  "Cần có sự kiểm chứng khắt khe hơn từ các cơ quan báo chí và chuyên gia kỹ thuật",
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

            {/* Author Attribution and Source link */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/huyen-thoai-thien-tai-it-13-tuoi"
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
