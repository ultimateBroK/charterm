"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  GlobeIcon,
  CompassIcon,
  FlameIcon,
  ScaleIcon,
  AlertTriangleIcon,
  LayersIcon,
  TrendingUpIcon,
  BuildingIcon,
  ShieldAlertIcon,
  SparklesIcon,
  BookOpenIcon,
  CopyIcon,
  CheckIcon,
  ExternalLinkIcon,
  VoteIcon,
  DollarSignIcon,
  DropletsIcon,
  AnchorIcon,
  SkullIcon,
  ShieldCheckIcon,
  ActivityIcon,
  FactoryIcon,
  CoinsIcon,
  Maximize2Icon,
  ChevronRightIcon,
  InfoIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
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
import { Part1TanTheGioi } from "./bi-kich-tan-the-gioi/part-1-tan-the-gioi";
import { Part2Venezuela } from "./bi-kich-tan-the-gioi/part-2-venezuela";
import { Part3HoaKy } from "./bi-kich-tan-the-gioi/part-3-hoa-ky";
import { Part4DauMoVenezuela } from "./bi-kich-tan-the-gioi/part-4-dau-mo-venezuela";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "tan-the-gioi-columbus", badge: "1.1", label: "Sai Số Columbus & Cuộc Săn Hương Liệu", icon: CompassIcon, cat: "Phần 1: Tân Thế Giới", level: 2 },
  { id: "vang-bac-va-no-le", badge: "1.2", label: "Vàng Bạc, Lương Thực & Khế Ước Nô Lệ", icon: CoinsIcon, cat: "Phần 1: Tân Thế Giới", level: 2 },
  { id: "venezuela-cacao-bolivar", badge: "2.1", label: "Trùm Cacao, Bolívar & Kỷ Nguyên Lãnh Chúa", icon: AnchorIcon, cat: "Phần 2: Venezuela", level: 2 },
  { id: "troi-day-hoa-ky-monroe", badge: "3.1", label: "Trỗi Dậy Hoa Kỳ & Học Thuyết Monroe", icon: FactoryIcon, cat: "Phần 3: Đế Quốc Hoa Kỳ", level: 2 },
  { id: "con-khat-dau-mo", badge: "3.2", label: "Cơn Khát Dầu Mỏ — Đèn Chiếu đến Động Cơ", icon: DropletsIcon, cat: "Phần 3: Đế Quốc Hoa Kỳ", level: 2 },
  { id: "dau-mo-venezuela-asphalt", badge: "4.1", label: "Asphalt Coup & Lời Nguyền Tài Nguyên", icon: FlameIcon, cat: "Phần 4: Dầu Mỏ Venezuela", level: 2 },
  { id: "hugo-chavez-cach-mang-bolivar", badge: "4.2", label: "Hugo Chávez & Cú Lừa Hiến Pháp", icon: ShieldAlertIcon, cat: "Phần 4: Dầu Mỏ Venezuela", level: 2 },
  { id: "expropiese-quoc-huu-hoa", badge: "4.3", label: "Cơn Điên 'Expropiese' & Tận Diệt Tư Nhân", icon: AlertTriangleIcon, cat: "Phần 4: Dầu Mỏ Venezuela", level: 2 },
  { id: "trieu-dai-maduro-sup-do", badge: "4.4", label: "Triều Đại Maduro, Vàng Máu & Cấm Vận", icon: SkullIcon, cat: "Phần 4: Dầu Mỏ Venezuela", level: 2 },
  { id: "loi-ket-bai-hoc-lich-su", badge: "5.1", label: "Chu Kỳ 500 Năm & Triết Luận Thị Trường", icon: SparklesIcon, cat: "Tổng Kết & Bài Học", level: 2 },
];

/* ------------------------------------------------------------------ */
/* Interactive Simulation & Comparator Data                           */
/* ------------------------------------------------------------------ */

const RESOURCE_CURSE_STAGES = [
  {
    stage: "Giai đoạn 1: Bùng nổ Dầu mỏ & Cơn mưa Tiền (2004 - 2008)",
    oilPrice: "$100 - $140 / thùng",
    policy: "Bao cấp vô tội vạ (Misiones), trợ giá xăng rẻ hơn nước lã, dùng USD dầu mỏ nhập khẩu 80% lương thực và hàng tiêu dùng thay vì phát triển sản xuất nội địa.",
    illusion: "Châu Mỹ Latinh ca tụng Chávez như Đấng Cứu Thế. Mức sống tăng giả tạo dựa hoàn toàn vào việc đốt tài nguyên cạn kiệt.",
    reality: "Hủy diệt triệt để ngành nông nghiệp và sản xuất tư nhân. Khi một lon sữa nhập khẩu rẻ hơn nuôi bò trong nước, toàn bộ nền kinh tế trở thành con nghiện USD.",
    badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  {
    stage: "Giai đoạn 2: Cơn điên Tịch thu 'Expropiese' (2008 - 2012)",
    oilPrice: "$80 - $110 / thùng",
    policy: "Quốc hữu hóa hơn 1.000 tập đoàn tư nhân: Dầu khí, Điện, Xi măng, Thép, Viễn thông, Kính, Ngân hàng, Nông trường quy mô lớn.",
    illusion: "Trao tài sản quốc gia về tay giai cấp công nông vô sản, xóa bỏ bóc lột tư bản.",
    reality: "Đuổi sạch kỹ sư, chuyên gia lành nghề để nhét tướng lĩnh quân đội dốt nát, thân hữu vào ghế quản lý. Sản lượng sụp đổ 70-90% trên mọi ngành.",
    badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  {
    stage: "Giai đoạn 3: Giá dầu Sập & Siêu Lạm phát Tận thế (2014 - 2020)",
    oilPrice: "$28 - $50 / thùng",
    policy: "Maduro in tiền vô tội vạ để bù thâm hụt ngân sách, kiểm soát giá trần khiến hàng hóa bốc hơi khỏi siêu thị, chợ đen hoành hành.",
    illusion: "Đổ lỗi cho 'Chiến tranh Kinh tế' và lệnh trừng phạt cấm vận của đế quốc Mỹ.",
    reality: "Siêu lạm phát 1.000.000%. Người dân sụt trung bình 11kg/năm (Chế độ ăn Maduro). 7.7 triệu người bỏ xứ lưu vong. Người nghèo phải bới rác kiếm ăn.",
    badgeColor: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  },
  {
    stage: "Giai đoạn 4: Narco-State & Khai thác Vàng Máu (2020 - 2026)",
    oilPrice: "$60 - $80 / thùng (Bị cấm vận)",
    policy: "Chuyển giao quyền kiểm soát mỏ vàng Arco Minero cho băng đảng tội phạm (Tren de Aragua, ELN), bảo kê buôn lậu ma túy xuyên quốc gia (Cartel de los Soles).",
    illusion: "Bảo vệ chủ quyền lãnh thổ trước sức ép cấm vận phương Tây.",
    reality: "Nhà nước biến chất hoàn toàn thành tập đoàn tội phạm có vũ trang. Cướp bóc vàng máu tàn phá rừng Amazon để nuôi sống giới chóp bu quân phiệt.",
    badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  },
];

const HISTORICAL_PARALLELS = [
  {
    metric: "Mặt hàng chiến lược",
    oldWorld: "Hương liệu (Hạt tiêu, Nhục đậu khấu) thế kỷ 15-17",
    newWorld: "Vàng đen (Dầu mỏ) thế kỷ 20-21",
    mechanism: "Biên lợi nhuận điên rồ (6.000% - 60.000%), thúc đẩy các đế quốc dùng bạo lực quân sự để độc quyền chuỗi cung ứng toàn cầu.",
  },
  {
    metric: "Sai lầm định mệnh",
    oldWorld: "Columbus tính sai 25% chu vi Trái Đất, xóa sổ Thái Bình Dương",
    newWorld: "Chávez tin giá dầu sẽ ở mức $100+ mãi mãi để tài trợ XHCN",
    mechanism: "Đem ước muốn chủ quan thay thế cho quy luật thực tế khách quan, dẫn tới thảm họa diệt vong cho hàng triệu dân thường.",
  },
  {
    metric: "Bản chất quyền lực",
    oldWorld: "Súng hỏa mai, đại bác Tây Ban Nha & Giáo hoàng ban phát đất liền",
    newWorld: "Hạm đội Mỹ, Học thuyết Monroe & Lệnh trừng phạt tài chính",
    mechanism: "Kẻ nắm giữ bạo lực và công nghệ kiểm soát luật chơi; luật pháp quốc tế chỉ là công cụ hợp thức hóa ý chí kẻ mạnh.",
  },
  {
    metric: "Ảo tưởng dân chúng",
    oldWorld: "Tin vào Đất hứa El Dorado chứa đầy vàng ròng vô tận",
    newWorld: "Tin vào Đấng Cứu Thế Chávez ban phát cuộc sống không cần làm lụng",
    mechanism: "Đám đông sẵn sàng tự tay trao quyền tự do và vận mệnh cho kẻ mị dân để rồi gánh chịu cái kết tàn bạo nhất.",
  },
];

export function BiKichTanTheGioiArticle() {
  const [activeStage, setActiveStage] = useState<number>(0);
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Poll 1 state: Căn nguyên thảm kịch Venezuela
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([1420, 890, 210, 3150]);

  // Poll 2 state: Lời nguyền tài nguyên
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Counts, setPoll2Counts] = useState<number[]>([2840, 310, 460]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  const handleVotePoll1 = (idx: number) => {
    if (poll1Vote !== null) return;
    setPoll1Vote(idx);
    setPoll1Counts((prev) => {
      const next = [...prev];
      next[idx] += 1;
      return next;
    });
  };

  const handleVotePoll2 = (idx: number) => {
    if (poll2Vote !== null) return;
    setPoll2Vote(idx);
    setPoll2Counts((prev) => {
      const next = [...prev];
      next[idx] += 1;
      return next;
    });
  };

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Địa chính trị & Lịch sử Kinh tế"
      readTime="45 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & INTRO META                                     */}
        {/* ============================================================ */}
        <motion.div
          id="tan-the-gioi-columbus"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 via-card to-amber-50/40 dark:border-amber-500/30 dark:from-amber-950/30 dark:via-card/70 dark:to-card/90 p-4 sm:p-6 shadow-xs dark:shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-amber-800 dark:text-amber-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse text-amber-600 dark:text-amber-400" />
              Khảo Cứu Địa Chính Trị Toàn Cầu & Thảm Kịch Venezuela
            </div>
            <Link
              href="https://viettalk.substack.com/p/bi-kich-tan-the-gioi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-950 dark:text-muted-foreground dark:hover:text-foreground transition-colors"
            >
              <span>Substack Gốc</span>
              <ExternalLinkIcon className="size-3" />
            </Link>
          </div>
          <p className="mt-3 text-sm sm:text-base italic text-foreground font-serif leading-relaxed">
            &quot;Lịch sử luôn lặp lại, lần đầu là bi kịch, lần thứ hai là trò hề — Từ sai số 25% của Columbus đến ảo ảnh dầu mỏ XHCN của Hugo Chávez.&quot;
          </p>
        </motion.div>

        {/* ------------------------------------------------------------------ */}
        {/* PART 1: TÂN THẾ GIỚI (P1.1 & P1.2)                                 */}
        {/* ------------------------------------------------------------------ */}
        <Part1TanTheGioi />

        {/* ------------------------------------------------------------------ */}
        {/* PART 2: VENEZUELA (CACAO, BOLÍVAR, CAUDILLISMO)                    */}
        {/* ------------------------------------------------------------------ */}
        <Part2Venezuela />

        {/* ------------------------------------------------------------------ */}
        {/* PART 3: ĐẾ QUỐC HOA KỲ (CÔNG NGHIỆP, MONROE, DẦU MỎ)               */}
        {/* ------------------------------------------------------------------ */}
        <Part3HoaKy />

        {/* ------------------------------------------------------------------ */}
        {/* PART 4: DẦU MỎ VENEZUELA, CHÁVEZ, EXPROPIESE & MADURO               */}
        {/* ------------------------------------------------------------------ */}
        <Part4DauMoVenezuela />

        {/* ------------------------------------------------------------------ */}
        {/* INTERACTIVE POLLS & AUTHOR QUOTE                                   */}
        {/* ------------------------------------------------------------------ */}
        <div className="my-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Poll 1 */}
          <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-2xs">
            <div className="mb-4 flex items-center gap-2">
              <VoteIcon className="h-5 w-5 text-amber-800 dark:text-amber-400" />
              <h4 className="font-bold text-foreground">Khảo sát 1: Đâu là nguyên nhân cốt lõi khiến Venezuela sụp đổ?</h4>
            </div>
            <div className="space-y-2">
              {[
                "Chủ nghĩa Dân túy & Quốc hữu hóa Expropiese",
                "Lời nguyền Tài nguyên & Căn bệnh Hà Lan",
                "Lệnh cấm vận và trừng phạt của Mỹ",
                "Cả 3 yếu tố trên cộng hưởng tàn phá",
              ].map((opt, idx) => {
                const total = poll1Counts.reduce((a, b) => a + b, 0);
                const pct = Math.round((poll1Counts[idx] / total) * 100);
                return (
                  <button
                    key={idx}
                    onClick={() => handleVotePoll1(idx)}
                    disabled={poll1Vote !== null}
                    className={cn(
                      "relative w-full overflow-hidden rounded-xl border p-3 text-left text-xs transition-all cursor-pointer",
                      poll1Vote === idx
                        ? "border-amber-600 bg-amber-100/80 text-amber-950 font-bold dark:border-amber-500 dark:bg-amber-500/15 dark:text-amber-300 shadow-2xs"
                        : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                    )}
                  >
                    {poll1Vote !== null && (
                      <div
                        className="absolute inset-0 -z-10 bg-amber-200/50 dark:bg-amber-500/10 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <div className="flex items-center justify-between">
                      <span>{opt}</span>
                      {poll1Vote !== null && <span className="font-bold font-mono text-amber-900 dark:text-amber-400">{pct}% ({poll1Counts[idx]})</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Poll 2 */}
          <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-2xs">
            <div className="mb-4 flex items-center gap-2">
              <VoteIcon className="h-5 w-5 text-emerald-800 dark:text-emerald-400" />
              <h4 className="font-bold text-foreground">Khảo sát 2: Một quốc gia giàu tài nguyên có thể tránh được Lời nguyền?</h4>
            </div>
            <div className="space-y-2">
              {[
                "Có — Nếu có Thể chế Pháp quyền & Quỹ Tương lai như Na Uy",
                "Không — Bản chất con người luôn bị tha hóa bởi dòng tiền dễ dãi",
                "Rất khó — Đòi hỏi tầng lớp tinh hoa liêm chính qua nhiều thế hệ",
              ].map((opt, idx) => {
                const total = poll2Counts.reduce((a, b) => a + b, 0);
                const pct = Math.round((poll2Counts[idx] / total) * 100);
                return (
                  <button
                    key={idx}
                    onClick={() => handleVotePoll2(idx)}
                    disabled={poll2Vote !== null}
                    className={cn(
                      "relative w-full overflow-hidden rounded-xl border p-3 text-left text-xs transition-all cursor-pointer",
                      poll2Vote === idx
                        ? "border-emerald-600 bg-emerald-100/80 text-emerald-950 font-bold dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-300 shadow-2xs"
                        : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                    )}
                  >
                    {poll2Vote !== null && (
                      <div
                        className="absolute inset-0 -z-10 bg-emerald-200/50 dark:bg-emerald-500/10 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <div className="flex items-center justify-between">
                      <span>{opt}</span>
                      {poll2Vote !== null && <span className="font-bold font-mono text-emerald-900 dark:text-emerald-400">{pct}% ({poll2Counts[idx]})</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Author Quote Box */}
        <div className="my-8 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-card/50 to-background p-6 shadow-xl">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl">🏛️</span>
              <div>
                <h4 className="font-bold text-foreground">Bocchi981 (r/VietTalk)</h4>
                <p className="text-xs text-muted-foreground">Tác giả bài luận • Tác phẩm nghiên cứu Địa chính trị & Lịch sử Kinh tế</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopyText("Lịch sử luôn lặp lại, lần đầu là bi kịch, lần thứ hai là trò hề.", "quote-final")}
              className="gap-1 text-xs"
            >
              {copiedQuote === "quote-final" ? (
                <>
                  <CheckIcon className="h-3.5 w-3.5 text-emerald-400" /> Đã sao chép
                </>
              ) : (
                <>
                  <CopyIcon className="h-3.5 w-3.5" /> Sao chép châm ngôn
                </>
              )}
            </Button>
          </div>
          <p className="mt-4 text-sm italic text-foreground/90">
            &quot;Muốn không trở thành nạn nhân của những trò hề lịch sử, cách duy nhất là phải hiểu rõ cách thế giới này thực sự vận hành — không phải qua lăng kính màu hồng của những lời hoa mỹ, mà bằng con mắt sắc lạnh của tư duy kinh tế và bài học lịch sử đẫm máu.&quot;
          </p>
        </div>
      </div>
    </BlogArticleShell>
  );
}
