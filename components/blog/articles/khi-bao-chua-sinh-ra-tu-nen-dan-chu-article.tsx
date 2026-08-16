"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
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
  HistoryIcon,
  CompassIcon,
  RadioIcon,
  SearchIcon,
  ChevronRightIcon,
  UsersIcon,
  FileTextIcon,
  DollarSignIcon,
  TvIcon,
} from "lucide-react";
import {
  BlogArticleShell,
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "plato-book-viii", label: "1. Lời Cảnh Báo 2400 Năm", icon: SparklesIcon, cat: "Khởi nguồn" },
  { id: "elite-vs-underdog", label: "2. Jargon Của Elite & Đáy Xã Hội", icon: ScaleIcon, cat: "Bất công" },
  { id: "chu-ky-5-the-che", label: "3. Chu Kỳ 5 Hình Thái Nhà Nước", icon: LayersIcon, cat: "Triết học" },
  { id: "de-che-chet-tu-trong", label: "4. Nước Mỹ Uống Chén Thuốc Độc", icon: FlameIcon, cat: "Suy vong" },
  { id: "lich-su-vet-nut", label: "5. Dòng Lịch Sử Vết Nứt (1961-2024)", icon: HistoryIcon, cat: "Biến cố" },
  { id: "6-dau-hieu-de-che-sup", label: "6. 6 Dấu Hiệu Đế Chế Tan Chảy", icon: TrendingDownIcon, cat: "Đối chiếu" },
  { id: "du-bao-2026-ket-luan", label: "7. Tiên Đoán Bầu Cử 2026 & Kết Luận", icon: LandmarkIcon, cat: "Dự phóng" },
];

/* ------------------------------------------------------------------ */
/* Interactive Jargon vs Underdog Reality Comparison Matrix           */
/* ------------------------------------------------------------------ */

const JARGON_VS_REALITY = [
  {
    topic: "Giá nhà & Chỗ ở",
    eliteJargon: "Bong bóng bất động sản do mất cân đối cung – cầu và chính sách nới lỏng tín dụng vĩ mô.",
    underdogVoice: "Tao không mua nổi nhà, cả gia đình phải chui rúc sống trong xe tải van trên bãi đỗ xe.",
    indicator: "Case-Shiller Home Price Index & Affordability Gap",
  },
  {
    topic: "Thất nghiệp & Việc làm",
    eliteJargon: "Tỷ lệ tham gia lực lượng lao động (Labor Participation Rate) và chỉ số thất nghiệp U6 đang ổn định.",
    underdogVoice: "Sao tao có bằng College tốn cả trăm ngàn đô nợ mà phải chạy Uber, giao đồ ăn DoorDash hoài vậy?",
    indicator: "Underemployment & Real Wage Stagnation",
  },
  {
    topic: "Hạnh phúc & Đời sống",
    eliteJargon: "Chỉ số hạnh phúc chủ quan (Subjective Well-being) đạt mức tích cực 7.1/10 điểm khảo sát.",
    underdogVoice: "Tao sống như chó rách, con cái nghiện thuốc giảm đau Fentanyl mà tụi mày chấm tao 7.1/10 điểm hạnh phúc?",
    indicator: "Opioid Crisis & Despair Mortality Rate",
  },
  {
    topic: "Đói nghèo & Bất bình đẳng",
    eliteJargon: "Hệ số Gini và báo cáo phân bổ thu nhập World Bank cho thấy sự dịch chuyển theo mô hình trickle-down.",
    underdogVoice: "Nhà máy thép đóng cửa, đồng nghiệp bị sa thải, còn CEO nhận thưởng hàng chục triệu đô rồi sang tên.",
    indicator: "Rust Belt Deindustrialization & Wealth Gap",
  },
];

/* ------------------------------------------------------------------ */
/* Plato 5 Regimes Cycle Data                                         */
/* ------------------------------------------------------------------ */

const PLATO_REGIMES = [
  {
    id: "aristocracy",
    num: "I",
    name: "Aristocracy",
    vnName: "Chính thể Tinh hoa",
    motto: "Cai trị bằng Trí tuệ & Triết lý",
    ruler: "Nhà thông thái / Triết gia",
    flaw: "Suy thoái khi thế hệ kế cận đánh mất đạo đức và ham muốn danh vọng.",
    theme: "border-blue-200 bg-blue-50/80 text-blue-950 dark:border-blue-500/30 dark:bg-blue-950/20 dark:text-blue-400",
  },
  {
    id: "timocracy",
    num: "II",
    name: "Timocracy",
    vnName: "Chính thể Danh dự",
    motto: "Cai trị bằng Quân phiệt & Ý chí",
    ruler: "Giới Tướng lĩnh & Chiến binh",
    flaw: "Lòng danh dự dần biến thành thèm khát của cải vật chất và mở rộng chiếm đóng.",
    theme: "border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-400",
  },
  {
    id: "oligarchy",
    num: "III",
    name: "Oligarchy",
    vnName: "Chính thể Tài phiệt",
    motto: "Cai trị bằng Tiền tài & Thao túng",
    ruler: "Giới Siêu giàu & Chủ ngân hàng",
    flaw: "Khoét sâu hố ngăn cách giàu nghèo đến cùng cực, bần cùng hóa đám đông lao động.",
    theme: "border-purple-200 bg-purple-50/80 text-purple-950 dark:border-purple-500/30 dark:bg-purple-950/20 dark:text-purple-400",
  },
  {
    id: "democracy",
    num: "IV",
    name: "Democracy",
    vnName: "Chính thể Dân chủ",
    motto: "Cai trị bằng Tự do Tuyệt đối & Hỗn loạn",
    ruler: "Đám đông & Các nhà Hùng biện",
    flaw: "Say xỉn tự do, xóa nhòa kỷ cương, sinh ra vô chính phủ và căm phẫn âm ỉ.",
    theme: "border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-950/20 dark:text-emerald-400",
  },
  {
    id: "tyranny",
    num: "V",
    name: "Tyranny",
    vnName: "Chính thể Bạo chúa",
    motto: "Cai trị bằng Bạo lực & Độc tài Cá nhân",
    ruler: "Kẻ Mị dân (Demagogue)",
    flaw: "Sinh ra trực tiếp từ lòng nền dân chủ suy đồi: nô lệ cho một con sói ăn thịt chính đồng loại.",
    theme: "border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-400",
  },
];

/* ------------------------------------------------------------------ */
/* Historical Timeline of Trust Erosion (1961 - 2026)                 */
/* ------------------------------------------------------------------ */

const US_CRISIS_TIMELINE = [
  {
    year: "1961 - 1973",
    event: "Chiến Tranh Việt Nam",
    title: "Vết Nứt Đầu Tiên & Cú Lừa 'Domino Theory'",
    desc: "Lần đầu tiên dân Mỹ thấy Chính phủ dối trá một cách hệ thống. 'Giúp dân chống cộng' thực chất là giết thường dân, rải chất độc da cam và dựng lên các chính quyền bù nhìn. Hàng ngàn thanh niên bỏ mạng trong trò chơi quyền lực toàn cầu.",
    impact: "Lòng tin mù quáng vào Nhà Trắng bắt đầu đổ vỡ.",
  },
  {
    year: "1974",
    event: "Bê Bối Watergate",
    title: "Tổng Thống Đánh Mất Sự Kính Trọng",
    desc: "Nixon nghe lén, dối trá, lấp liếm. Khi bị phanh phui, dân Mỹ ngồi trước TV và thấy tận mắt: Quyền lực tối cao không hề sạch sẽ và sự thật hoàn toàn có thể bị bưng bít bởi bộ máy công quyền.",
    impact: "Hình tượng lãnh đạo quốc gia sụp đổ trong tâm thức đại chúng.",
  },
  {
    year: "1980s",
    event: "Kỷ Nguyên Reagan",
    title: "Trickle-Down Economics: 'Kinh Tế Hầm Cá Tra'",
    desc: "Think tank chuyển từ học thuật sang lobby cho tài phiệt (AEI, Heritage, Cato). Bánh vẽ 'giảm thuế cho người giàu để tiền chảy xuống dân nghèo' chỉ làm phố Wall giàu nứt đố đổ vách trong khi thu nhập thực của dân nghèo dậm chân tại chỗ.",
    impact: "Tài phiệt hóa chính sách công và nới rộng bất bình đẳng.",
  },
  {
    year: "1991",
    event: "Chiến Tranh Vùng Vịnh",
    title: "CNN Livestream Chiến Tranh Như Trò Chơi Điện Tử",
    desc: "Phô diễn vũ khí công nghệ cao vì cơn khát dầu mỏ nhưng được bao bọc dưới nhãn 'bảo vệ tự do'. CNN phát sóng trực tiếp như game Call of Duty, ru ngủ dân chúng rằng bom đạn là giải pháp nhân đạo mà không ai hỏi: Ai cho phép quyền đó?",
    impact: "Thương mại hóa và truyền thông hóa xung đột quân sự.",
  },
  {
    year: "2000",
    event: "Bong Bóng Dotcom",
    title: "Tư Bản Tự Tạo Khủng Hoảng Đầu Cơ",
    desc: "Thị trường bị thổi phồng bởi sự cường điệu (hype). Startup không doanh thu vẫn định giá hàng tỷ USD, tiền ném vào quảng cáo tiếp thị. Khi bong bóng vỡ, nhà đầu tư nhỏ lẻ F0 mất sạch tiền hưu trí trong khi Wall Street vẫn nhận thưởng.",
    impact: "Minh chứng quy luật tự hủy hoại của chủ nghĩa tư bản tài chính.",
  },
  {
    year: "2001 - 2003",
    event: "11/9 & Xâm Lược Iraq",
    title: "Vũ Khí Hủy Diệt Hàng Loạt 'Tưởng Tượng'",
    desc: "Nỗi đau khủng bố bị trục lợi để phát động cuộc chiến vô lý tại Iraq. Đám think tank PNAC, AEI vẽ kịch bản 'dân chủ hóa Trung Đông'. Hậu quả: Vùng đất tan hoang, lính Mỹ trở về mang hội chứng PTSD, thất nghiệp và bị Bộ Cựu chiến binh (VA) bỏ rơi.",
    impact: "Chính sách ngoại giao can thiệp biến thành thảm họa nhân đạo.",
  },
  {
    year: "2008",
    event: "Khủng Hoảng Địa Chấn Địa Ốc",
    title: "Cứu Ngân Hàng, Bỏ Rơi Dân Nghèo",
    desc: "Wall Street đánh bạc với nợ dưới chuẩn (Subprime), bán rác tài chính đóng mác AAA. Khi sụp đổ, các CEO 'nhảy dù vàng' bằng hàng chục triệu USD, Obama bơm tiền cứu ngân hàng trong khi hàng triệu gia đình bị siết nhà, phá sản.",
    impact: "Nhận thức trần trụi: Chính quyền bảo vệ Phố Wall, không vì dân chúng.",
  },
  {
    year: "2013",
    event: "Hồ Sơ Edward Snowden",
    title: "Nhà Tù Kỹ Thuật Số & Sự Giám Sát Toàn Cầu",
    desc: "Hóa ra nước Mỹ tự do đang nghe lén toàn dân. NSA thu thập dữ liệu toàn cầu, Big Tech (Facebook, Google) bắt tay mật thiết với tình báo. Khái niệm 'tự do internet' bị bóc trần thành công cụ kiểm soát công dân.",
    impact: "Đòn giáng chí mạng vào sự trong sạch của các định chế công nghệ.",
  },
  {
    year: "2016 - 2024",
    event: "Kỷ Nguyên MAGA & Hậu Sự Thật",
    title: "Sự Nổi Dậy Của Những Kẻ Bị Bỏ Rơi",
    desc: "Khi sự thật của giới tinh hoa bị người dân xem là dối trá, họ tìm đến bất kỳ ai nói thứ ngôn ngữ họ hiểu được. Trump, QAnon, podcast cánh hữu trở thành ngọn cờ tập hợp sự phẫn nộ của tầng lớp lao động bị toàn cầu hóa gạt ra rìa.",
    impact: "Phân cực không thể hàn gắn và sự xuất hiện của Kẻ mị dân.",
  },
];

/* ------------------------------------------------------------------ */
/* 6 Signs of Empire Decay                                            */
/* ------------------------------------------------------------------ */

const EMPIRE_DECAY_SIGNS = [
  {
    num: "1",
    title: "Mất Niềm Tin Hiến Pháp",
    subtitle: "Biểu tượng bị rách trong ý thức tập thể",
    rome: "Luật trở thành công cụ cho phe quý tộc mua chuộc; ai có tiền có luật, dân chỉ còn gươm.",
    qing: "Hiến pháp bị hoãn mãi không áp dụng, chỉ dùng để hợp thức hóa sự độc đoán của triều đình.",
    us: "Dân không tin kết quả bầu cử; đảng bảo thủ không tin tòa án, đảng cấp tiến không tin cảnh sát; lưỡng viện biến thành võ đài.",
  },
  {
    num: "2",
    title: "Quân Đội Bị Chính Trị Hóa",
    subtitle: "Cơ quan bảo vệ quốc gia biến thành tấm khiên phe phái",
    rome: "Binh lính thề trung thành với từng tướng lĩnh riêng lẻ thay vì Nhà nước La Mã.",
    qing: "Quân Janissary (Ottoman) / Bát kỳ (Đại Thanh) biến chất, can thiệp triều chính để tranh quyền đoạt lợi.",
    us: "Tướng lĩnh bị thanh trừng theo ý thức hệ, cựu binh bị lôi kéo vào biểu tình chính trị, tinh thần quân đội bị chia rẽ sâu sắc.",
  },
  {
    num: "3",
    title: "Giáo Dục Thành Xưởng Nhồi Sọ",
    subtitle: "Nơi người trẻ không học tư duy mà bị ép theo đường lối",
    rome: "Thời kỳ suy tàn biến các trường hùng biện thành nơi học vẹt văn mẫu để nịnh bợ hoàng đế.",
    qing: "Khoa cử rập khuôn kinh điển Khổng Tử, thần chú cấm nghi ngờ, biến học trò thành công cụ bảo vệ ngai vàng.",
    us: "Một bên cấm sách và lịch sử da màu; bên kia ép dạy lý thuyết giới từ mẫu giáo. Trường học biến thành chiến hào văn hóa.",
  },
  {
    num: "4",
    title: "Truyền Thông Phân Cực Cực Đoan",
    subtitle: "Mỗi phe sống trong một vũ trụ thực tại ảo riêng biệt",
    rome: "Tin đồn đường phố và truyền đơn bôi nhọ thắng cả tuyên ngôn chính thức của Viện Nguyên Lão.",
    qing: "Báo chí độc lập bị triệt tiêu, thông tin chính thống chỉ phục vụ một nhóm tài phiệt cầm quyền.",
    us: "CNN nói một thực tại, Fox News nói thực tại ngược lại. TikTok, Reddit, X biến thành các chiến hào thông tin đối đầu gay gắt.",
  },
  {
    num: "5",
    title: "Kinh Tế Không Vì Dân Sinh",
    subtitle: "Chỉ phục vụ cơn đói đầu cơ của tài phiệt và thị trường",
    rome: "Nông dân mất sạch ruộng đất vào tay đại điền chủ quý tộc, trôi dạt về thành thị ăn bánh mì trợ cấp.",
    qing: "Sưu cao thuế nặng vắt kiệt sức lao động để nuôi bộ máy quan liêu tham nhũng phình to.",
    us: "Dân chết vì nợ viện phí, sinh viên quằn quại vì nợ học phí, trong khi Big Tech và Big Pharma chia nhau hàng trăm tỷ USD lợi nhuận.",
  },
  {
    num: "6",
    title: "Tâm Linh Bị Thương Mại Hóa & Thần Tượng Hóa",
    subtitle: "Tôn giáo trở thành công cụ chính trị giành giật lá phiếu",
    rome: "Tôn giáo truyền thống bị thay thế bởi các giáo phái huyền bí và việc tôn sùng hoàng đế như thần sống.",
    qing: "Học thuyết tôn giáo bị bẻ cong để biện minh cho sự cai trị suy đồi của kẻ cầm quyền.",
    us: "Mục sư lên livestream bán nước thánh chống dịch, chính trị gia được tôn sùng như nhà tiên tri, giáo điều DEI biến thành tín điều bất khả xâm phạm.",
  },
];

export function KhiBaoChuaSinhRaTuNenDanChuArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Active state for Jargon decoder
  const [activeJargon, setActiveJargon] = useState<number>(0);

  // Active state for Plato regimes
  const [activeRegime, setActiveRegime] = useState<string>("tyranny");

  // Interactive Poll 1
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([2340, 680, 1120]);

  // Interactive Poll 2
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Counts, setPoll2Counts] = useState<number[]>([1890, 420, 950]);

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
      themeColor="blue"
      topicLabel="Triết học Chính trị Cổ điển & Phê phán Xã hội"
      readTime="18 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & PRIMARY QUOTE                                  */}
        {/* ============================================================ */}
        <motion.div
          id="plato-book-viii"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-blue-200/90 bg-gradient-to-br from-blue-50/90 via-card to-blue-50/40 dark:border-blue-500/30 dark:from-blue-950/40 dark:via-card/80 dark:to-card/90 p-5 sm:p-7 shadow-xs dark:shadow-md backdrop-blur-xl"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-32 text-blue-500/10 dark:text-blue-400/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-blue-700 dark:text-blue-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse text-blue-600 dark:text-blue-400" />
              Khảo Luận Triết Học Chính Trị • The Republic
            </div>
            <Link
              href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Bài viết gốc trên VietTalk Substack
            </Link>
          </div>

          <p className="mt-4 text-base sm:text-lg md:text-xl font-serif italic text-foreground font-medium leading-relaxed">
            “Bạo chúa sinh ra từ nền dân chủ: Nước Mỹ đang giãy chết. Đó không phải câu nói của tao mà là lời cảnh báo của Plato cách đây 2400 năm trước trong Book VIII - The Republic. Không ai là nô lệ giỏi hơn kẻ từng mê tự do nhất.”
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between border-t border-blue-200 dark:border-blue-500/20 pt-3.5 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-blue-700 dark:text-blue-400">Tác giả: Bocchi981 • Diễn đàn r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: LỜI CẢNH BÁO 2400 NĂM CỦA PLATO                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="plato-book-viii"
          badge="Phần 1: Cổ thư Hy Lạp"
          icon={SparklesIcon}
          title="Lời Cảnh Báo 2400 Năm Của Plato (The Republic - Book VIII)"
          subtitle="Tại sao nền dân chủ luôn tự đào hố chôn mình khi sự tự do bị biến chất thành vô chính phủ?"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Và thực tế nước Mỹ đang đi vào nền độc tài chuyên chế của một đám đông MAGA đội mũ đỏ, tay vẫy cờ Liên Minh miền Nam. Nhưng nó không phải sự bộc phát mà là cả một quá trình tích lũy khi chính đám Elite Mỹ tự tạo ra con quái vật mà không nghĩ đến ngày nó quay lại cắn chính mình.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/cover.png"
              alt="r/VietTalk - Khi Bạo chúa sinh ra từ nền dân chủ: Nước Mỹ đang giãy chết"
              caption="Hình 1: Khi Bạo chúa sinh ra từ nền dân chủ — Biểu tượng phân rã của siêu cường thế giới."
              priority
            />

            <ArticleParagraph>
              Trong bài phân tích trước về toàn cầu hóa, chúng ta đã thấy hố nứt sâu hoắm giữa tầng lớp dân lao động nghèo khổ bị bỏ rơi ở vùng nông thôn và các bang vành đai rỉ sét (Rust Belt) miền Trung Tây nước Mỹ. Toàn cầu hóa đã rút sạch các nhà máy thép, xe hơi, linh kiện máy móc sang Trung Quốc và các nước gia công giá rẻ. Sự phình to tài sản của tầng lớp tài phiệt Phố Wall đã nảy sinh ra hai thế giới hoàn toàn tách biệt, không còn điểm chung.
            </ArticleParagraph>

            <ArticleCallout variant="info" icon={BookOpenIcon} title="Nghịch lý của sự lựa chọn chính trị">
              Trump có thể láo, phét, cảm xúc, đầy fake news... Nhưng ít ra người nghe <strong>hiểu hắn muốn cái gì</strong>. Còn bọn tốt nghiệp Ivy League, nói ba từ học thuật <em>“multilateral engagement”</em>, <em>“rule-based framework”</em>, <em>“inclusive prosperity”</em> — dân đen nghèo khó nghe xong chỉ biết ngơ ngác: <strong>“Ờ, mày vừa nói xong cái gì vậy?”</strong>
            </ArticleCallout>

            <ArticleParagraph>
              Trump không phải cứu tinh của nước Mỹ mà là hiện tượng sinh ra từ sự ghẻ lạnh kéo dài của giới Elite với tầng lớp đáy xã hội (underdog). Khi nền chính trị bị ngôn ngữ hóa thành thứ thuật ngữ học thuật (jargon) xa rời đời sống, người dân bắt đầu nghi ngờ cả khái niệm &ldquo;sự thật&rdquo; được phát đi từ các đài loa của CNN, AP, Reuters hay viện Brookings.
            </ArticleParagraph>

            <ArticleQuote
              context="Tiếng nói từ tầng lớp bị gạt ra lề xã hội"
              quote="“Bởi vì sao? Vì cái miệng đạo đức ngọt ngào của đám elite đã chứng minh hàng chục năm nay chẳng cứu được ai. Trump xuất hiện ít ra làm được 1 việc: Cho đám bị bỏ rơi cảm thấy có tiếng nói lần đầu tiên vang lên, dù là qua cái loa phường, Truth Social, X hay Podcast Joe Rogan.”"
              onCopy={() =>
                handleCopyText(
                  "“Bởi vì sao? Vì cái miệng đạo đức ngọt ngào của đám elite đã chứng minh hàng chục năm nay chẳng cứu được ai. Trump xuất hiện ít ra làm được 1 việc: Cho đám bị bỏ rơi cảm thấy có tiếng nói lần đầu tiên vang lên.” — Bocchi981",
                  "quote-underdog-voice"
                )
              }
              copied={copiedQuote === "quote-underdog-voice"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: JARGON CỦA ELITE & NỖI UẤT HẬN CỦA ĐÁY XÃ HỘI       */}
        {/* ============================================================ */}
        <ArticleSection
          id="elite-vs-underdog"
          badge="Phần 2: Bất công Ngôn ngữ"
          icon={ScaleIcon}
          title="Cái Miệng Đạo Đức Của Elite & Nỗi Uất Hận Của Kẻ Bị Bỏ Rơi"
          subtitle="Khi 'sự thật' bị biến thành ngôn ngữ độc quyền của kẻ thống trị, dân nghèo sẽ tìm đến bất kỳ ai nói tiếng lòng của họ"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nước Mỹ đã chọn Trump — đó là sự thật không thể chối cãi với 72,9 triệu phiếu bầu, 312 phiếu đại cử tri và chiến thắng áp đảo tại 5/6 bang chiến địa (Swing States). Nếu bạn còn tin vào mớ ngôn ngữ ngọt ngào của New York Times, Wall Street Journal hay Bloomberg phân tích vì sao đảng Dân chủ thua cuộc, thì bạn vẫn chỉ là một con chuột hamster chạy trong chiếc lồng mà họ thiết kế sẵn.
            </ArticleParagraph>

            <ArticleParagraph>
              Dân chúng không phải ngu muội tin vào thuyết âm mưu, họ cũng không phải không nghe sự thật về nhập cư, kinh tế, lạm phát hay chiến sự Ukraine. Mà là <strong>họ đã quá chán ngấy khi phải nghe những lời rao giảng từ Davos và Washington D.C.</strong> Đó là nơi &ldquo;sự thật&rdquo; chết đi mà không cần bị ám sát — nó tự rút ống thở vì đã biến thành thứ ngôn ngữ biệt đãi của kẻ thống trị.
            </ArticleParagraph>

            {/* Interactive Jargon vs Reality Decoder */}
            <div className="my-6 rounded-2xl border border-blue-500/30 bg-card/80 p-4 sm:p-6 shadow-sm space-y-4 backdrop-blur-sm">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-400 uppercase">
                  <SearchIcon className="size-4" /> Ma Trận Đối Chiếu: Ngôn Ngữ Elite vs Tiếng Lòng Dân Nghèo
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">Bấm từng chủ đề để khám phá sự đối lập</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {JARGON_VS_REALITY.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveJargon(idx)}
                    className={cn(
                      "px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left border cursor-pointer",
                      activeJargon === idx
                        ? "border-blue-500 bg-blue-500/20 text-blue-300 shadow-2xs"
                        : "border-border/70 bg-background/50 hover:bg-accent text-muted-foreground"
                    )}
                  >
                    {item.topic}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeJargon}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2"
                >
                  <div className="rounded-xl border border-blue-500/20 bg-blue-950/20 p-4 space-y-2">
                    <div className="text-[11px] font-mono font-bold text-blue-400 flex items-center gap-1.5">
                      <FileTextIcon className="size-3.5" /> Giới Tinh Hoa (Ivy League / Think Tank) Nói:
                    </div>
                    <p className="text-xs sm:text-sm text-foreground/90 font-serif italic leading-relaxed">
                      &ldquo;{JARGON_VS_REALITY[activeJargon].eliteJargon}&rdquo;
                    </p>
                    <div className="text-[10px] font-mono text-muted-foreground pt-1 border-t border-border/40">
                      Chỉ số viện dẫn: {JARGON_VS_REALITY[activeJargon].indicator}
                    </div>
                  </div>

                  <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 space-y-2">
                    <div className="text-[11px] font-mono font-bold text-rose-400 flex items-center gap-1.5">
                      <FlameIcon className="size-3.5" /> Dân Lao Động Nghèo (Underdog) Cảm Thấy:
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-rose-200 leading-relaxed">
                      &ldquo;{JARGON_VS_REALITY[activeJargon].underdogVoice}&rdquo;
                    </p>
                    <div className="text-[10px] font-mono text-rose-300/70 pt-1 border-t border-rose-500/20">
                      Hậu quả thực tế: Phẫn uất âm ỉ & Niềm tin bị phản bội
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <ArticleParagraph>
              Nếu bạn không có bằng Ivy League? Không có bài báo bình duyệt (peer-reviewed)? Bạn phát biểu bằng trải nghiệm sống thực tế thì bị quy chụp là &ldquo;nói cảm tính, tin tức giả (fake)&rdquo;. Chỉ có giới học giả, nhà báo lớn và đám hoạch định chính sách mới tự cho mình quyền quyết định cái nào là sự thật. <strong>Dân nghèo không chỉ bị tước đoạt cơ hội kinh tế, mà bị tước đoạt luôn cả quyền được cất lên tiếng nói đúng đắn.</strong>
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/fig-02.png"
              alt="r/VietTalk - Khi Bạo chúa sinh ra từ nền dân chủ: Sự uất nghẹn của tầng lớp lao động"
              caption="Hình 2: Khi sự khốn cùng bị che lấp bởi các bản báo cáo điểm số hạnh phúc giả tạo."
            />

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Nguồn năng lượng của các phong trào cực đoan">
              Cảm giác bất công và bị khinh miệt đó chính là nguồn năng lượng khổng lồ sản sinh ra QAnon, MAGA, Flat Earth và hàng loạt thuyết âm mưu thô ráp nhưng đánh trúng vào con tim đang rỉ máu của những người cùng khổ: <em>“Tao sống như chó rách mà mày dám chấm cho tao 7.1/10 điểm hạnh phúc????”</em>
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: CHU KỲ 5 HÌNH THÁI NHÀ NƯỚC & BẠO CHÚA RA ĐỜI     */}
        {/* ============================================================ */}
        <ArticleSection
          id="chu-ky-5-the-che"
          badge="Phần 3: Quy luật Thể chế"
          icon={LayersIcon}
          title="“Không Ai Là Nô Lệ Giỏi Hơn Kẻ Từng Mê Tự Do Nhất”"
          subtitle="Chu kỳ 5 hình thái nhà nước của Plato và nguồn gốc sự xuất hiện của Kẻ mị dân"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Bạo chúa không tự nhiên từ trên trời rơi xuống, mà trồi lên từ cái bụng đói của người dân khi họ đã quá mệt mỏi với thứ tự do mất kiểm soát. Khi người dân không còn quyền nói lên sự thật về cái nghèo, cái thất nghiệp, con cái nghiện chất giảm đau opioid, họ sẽ làm gì? <strong>Họ sử dụng chính lá phiếu dân chủ để bầu lên một kẻ sẵn sàng đập nát toàn bộ hệ thống cũ.</strong> Lợi ích lâu dài chưa biết tới đâu, nhưng trước mắt họ cảm thấy hả hê khi chứng kiến kẻ mình bầu đang đập tan nát những kẻ từng giật dây và coi thường họ suốt hàng chục năm qua.
            </ArticleParagraph>

            {/* Interactive Plato 5 Regimes Explorer */}
            <div className="my-6 rounded-2xl border border-border/80 bg-card p-4 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-mono font-bold text-foreground flex items-center gap-2">
                  <LayersIcon className="size-4 text-blue-400" /> Chu Kỳ 5 Hình Thái Nhà Nước Theo Plato (Book VIII)
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">Bấm từng nấc thang để xem tiến trình thoái hóa</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {PLATO_REGIMES.map((regime) => (
                  <button
                    key={regime.id}
                    onClick={() => setActiveRegime(regime.id)}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all cursor-pointer space-y-1",
                      activeRegime === regime.id
                        ? regime.theme + " ring-2 ring-blue-500/40 shadow-sm"
                        : "border-border/70 bg-background/60 hover:bg-accent text-foreground/80"
                    )}
                  >
                    <div className="text-[11px] font-mono font-black">{regime.num}. {regime.name}</div>
                    <div className="text-xs font-bold truncate">{regime.vnName}</div>
                  </button>
                ))}
              </div>

              {(() => {
                const current = PLATO_REGIMES.find((r) => r.id === activeRegime) || PLATO_REGIMES[4];
                return (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={cn("rounded-xl border p-4 sm:p-5 space-y-3", current.theme)}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="text-sm font-bold text-foreground">
                        {current.num}. {current.vnName} ({current.name})
                      </div>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        Người lãnh đạo: {current.ruler}
                      </Badge>
                    </div>
                    <div className="text-xs font-medium text-foreground/90 font-serif italic">
                      Phương châm cốt lõi: “{current.motto}”
                    </div>
                    <div className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border/40">
                      <strong>Cơ chế tự hủy hoại:</strong> {current.flaw}
                    </div>
                  </motion.div>
                );
              })()}
            </div>

            <ArticleParagraph>
              Nền dân chủ ban đầu luôn tràn ngập những lời hứa hẹn tuyệt đẹp: Ai cũng có quyền lợi, ai cũng có một giấc mơ, ai cũng có tiếng nói. Nhưng dần dần, tự do biến thành sự hỗn loạn không kiểm soát. Kẻ có tiền thao túng lời nói; kẻ có miệng lưỡi thao túng đám đông; và kẻ có kỹ năng đóng vai &ldquo;người thấu hiểu nỗi khổ của dân&rdquo; được tung hô thành người hùng. Đó chính là khoảnh khắc bạo chúa ra đời. Lịch sử đã lặp lại điều này vô số lần, và hôm nay nó mang hình bóng của Donald Trump.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/fig-03.png"
              alt="r/VietTalk - Phác thảo đầu tiên của lãnh đạo thời suy tàn"
              caption="Hình 3: Phác thảo của kiểu lãnh đạo thời kỳ suy tàn — Được yêu mến bằng bản năng thay vì lý trí học viện."
            />

            <ArticleCard variant="blue" className="space-y-2">
              <div className="text-xs font-mono font-bold text-blue-400">
                Đặc Điểm Nhận Diện Của Kiểu Lãnh Đạo Thời Kỳ Suy Tàn:
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-foreground/90 list-disc list-inside">
                <li><strong>Không dựa trên lý trí thuần túy:</strong> Vận hành hoàn toàn dựa trên sự kích động cảm xúc và trực giác nguyên thủy.</li>
                <li><strong>Không được lựa chọn vì học vấn hay bằng cấp:</strong> Thậm chí càng bị giới học giả chê bai thì lại càng được dân nghèo ủng hộ cuồng nhiệt.</li>
                <li><strong>Không nói theo chuẩn mực của giới Elite:</strong> Nhưng chạm thẳng vào bản năng sinh tồn và sự tức giận bị đè nén của đám đông.</li>
              </ul>
            </ArticleCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: MỌI ĐẾ CHẾ ĐỀU CHẾT TỪ TRONG                     */}
        {/* ============================================================ */}
        <ArticleSection
          id="de-che-chet-tu-trong"
          badge="Phần 4: Khủng hoảng Nội tại"
          icon={FlameIcon}
          title="Mọi Đế Chế Đều Chết Từ Trong: Chén Thuốc Độc Của Nước Mỹ"
          subtitle="Nước Mỹ đang uống chén thuốc độc mà chính nó tự chế, rót ra, rồi bắt toàn dân cùng uống chung"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Mọi đế chế vĩ đại trên thế gian đều sẽ suy tàn. Nấm mồ của nó được đào lên không phải chỉ trong một sớm một chiều mà tích tụ qua hàng trăm năm. Không có bất kỳ kẻ thù bên ngoài nào đủ sức mạnh để tiêu diệt La Mã, Ottoman, Đế quốc Mông Cổ, Đế quốc Anh, Đại Thanh hay Vương triều Hồi giáo Abbasid... trừ khi chính nó tự hủy hoại, tự tiêm thuốc độc vào từng mạch máu của mình.
            </ArticleParagraph>

            <ArticleParagraph>
              Tất cả các đế chế đều trải qua thời kỳ hoàng kim với đỉnh cao quyền lực và những thành tựu đóng góp vô song cho nhân loại. Và nước Mỹ hôm nay đang từng bước đặt chân vào chính chiếc hố mà lịch sử đã đào sẵn. Nước Mỹ là một đế chế trẻ tuổi, lịch sử lập quốc chỉ mới khoảng 300 năm, nhưng nó không hề được miễn nhiễm với kết cục chung của nhân loại.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/fig-04.png"
              alt="r/VietTalk - Nước Mỹ đang uống chén thuốc độc tự chế"
              caption="Hình 4: Khi chén thuốc độc nội bộ ngấm sâu vào từng tế bào thể chế."
            />

            <ArticleParagraph>
              Không ai có thể đánh sập được nước Mỹ từ bên ngoài, kể cả Nga, Trung Quốc hay các tổ chức khủng bố quốc tế. Không có bất kỳ liên minh nào dù là BRICS, EU hay ASEAN đủ sức bẻ gãy trụ cột quyền lực của Washington. Nhưng thứ thuốc độc chí mạng đang âm thầm lớn lên trong từng tế bào của xã hội Mỹ — lặng lẽ nhưng đã được bơm vào từ rất lâu.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: DÒNG LỊCH SỬ VẾT NỨT (1961 - 2024)                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="lich-su-vet-nut"
          badge="Phần 5: Biên niên Khủng hoảng"
          icon={HistoryIcon}
          title="Ảo Giác 'Vẽ Bản Đồ Thế Giới' & Dòng Lịch Sử Vết Nứt (1961 - 2024)"
          subtitle="Hành trình từ ngai vàng Đệ nhị Thế chiến đến sự sụp đổ lòng tin vào các định chế Washington"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Vào thế kỷ 20, Mỹ bước lên ngai vàng lãnh đạo thế giới không phải vì ưu thế đạo đức vượt trội, mà vì hai cuộc thế chiến tàn khốc đã san phẳng phần còn lại của địa cầu. Nước Mỹ không bị tàn phá cơ sở hạ tầng, không mất đi cả một thế hệ thanh niên như châu Âu. Nó bỗng chốc trở thành thủ lĩnh — không chỉ về sức mạnh quân sự, mà về hệ tư tưởng: <strong>nơi dân chủ thắng độc tài, nơi kinh tế thị trường thắng mệnh lệnh nhà nước, nơi tự do thắng kiểm soát.</strong>
            </ArticleParagraph>

            <ArticleParagraph>
              Các viện nghiên cứu chính sách (Think Tank) đầu tiên như Council on Foreign Relations (CFR), Brookings, Carnegie mọc lên như những kỹ sư vẽ lại trật tự thế giới sau chiến tranh. Họ biết quyền lực không chỉ đến từ nòng súng, mà từ ý tưởng khi ý tưởng đó được đóng dấu &ldquo;giá trị phổ quát&rdquo; từ Harvard. Kế hoạch Marshall được viết như kinh thánh viện trợ, NATO như chiếc áo giáp đạo đức, và CIA như bóng ma thiện chí.
            </ArticleParagraph>

            {/* Interactive Timeline */}
            <div className="my-6 rounded-2xl border border-blue-500/30 bg-card/80 p-4 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-mono font-bold text-blue-400 uppercase flex items-center gap-2">
                  <HistoryIcon className="size-4" /> Biên Niên Sử 9 Vết Nứt Lòng Tin Nước Mỹ
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">1961 ➔ 2024</span>
              </div>

              <div className="space-y-3">
                {US_CRISIS_TIMELINE.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border/70 bg-background/60 p-3.5 sm:p-4 hover:border-blue-500/40 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-100/70 text-blue-900 border border-blue-300/80 dark:bg-blue-500/15 dark:text-blue-400 dark:border-blue-500/30">
                        {item.year}
                      </span>
                      <span className="text-xs font-bold text-foreground">{item.event}</span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-foreground/90">{item.title}</div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                    <div className="text-[11px] font-mono text-amber-900 dark:text-amber-400/90 pt-1 border-t border-border/40">
                      ⚡ Di chứng: {item.impact}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/fig-05.png"
              alt="r/VietTalk - Toàn cầu hóa và vết nứt cuối cùng"
              caption="Hình 5: Khi toàn cầu hóa xé toạc các cộng đồng lao động truyền thống."
            />

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Toàn Cầu Hóa – Vết Nứt Cuối Cùng">
              Các chính trị gia từ Clinton, Bush đến Obama đều tin rằng mở cửa thương mại toàn cầu là cách kéo Trung Quốc vào luật chơi quốc tế. Nhưng họ đã quên mất một điều cốt tử: <strong>Khi luật chơi chỉ đem lại siêu lợi nhuận cho giới tài phiệt và cổ đông tập đoàn — thì người dân lao động nội địa sẽ hoàn toàn quay lưng lại với luật pháp.</strong>
            </ArticleCallout>

            <ArticleImage
              src="/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/fig-06.png"
              alt="r/VietTalk - Cái chết như băng tan không một tiếng động"
              caption="Hình 6: Sự đối lập cùng cực: Giới tinh hoa sống trong ảo giác ESG/DEI/AI trong khi tầng lớp đáy vật lộn với thuốc giảm đau và sự cùng quẫn."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: 6 DẤU HIỆU ĐẾ CHẾ TAN CHẢY                        */}
        {/* ============================================================ */}
        <ArticleSection
          id="6-dau-hieu-de-che-sup"
          badge="Phần 6: Quy luật Suy tàn"
          icon={TrendingDownIcon}
          title="Cái Chết Của Đế Chế: Như Băng Tan Chảy Không Một Tiếng Động"
          subtitle="6 Dấu hiệu suy vong của một đế chế khi người bên trong không còn tin có điều gì chung đáng để bảo vệ"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cái chết của một đế chế không xảy ra chỉ trong một ngày. Nó diễn ra như tảng băng tan, chảy chầm chậm không một tiếng động. Khi tất cả mọi thiết chế đều còn vận hành, nhưng không còn uy tín; khi lá cờ còn tung bay, nhưng không ai đứng nghiêm trang dưới bóng cờ; khi luật pháp còn hiệu lực, nhưng mọi người đều tìm cách lách luật; khi bầu cử vẫn diễn ra định kỳ, nhưng bất kể kết quả nào cũng bị nghi ngờ là gian lận.
            </ArticleParagraph>

            <ArticleParagraph>
              Nước Mỹ đã chạm đến giai đoạn mà Đế chế La Mã từng trải qua: Lúc mà mọi công dân đều cảm thấy mình là nạn nhân bị bóc lột, nhưng không một ai cảm thấy mình có trách nhiệm phải chung tay xây dựng lại cộng đồng. <strong>Đế chế không bao giờ chết vì kẻ thù bên ngoài. Nó chết khi những người bên trong không còn tin rằng còn điều gì đáng để hy sinh và bảo vệ.</strong>
            </ArticleParagraph>

            {/* 6 Signs Comparison Grid */}
            <div className="my-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {EMPIRE_DECAY_SIGNS.map((item) => (
                <div
                  key={item.num}
                  className="rounded-2xl border border-border/80 dark:border-blue-500/20 bg-card p-4 sm:p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="size-6 rounded-lg bg-blue-100/80 text-blue-950 font-mono font-bold text-xs flex items-center justify-center border border-blue-300 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30">
                      {item.num}
                    </span>
                    <div className="text-sm font-bold text-foreground">{item.title}</div>
                  </div>
                  <div className="text-xs text-muted-foreground font-medium italic">{item.subtitle}</div>

                  <div className="space-y-2 pt-1 border-t border-border/40 text-xs">
                    <div className="text-muted-foreground">
                      <span className="font-mono text-[10px] font-bold text-amber-900 dark:text-amber-400">🏛️ La Mã / Lịch sử: </span>
                      {item.rome}
                    </div>
                    <div className="text-muted-foreground">
                      <span className="font-mono text-[10px] font-bold text-purple-900 dark:text-purple-400">📜 Đại Thanh / Ottoman: </span>
                      {item.qing}
                    </div>
                    <div className="text-foreground font-medium bg-blue-50 dark:bg-blue-500/10 p-2 rounded-lg border border-blue-200 dark:border-blue-500/20">
                      <span className="font-mono text-[10px] font-bold text-blue-900 dark:text-blue-400">🇺🇸 Nước Mỹ hôm nay: </span>
                      {item.us}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <ArticleQuote
              context="Karl Marx & Quy luật Lịch sử"
              quote="“Marx nói đúng: Lịch sử luôn lặp lại hai lần, lần đầu là một bi kịch vĩ đại, lần sau là một trò hề lố bịch. Đừng hỏi mấy năm nữa thì một đế chế sụp đổ — đó là câu hỏi dành cho những kẻ háo thắng không biết nhìn ra những dấu hiệu mục rỗng từ bên trong.”"
              onCopy={() =>
                handleCopyText(
                  "“Lịch sử luôn lặp lại hai lần, lần đầu là bi kịch, lần sau là trò hề... Một đế chế chết vì những năm dài không ai còn tin vào điều gì chung.” — Bocchi981",
                  "quote-empire-death"
                )
              }
              copied={copiedQuote === "quote-empire-death"}
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: TIÊN ĐOÁN BẦU CỬ 2026 & KẾT LUẬN                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="du-bao-2026-ket-luan"
          badge="Phần 7: Dự phóng Tương lai"
          icon={LandmarkIcon}
          title="Tiên Đoán Bầu Cử Giữa Nhiệm Kỳ 2026 & Hồi Kết Của Một Đế Chế"
          subtitle="Cuộc nội chiến văn hóa được thể hiện qua lá phiếu và tương lai không thể hàn gắn"
          themeColor="blue"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Hãy nhìn vào những bức tường thành cử tri truyền thống của phe Dân chủ đang rạn nứt nghiêm trọng như thế nào:
            </ArticleParagraph>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold text-blue-900 dark:text-blue-400 flex items-center gap-1.5">
                  <UsersIcon className="size-4" /> 1. Khối Cử Tri Gốc Latinh (Hispanic)
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Ở Thung lũng Rio Grande (Texas) hay Florida, những người đàn ông làm chủ doanh nghiệp nhỏ đang ồ ạt bỏ sang phe Cộng hòa. Họ mệt mỏi vì bị coi là khối cử tri tự động bỏ phiếu theo màu da; họ bỏ phiếu vì kinh doanh, kiểm soát biên giới và chống lại sự cực đoan văn hóa (anti-woke).
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-2">
                <div className="text-xs font-mono font-bold text-purple-900 dark:text-purple-400 flex items-center gap-1.5">
                  <UsersIcon className="size-4" /> 2. Cử Tri Nam Giới Da Màu & Dân Nghèo
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Dù phe Dân chủ vẫn giữ đa số, vết nứt đã xuất hiện lớn ở nam giới da màu. Họ nghe rao giảng về công bằng chủng tộc suốt nhiều thập kỷ nhưng ví tiền không hề dày thêm; thông điệp trần trụi về việc làm và kinh tế của Trump chạm đúng vào sự bất mãn của họ.
                </p>
              </ArticleCard>

              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold text-amber-900 dark:text-amber-400 flex items-center gap-1.5">
                  <BuildingIcon className="size-4" /> 3. Tầng Lớp Lao Động Vành Đai Rỉ Sét (Rust Belt)
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Tại Pennsylvania, Michigan, Ohio, cử tri lao động da trắng không bằng đại học đã &ldquo;ly dị vĩnh viễn&rdquo; với phe Dân chủ. Đối với họ, Dân chủ là đảng của giới tinh hoa Ivy League — những kẻ đã bán đứng sinh kế của họ cho toàn cầu hóa rồi quay lại lên lớp đạo đức.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold text-rose-900 dark:text-rose-400 flex items-center gap-1.5">
                  <GlobeIcon className="size-4" /> 4. Thành Trì Xanh Đang Phai Màu
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Ngay cả California hay New York, các khu vực ngoại ô đang chứng kiến sự tăng vọt ủng hộ cho các ứng viên Cộng hòa ôn hòa. Màu xanh không đột ngột biến thành đỏ, nhưng nó đang phai nhạt từng ngày qua từng kỳ bỏ phiếu địa phương.
                </p>
              </ArticleCard>
            </div>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Kịch Bản Bầu Cử Giữa Nhiệm Kỳ 2026">
              Đây sẽ không phải là một cuộc bầu cử về chính sách hay đường lối kinh tế thông thường. <strong>Đây sẽ là một cuộc nội chiến văn hóa được thể hiện qua lá phiếu.</strong> Phe Cộng hòa nắm quyền sẽ biến nó thành &ldquo;tour diễn trả thù&rdquo; và thanh trừng bộ máy ngầm (Deep State). Phe Dân chủ ở thế yếu sẽ chỉ còn một vũ khí duy nhất là gieo rắc nỗi sợ hãi về chủ nghĩa phát xít để huy động cử tri.
            </ArticleCallout>

            <ArticleParagraph>
              Kết quả sẽ là gì? Dù ai thắng, Quốc hội Mỹ sẽ tiếp tục bị chia rẽ và bế tắc cùng cực. Phe thua cuộc sẽ không bao giờ chấp nhận kết quả và gào lên rằng cuộc bầu cử đã bị gian lận. <strong>Con quái vật bất mãn của đám đông lao động một khi đã được giải thoát khỏi chiếc lồng kiềm tỏa, nó sẽ không bao giờ tự chui trở lại.</strong>
            </ArticleParagraph>

            {/* Interactive Community Polls */}
            <div className="my-6 space-y-4">
              <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-900 dark:text-blue-400 uppercase">
                  <VoteIcon className="size-4 text-blue-800 dark:text-blue-400" /> Thăm dò 1: Bản chất của Khủng hoảng Nước Mỹ
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Theo bạn, yếu tố nào là nguyên nhân sâu xa nhất đẩy nền dân chủ phương Tây vào chu kỳ suy vong của Plato?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Giới Tinh hoa (Elite) ngạo mạn, dùng thuật ngữ học thuật để lấp liếm sự bần cùng hóa dân nghèo",
                    "Toàn cầu hóa rút sạch nền sản xuất, làm sụp đổ các cộng đồng lao động truyền thống",
                    "Quy luật lịch sử tất yếu: Khi tự do biến chất thành hỗn loạn, đám đông sẽ tự tìm đến Bạo chúa",
                  ].map((opt, idx) => {
                    const total = poll1Counts.reduce((a, b) => a + b, 0);
                    const pct = Math.round((poll1Counts[idx] / total) * 100);
                    const isSelected = poll1Vote === idx;

                    return (
                      <button
                        key={idx}
                        onClick={() => handleVotePoll1(idx)}
                        disabled={poll1Vote !== null}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                          isSelected
                            ? "border-blue-600 bg-blue-100/80 font-bold text-blue-950 dark:border-blue-500 dark:bg-blue-500/20 dark:text-foreground"
                            : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll1Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-blue-200/50 dark:bg-blue-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll1Vote !== null && (
                            <span className="font-mono text-xs font-bold text-blue-900 dark:text-blue-400 shrink-0 ml-2">
                              {pct}% ({poll1Counts[idx].toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-purple-400 uppercase">
                  <VoteIcon className="size-4" /> Thăm dò 2: Dự đoán Cục diện 2026
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Bạn dự đoán kịch bản chính trị nào có khả năng xảy ra cao nhất sau cuộc bầu cử giữa nhiệm kỳ 2026?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Quốc hội bế tắc toàn diện, hai đảng từ chối công nhận kết quả và xung đột xã hội bùng nổ",
                    "Phe MAGA củng cố quyền lực tuyệt đối, thanh trừng sâu rộng bộ máy hành chính liên bang",
                    "Nền kinh tế tiếp tục suy thoái khiến cử tri quay sang tìm kiếm các giải pháp cực đoan hơn",
                  ].map((opt, idx) => {
                    const total = poll2Counts.reduce((a, b) => a + b, 0);
                    const pct = Math.round((poll2Counts[idx] / total) * 100);
                    const isSelected = poll2Vote === idx;

                    return (
                      <button
                        key={idx}
                        onClick={() => handleVotePoll2(idx)}
                        disabled={poll2Vote !== null}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden cursor-pointer",
                          isSelected
                            ? "border-purple-500 bg-purple-500/20 font-bold text-foreground"
                            : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll2Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-purple-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll2Vote !== null && (
                            <span className="font-mono text-xs font-bold text-purple-400 shrink-0 ml-2">
                              {pct}% ({poll2Counts[idx].toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Author Attribution and Origin */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-8">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground text-sm">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
                <div className="text-[11px] text-muted-foreground font-mono">Dữ liệu & Hình ảnh độ phân giải cao được lưu trữ cục bộ</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors shadow-2xs shrink-0"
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
