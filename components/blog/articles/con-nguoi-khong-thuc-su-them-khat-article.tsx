"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import {
  BrainIcon,
  BookOpenIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  LockIcon,
  KeyIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  ExternalLinkIcon,
  FlameIcon,
  CompassIcon,
  ScaleIcon,
  EyeIcon,
  UsersIcon,
  CrownIcon,
  AlertTriangleIcon,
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
  { id: "ao-anh-tu-do", label: "1. Ảo ảnh về Tự do & Nỗi sợ Tự quyết", icon: KeyIcon, cat: "Khởi nguồn" },
  { id: "grand-inquisitor", label: "2. Nghịch lý 'Đại Pháp Quan' (Dostoevsky)", icon: BookOpenIcon, cat: "Văn học" },
  { id: "banh-mi-vs-tu-do", label: "3. Bánh mì trên đất vs Bánh mì trên trời", icon: FlameIcon, cat: "Nghịch lý" },
  { id: "leviathan-hobbes", label: "4. Leviathan & Khế ước trao nộp Tự do", icon: CrownIcon, cat: "Triết học" },
  { id: "tron-chay-tu-do", label: "5. 'Trốn chạy Tự do' (Erich Fromm)", icon: ShieldAlertIcon, cat: "Tâm lý" },
  { id: "tam-ly-sung-bai", label: "6. Cơn khát 'Thầy' & Tâm lý Bầy đàn", icon: UsersIcon, cat: "Thực tế" },
  { id: "panopticon-hien-dai", label: "7. Nhà tù Panopticon & Tự giam cầm", icon: EyeIcon, cat: "Giám sát" },
  { id: "cai-gia-tu-tri", label: "8. Cái giá đắt đỏ của sự Tự trị", icon: ScaleIcon, cat: "Trách nhiệm" },
  { id: "khao-sat-tu-do", label: "9. Khảo sát & Lời khuyên Thức tỉnh", icon: SparklesIcon, cat: "Tổng kết" },
];

export function ConNguoiKhongThemKhatArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1420, 310, 890]);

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
      themeColor="purple"
      topicLabel="Triết học & Tâm lý Xã hội"
      readTime="18 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="ao-anh-tu-do"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-950/40 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-purple-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Triết học Hiện sinh & Tâm lý học Quyền lực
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
        {/* SECTION 1: ẢO ẢNH VỀ TỰ DO                                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="ao-anh-tu-do"
          badge="Phần 1: Khởi đầu"
          icon={KeyIcon}
          title="Ảo ảnh về Tự do & Nỗi sợ Tự quyết"
          subtitle="Tại sao loài người miệng luôn hô hào độc lập nhưng tiềm thức lại tìm kiếm dây xích?"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Chúng ta sống trong một thời đại mà từ <strong>“Tự do”</strong> được tôn sùng như một biểu tượng thiêng liêng nhất. Người ta sáng tác thơ ca, hát những khúc tráng ca, và sẵn sàng đổ máu trên chiến trường dưới danh nghĩa tự do. Nhưng nếu bóc tách toàn bộ lớp vỏ lãng mạn hóa đó ra, bạn sẽ nhìn thấy một sự thật tàn nhẫn: <strong>Đa số con người vô cùng sợ hãi tự do.</strong>
            </ArticleParagraph>

            <ArticleParagraph>
              Tự do thực sự không phải là việc bạn thích đi đâu thì đi, thích ăn gì thì ăn. Tự do đích thực là <strong>SỰ CÔ ĐƠN TUYỆT ĐỐI TRONG VIỆC RA QUYẾT ĐỊNH</strong> và phải <strong>CHỊU TRÁCH NHIỆM 100% VỀ MỌI HẬU QUẢ</strong> của cuộc đời mình. Khi bạn thất bại, bạn không có ai để đổ lỗi: không chính phủ, không cha mẹ, không sếp, không số phận.
            </ArticleParagraph>

            {/* Illustration 1 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/them-khat-tu-do-cover.png"
                  alt="Ảo ảnh tự do và xiềng xích vô hình"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Nghịch lý hiện sinh: Con người tìm kiếm sự giải phóng nhưng lại hoảng sợ trước khoảng trống vô định của trách nhiệm tự thân.
              </p>
            </div>

            <ArticleCallout variant="warning" icon={ShieldAlertIcon} title="Gánh nặng của sự Tự do">
              Chính vì không chịu nổi sức ép nghẹt thở của việc tự định nghĩa cuộc đời, con người luôn có xu hướng bản năng: <strong>Tìm kiếm một kẻ cai trị, một hệ tư tưởng, một giáo điều hoặc một lãnh tụ</strong> để trao gửi số phận của mình. Được chỉ bảo phải làm gì mang lại cảm giác an tâm hơn nhiều so với việc phải tự mò mẫm trong bóng tối.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: ĐẠI PHÁP QUAN (DOSTOEVSKY)                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="grand-inquisitor"
          badge="Phần 2: Kiệt tác Văn học"
          icon={BookOpenIcon}
          title="Nghịch lý 'Đại Pháp Quan' (Dostoevsky)"
          subtitle="Chương truyện chấn động trong 'Anh em nhà Karamazov' về bản chất thật của nhân loại"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong kiệt tác <em>Anh em nhà Karamazov</em> của đại văn hào Fyodor Dostoevsky, chương truyện <strong>“Đại Pháp Quan” (The Grand Inquisitor)</strong> đã khắc họa sâu sắc nhất sự mâu thuẫn giữa Tự do và Hạnh phúc của con người.
            </ArticleParagraph>

            <ArticleParagraph>
              Bối cảnh diễn ra tại Seville (Tây Ban Nha) vào thế kỷ 16, thời kỳ Tòa án Dị giáo đang thiêu sống hàng trăm người dị giáo mỗi ngày. Chúa Jesus tái lâm, xuất hiện âm thầm giữa đám đông và làm những phép lạ. Nhưng ngay lập tức, vị Đại Pháp quan già gần 90 tuổi đã ra lệnh tống giam Chúa vào ngục tối.
            </ArticleParagraph>

            {/* Illustration 2 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/11] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/them-khat-grand-inquisitor.png"
                  alt="The Grand Inquisitor đối thoại với Chúa trong ngục tối"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Cuộc đối thoại nửa đêm giữa Đại Pháp Quan và Chúa Jesus: Sự thật trần trụi về khao khát quy phục của bầy cừu.
              </p>
            </div>

            <ArticleQuote
              context="Lời Đại Pháp Quan nói với Chúa"
              quote="“Ngài đã đánh giá con người quá cao! Con người sinh ra là những kẻ nổi loạn yếu đuối. Không có gì tra tấn con người khủng khiếp hơn là sự tự do lương tâm. Hãy cho họ bánh mì, họ sẽ sụp lạy dưới chân Ngài và từ bỏ tự do của mình.”"
              onCopy={() =>
                handleCopyText(
                  "“Ngài đã đánh giá con người quá cao! Con người sinh ra là những kẻ nổi loạn yếu đuối. Không có gì tra tấn con người khủng khiếp hơn là sự tự do lương tâm. Hãy cho họ bánh mì, họ sẽ sụp lạy dưới chân Ngài và từ bỏ tự do của mình.” — Dostoevsky (Anh em nhà Karamazov)",
                  "quote-inquisitor"
                )
              }
              copied={copiedQuote === "quote-inquisitor"}
            />

            <ArticleParagraph>
              Đại Pháp quan bảo rằng giáo hội đã phải “sửa chữa” lại công trình của Chúa. Chúa ban cho con người tự do lựa chọn giữa Thiện và Ác, nhưng chính món quà đó đã biến đời sống con người thành địa ngục vì họ quá yếu đuối để tự gánh vác. Giáo hội mang lại cho họ sự bình an bằng cách <strong>cướp đi sự tự do và đổi lại bằng bánh mì, phép lạ và quyền lực</strong>.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: BÁNH MÌ VS TỰ DO                                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="banh-mi-vs-tu-do"
          badge="Phần 3: Đánh đổi Hiện sinh"
          icon={FlameIcon}
          title="Bánh mì trên đất vs Bánh mì trên trời"
          subtitle="3 Cám dỗ trong hoang mạc và sự lựa chọn thực dụng của số đông"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Dostoevsky mổ xẻ 3 cơn cám dỗ mà quỷ dữ đưa ra trong hoang mạc: <strong>Phép lạ, Bí ẩn và Quyền lực</strong>. Chúa đã từ chối biến đá thành bánh mì vì muốn con người theo Ngài bằng niềm tin tự do chứ không phải vì miếng ăn. Nhưng Đại Pháp quan khẳng định: Đó là sai lầm chết người đối với bản tính nhân loại.
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="purple" className="space-y-2.5">
                <div className="text-xs font-mono font-bold uppercase text-purple-400 flex items-center gap-1.5">
                  <KeyIcon className="size-4" /> Bánh mì Trên trời (Tự do tinh thần)
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Đòi hỏi tự nhận thức, tự chịu trách nhiệm trước lương tâm, chấp nhận đau khổ và rủi ro. Chỉ có một số rất ít cá nhân xuất chúng (vài ngàn người) có thể theo đuổi.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2.5">
                <div className="text-xs font-mono font-bold uppercase text-rose-500 flex items-center gap-1.5">
                  <CrownIcon className="size-4" /> Bánh mì Trên đất (An toàn vật chất)
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Miếng ăn mỗi ngày, sự ổn định, có người chỉ lối và không phải dằn vặt suy nghĩ. Hàng triệu triệu người sẵn sàng quỳ lạy trước bất kỳ kẻ nào bảo đảm được điều này.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: LEVIATHAN (THOMAS HOBBES)                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="leviathan-hobbes"
          badge="Phần 4: Triết học Chính trị"
          icon={CrownIcon}
          title="Leviathan & Khế ước trao nộp Tự do"
          subtitle="Thomas Hobbes và lý giải vì sao con người cần một 'Quái vật Nhà nước' bảo bọc"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Năm 1651, nhà triết học người Anh Thomas Hobbes xuất bản tác phẩm kinh điển <em>Leviathan</em>. Ông lập luận rằng trong <strong>“Trạng thái tự nhiên” (State of Nature)</strong> khi không có chính quyền, con người hoàn toàn tự do tuyệt đối. Nhưng tự do tuyệt đối ấy đồng nghĩa với cuộc sống <em>“cô độc, nghèo nàn, kinh tởm, tàn bạo và ngắn ngủi”</em> — một cuộc chiến tranh của tất cả chống lại tất cả (Bellum omnium contra omnes).
            </ArticleParagraph>

            {/* Illustration 3 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/them-khat-leviathan.png"
                  alt="Bìa sách Leviathan của Thomas Hobbes (1651)"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bức họa kinh điển Leviathan: Thân thể của vị vua khổng lồ được tạo nên từ hàng triệu công dân tự nguyện trao quyền lực.
              </p>
            </div>

            <ArticlePillarCard pillarNumber="1" title="Khế ước Xã hội của Hobbes" badgeColor="purple">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                TỰ NGUYỆN TỪ BỎ TỰ DO ĐỂ ĐỔI LẤY SỰ AN TOÀN TÍNH MẠNG.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Con người nhận ra rằng sự tự do vô hạn của kẻ khác đe dọa trực tiếp đến sinh mạng của mình. Do đó, họ đồng ý ký kết một bản khế ước: Gom toàn bộ quyền lực và trao vào tay một thực thể tối thượng gọi là <strong>Leviathan</strong>. Họ chấp nhận bị cai trị, bị kiểm soát, miễn là Leviathan duy trì trật tự và bảo vệ họ khỏi sự hung tàn của chính đồng loại.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: TRỐN CHẠY TỰ DO (ERICH FROMM)                    */}
        {/* ============================================================ */}
        <ArticleSection
          id="tron-chay-tu-do"
          badge="Phần 5: Tâm lý học Xã hội"
          icon={ShieldAlertIcon}
          title="'Trốn chạy Tự do' (Escape from Freedom - Erich Fromm)"
          subtitle="Giải mã vì sao xã hội hiện đại lại sản sinh ra chủ nghĩa phát xít và cuồng tín"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Năm 1941, nhà tâm lý học phân tâm Erich Fromm công bố công trình <em>Escape from Freedom</em> (Trốn chạy tự do) để lý giải hiện tượng: Tại sao một dân tộc có học thức cao như nước Đức lại tự nguyện tôn sùng và trao quyền lực tuyệt đối cho chế độ Đức Quốc Xã của Hitler?
            </ArticleParagraph>

            {/* Illustration 4 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/11] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/them-khat-escape-freedom.png"
                  alt="Erich Fromm - Escape from Freedom"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Erich Fromm: Sự cô đơn của cá nhân sau khi tách rời khỏi các liên kết nguyên thủy thúc đẩy họ hòa tan vào đám đông tập thể.
              </p>
            </div>

            <ArticleCallout variant="danger" icon={AlertTriangleIcon} title="3 Cơ chế Trốn chạy Tự do">
              <ul className="text-xs sm:text-sm space-y-2 list-disc list-inside">
                <li><strong>Chủ nghĩa Uy quyền (Authoritarianism):</strong> Xu hướng hòa tan cái tôi vào một thực thể quyền lực hùng mạnh bên ngoài (sùng bái lãnh tụ, phục tùng tuyệt đối giáo phái).</li>
                <li><strong>Tính Hủy diệt (Destructiveness):</strong> Khi cảm thấy bất lực trước thế giới tự do, cá nhân tìm cách phá hủy thế giới xung quanh để xua tan cảm giác yếu thế.</li>
                <li><strong>Hòa nhập Tự động (Automaton Conformity):</strong> Từ bỏ cá tính riêng để hành xử y hệt hàng triệu người khác, suy nghĩ bằng suy nghĩ của đám đông để không cảm thấy lẻ loi.</li>
              </ul>
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: CƠN KHÁT 'THẦY' & TÂM LÝ BẦY ĐÀN                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="tam-ly-sung-bai"
          badge="Phần 6: Thực tế Đời thường"
          icon={UsersIcon}
          title="Cơn khát 'Thầy' & Tâm lý Bầy đàn Thời Hiện đại"
          subtitle="Từ các hội nhóm đầu tư, tôn giáo, cho đến các khóa học làm giàu và 'chuyên gia định hướng'"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Hãy nhìn vào đời sống hàng ngày: Tại sao người ta đổ xô vào các nhóm phím lệnh tài chính, các hội nhóm “chuyên gia”, các lớp học truyền động lực?
            </ArticleParagraph>

            <ArticleParagraph>
              Bởi vì khi tự mình đầu tư hay kinh doanh, nếu thua lỗ, bạn phải chấp nhận rằng <strong>mình ngu dốt hoặc tính toán sai lầm</strong>. Đó là một đòn giáng đau đớn vào lòng tự ái. Nhưng nếu bạn làm theo lời “Thầy”, khi sấp mặt bạn có thể tự an ủi: <em>“Do thị trường bẫy, do Thầy phán sai, do số xui”</em>. Bạn trả tiền cho các khóa học và hội nhóm không hẳn để lấy kiến thức, mà là <strong>mua dịch vụ nhận trách nhiệm hộ</strong>.
            </ArticleParagraph>

            <ArticleCard variant="purple" className="space-y-2.5">
              <div className="text-sm font-bold text-purple-400">Nhu cầu được dắt mũi là có thật và khổng lồ:</div>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Đám đông không tìm kiếm chân lý; họ tìm kiếm sự an ủi và sự dẫn dắt. Một kẻ độc tài nói năng tự tin, quyết đoán, vẽ ra một viễn cảnh rõ ràng sẽ luôn thu hút hàng triệu tín đồ hơn một học giả trung thực nói rằng: "Tương lai rất bất định và bạn phải tự chịu trách nhiệm về quyết định của mình."
              </ArticleParagraph>
            </ArticleCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: NHÀ TÙ PANOPTICON                                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="panopticon-hien-dai"
          badge="Phần 7: Giám sát Vô hình"
          icon={EyeIcon}
          title="Nhà tù Panopticon & Sự Tự Giam Cầm Kỹ Thuật Số"
          subtitle="Khi con người tự nguyện giao nộp dữ liệu, vị trí và suy nghĩ cho các nền tảng công nghệ"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Jeremy Bentham từng thiết kế mô hình nhà tù <strong>Panopticon</strong> — nơi một tháp canh trung tâm có thể quan sát tất cả tù nhân mà tù nhân không biết lúc nào mình đang bị nhìn. Michel Foucault sau đó phát triển thành khái niệm về sự giám sát xã hội.
            </ArticleParagraph>

            {/* Illustration 5 */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/10] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/them-khat-panopticon.png"
                  alt="Mô hình nhà tù Panopticon"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Panopticon thời đại số: Chúng ta tự nguyện mang theo chiếc vòng định vị (smartphone) và báo cáo hành vi mỗi giây.
              </p>
            </div>

            <ArticleParagraph>
              Ngày nay, chúng ta không cần lính canh cưỡng chế. Chúng ta tự nguyện nộp dữ liệu cá nhân, nhận diện khuôn mặt, vị trí GPS và lịch sử giao dịch cho các tập đoàn công nghệ và nhà nước để đổi lấy sự tiện lợi: thuật toán gợi ý món ăn, video giải trí vuốt không giới hạn, và sự bảo đảm an ninh số. Chúng ta tự xây nên chiếc lồng êm ái cho chính mình.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: CÁI GIÁ ĐẮT ĐỎ CỦA SỰ TỰ TRỊ                      */}
        {/* ============================================================ */}
        <ArticleSection
          id="cai-gia-tu-tri"
          badge="Phần 8: Tự do Đích thực"
          icon={ScaleIcon}
          title="Cái Giá Đắt Đỏ của Sự Tự Trị (Autonomy)"
          subtitle="Nếu bạn thực sự muốn tự do, hãy chuẩn bị tinh thần cho những điều này"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Muốn trở thành một cá nhân tự do độc lập không phải là hô vài khẩu hiệu trên mạng xã hội. Đó là một quá trình kỷ luật khắc nghiệt và đơn độc:
            </ArticleParagraph>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-purple-950/20 space-y-1.5">
                <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <ShieldCheckIcon className="size-4" /> 1. Độc lập Tài chính & Năng lực
                </div>
                <p className="text-xs text-muted-foreground">
                  Kẻ ăn nhờ ở đậu, phụ thuộc vào trợ cấp hay đồng lương bố thí không bao giờ có tự do tư tưởng. Tự do bắt đầu từ khả năng tự nuôi sống bản thân mà không cần luồn cúi.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-purple-950/20 space-y-1.5">
                <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <BrainIcon className="size-4" /> 2. Chấm dứt Đổ lỗi
                </div>
                <p className="text-xs text-muted-foreground">
                  Bất kể nghịch cảnh xảy ra, hãy chịu trách nhiệm 100% về phản ứng và quyết định tiếp theo của mình. Người tự do không đóng vai nạn nhân.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-purple-950/20 space-y-1.5">
                <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <LockIcon className="size-4" /> 3. Chấp nhận Sự Cô Đơn
                </div>
                <p className="text-xs text-muted-foreground">
                  Khi bạn từ chối hòa tan vào tư duy bầy đàn, bạn sẽ bị đám đông cô lập hoặc xem là kẻ lập dị. Đó là thuế môn bài của tự do.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-purple-950/20 space-y-1.5">
                <div className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <CompassIcon className="size-4" /> 4. Xây dựng Bộ Nguyên tắc Nội tại
                </div>
                <p className="text-xs text-muted-foreground">
                  Tự đặt ra luật cho chính mình và tuân thủ nghiêm ngặt hơn bất kỳ luật pháp bên ngoài nào. Tự do không phải vô kỷ luật, mà là đỉnh cao của sự tự kỷ luật.
                </p>
              </div>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: KHẢO SÁT & TỔNG KẾT                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="khao-sat-tu-do"
          badge="Phần 9: Đúc kết"
          icon={SparklesIcon}
          title="Khảo sát Hiện sinh & Lời kết Thức tỉnh"
          subtitle="Đối diện với sự lựa chọn giữa Bánh mì an phận hay Tự do gập ghềnh"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleQuote
              context="Dostoevsky — Đúc kết tư tưởng"
              quote="“Đối với con người, không có nỗi bận tâm nào dai dẳng và đau đớn hơn là khi được tự do, phải nhanh chóng tìm kiếm một ai đó để sụp lạy dưới chân họ.”"
              onCopy={() =>
                handleCopyText(
                  "“Đối với con người, không có nỗi bận tâm nào dai dẳng và đau đớn hơn là khi được tự do, phải nhanh chóng tìm kiếm một ai đó để sụp lạy dưới chân họ.” — Fyodor Dostoevsky",
                  "quote-final-dosto"
                )
              }
              copied={copiedQuote === "quote-final-dosto"}
            />

            {/* Poll */}
            <div className="rounded-2xl border border-purple-500/30 bg-purple-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-purple-400 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Hiện sinh
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Nếu phải thành thật tuyệt đối với bản thân, bạn ưu tiên điều nào hơn?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Sự An toàn & Ổn định (Có người lo liệu, ít rủi ro dù mất bớt quyền tự quyết)",
                  "Tự do Tuyệt đối (Tự chịu trách nhiệm 100% dù cô đơn và bấp bênh)",
                  "Một sự cân bằng thực dụng tùy theo giai đoạn cuộc đời",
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

            {/* Author Attribution and Source link */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground">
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
