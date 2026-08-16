"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  BookOpenIcon,
  GlobeIcon,
  FlameIcon,
  ScaleIcon,
  AlertTriangleIcon,
  LayersIcon,
  SearchIcon,
  ShieldCheckIcon,
  RadioIcon,
  QuoteIcon,
  CheckIcon,
  CopyIcon,
  ChevronRightIcon,
  HelpCircleIcon,
  ExternalLinkIcon,
  Maximize2Icon,
  VoteIcon,
  UsersIcon,
  ShieldAlertIcon,
  LockIcon,
  EyeIcon,
  CompassIcon,
  ActivityIcon,
  FileTextIcon,
  SlidersIcon,
  RotateCcwIcon,
  ArrowRightIcon,
  TrendingUpIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BlogArticleShell,
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
} from "../blog-article-shell";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "ngu-ngon-mo-dau", label: "1. Ngụ ngôn mở đầu & Bản năng", icon: SparklesIcon, cat: "Ngụ ngôn" },
  { id: "heo-tien-si", label: "2. Con heo mặc áo Tiến sĩ", icon: BookOpenIcon, cat: "Thẩm quyền" },
  { id: "ho-so-venezuela", label: "3. Hồ sơ Venezuela & Bẫy học thuật", icon: GlobeIcon, cat: "Case Study" },
  { id: "sung-va-tien", label: "4. Thế giới vận hành bằng Súng & Tiền", icon: FlameIcon, cat: "Bản chất" },
  { id: "khe-uoc-va-bao-luc", label: "5. Khế ước xã hội & Chi phí bạo lực", icon: ScaleIcon, cat: "Cơ chế" },
  { id: "nguy-bien-tham-quyen", label: "6. Bệnh 'Đem đít lộn ngược lên đầu'", icon: AlertTriangleIcon, cat: "Ngụy biện" },
  { id: "bay-complexity", label: "7. Bẫy Complexity & Thần chú học thuật", icon: LayersIcon, cat: "Tâm lý" },
  { id: "bo-loc-cui-bono", label: "8. Ma trận 3 câu hỏi Cui Bono?", icon: SearchIcon, cat: "Phương pháp" },
  { id: "hoa-nhap-khong-hoa-tan", label: "9. Hòa nhập nhưng không hòa tan", icon: ShieldCheckIcon, cat: "Chiến lược" },
  { id: "thuoc-giai-doc-khao-sat", label: "10. Thuốc giải độc & Khảo sát cộng đồng", icon: RadioIcon, cat: "Tương tác" },
] as const;

/* ------------------------------------------------------------------ */
/* Interactive Academic Jargon vs Reality Decoder                     */
/* ------------------------------------------------------------------ */

const JARGON_DECODERS = [
  {
    jargon: "Sự già dơ về mặt pháp lý / Vùng xám / Bypass rào cản",
    field: "Công pháp Quốc tế (R2P & ICJ)",
    academicText: "Hoa Kỳ khai thác khoảng trống định chế giữa Law of Recognition và Law on Use of Force nhằm tạo ra fait accompli mà không chịu trách nhiệm pháp lý kéo dài.",
    rawReality: "Cường quốc điều chiến đấu cơ, thả lính dù xuống bắt cóc nguyên thủ quốc gia khác và kiểm soát mỏ dầu lớn nhất thế giới. Kẻ mạnh tạo ra luật.",
    impactColor: "border-blue-500/30 text-blue-400 bg-blue-500/10",
  },
  {
    jargon: "Failed State / Vấn đề Khủng hoảng Nhân đạo",
    field: "Khoa học Chính trị",
    academicText: "Nhà nước thất bại trong việc phân phối phúc lợi, dẫn đến sụp đổ trật tự xã hội và mở đường cho nghĩa vụ can thiệp quốc tế (R2P).",
    rawReality: "Người dân phải bới rác kiếm ăn vì siêu lạm phát biến tiền thành giấy vụn, trong khi giới lãnh đạo bảo kê các đường dây buôn lậu ma túy xuyên quốc gia.",
    impactColor: "border-red-500/30 text-rose-400 bg-rose-500/10",
  },
  {
    jargon: "Social Contract (Khế ước Xã hội)",
    field: "Triết học Chính trị Cổ điển",
    academicText: "Công dân tự nguyện nhượng lại một phần quyền tự do nguyên thủy cho nhà nước để đổi lấy an ninh, trật tự và quyền sở hữu hợp pháp.",
    rawReality: "Bảo lãnh bằng còng tay, nhà tù và nòng súng. Thử tuyên bố rút khỏi khế ước, từ chối đóng thuế xem 24 giờ sau chuyện gì xảy ra.",
    impactColor: "border-amber-500/30 text-amber-400 bg-amber-500/10",
  },
  {
    jargon: "Mô hình tăng trưởng bền vững trong dài hạn",
    field: "Kinh tế học Vĩ mô Học viện",
    academicText: "Thắt lưng buộc bụng giai đoạn chuyển đổi cấu trúc, chấp nhận hy sinh ngắn hạn theo lộ trình 10 năm để đón đầu cánh đồng thịnh vượng bất tận.",
    rawReality: "Củ cà rốt treo trước mũi lừa. Con heo dắt cừu đi lòng vòng để tranh thủ xén lông bán lấy tiền mua cám xịn.",
    impactColor: "border-emerald-500/30 text-emerald-400 bg-emerald-500/10",
  },
];

/* ------------------------------------------------------------------ */
/* 3 Personas Spectrum Data                                           */
/* ------------------------------------------------------------------ */

const PERSONAS = [
  {
    id: "sheep",
    title: "1. Cừu Ngoan (99% Đám đông)",
    tag: "Tuân thủ Mù quáng",
    subtitle: "Hành động vì 'SỢ và TIN'",
    icon: "🐑",
    color: "emerald",
    behavior: "Dừng đèn đỏ vì tin đèn đỏ là 'đạo đức'. Đóng đủ các loại phí vì tin vào lòng yêu nước trên TV. Tin vào 'bánh vẽ' vĩ mô 10 năm nữa sẽ đến đồng cỏ xanh.",
    fatalFlaw: "Tự động tắt chế độ phản biện khi thấy bằng cấp hay sắc phục; khi sói đến thì chờ 'Nhà nước giải cứu' và xếp hàng vào lò mổ mà vẫn tưởng đi tắm.",
    quote: "“Nó nói cái gì mình không hiểu, chắc là nó thông minh hơn mình, nó có bằng Tiến sĩ Mỹ mà!”",
  },
  {
    id: "outlaw",
    title: "2. Phá luật Ngu dốt (Tội phạm vặt / Trẻ trâu)",
    tag: "Bản năng & Hỗn loạn",
    subtitle: "Phá luật để 'Chứng tỏ bản thân'",
    icon: "🐺",
    color: "red",
    behavior: "Vượt đèn đỏ để ra vẻ ngầu, trốn thuế lộ liễu, thách thức bộ máy cưỡng chế bằng sự manh động thiếu tính toán.",
    fatalFlaw: "Thiếu hiểu biết về cán cân lực lượng, làm mồi ngon cho bộ máy bạo lực hợp pháp trừng phạt thích đáng.",
    quote: "“Giỏi thì bắt tao đi! Luật pháp là rác rưởi!”",
  },
  {
    id: "predator",
    title: "3. Kẻ Săn mồi Thận trọng (Sói mặc Vest)",
    tag: "Hòa nhập nhưng Không hòa tan",
    subtitle: "Hành động vì 'TÍNH TOÁN LỢI ÍCH & SINH TỒN'",
    icon: "🕶️",
    color: "amber",
    behavior: "Dừng đèn đỏ vì tính toán: 'Vượt đèn tiết kiệm 30s nhưng rủi ro tai nạn/phạt là quá cao'. Đóng thuế như 'chi phí kinh doanh' trả cho băng mafia lớn nhất để yên ổn làm ăn. Luôn tích lũy Vàng, Tiền mặt, Tri thức thực chiến, Phương án B & C.",
    fatalFlaw: "Bị đám đông gọi là 'thực dụng' hoặc 'hèn nhát' — nhưng chính là kẻ duy nhất sống sót nguyên vẹn khi biến cố lớn ập đến.",
    quote: "“Con sói khôn ngoan không bao giờ hú hét vô cớ để thợ săn biết vị trí. Nó đi nhẹ, nói khẽ, quan sát kỹ và chỉ nhe răng khi cần thiết.”",
  },
];

/* ------------------------------------------------------------------ */
/* Cui Bono Policy Simulator Data                                     */
/* ------------------------------------------------------------------ */

const CUI_BONO_CASES = [
  {
    id: "cam-xe-may",
    policy: "Đề xuất cấm xe máy nội đô & Đẩy mạnh phương tiện công cộng",
    sheepPerspective: "“Ủng hộ! Để đường phố văn minh, giảm kẹt xe và giảm phát thải môi trường giống như bên Tây.”",
    cuiBono: "Doanh nghiệp trúng thầu các tuyến Metro, tập đoàn sản xuất xe điện độc quyền, và các dự án bãi đỗ xe ngầm.",
    cashFlow: "Dòng tiền từ thuế môi trường, tiền phạt giao thông và trợ giá ngân sách chảy vào các liên danh nhà thầu thân hữu.",
    whyNow: "Đánh lạc hướng khỏi khủng hoảng quy hoạch đô thị và giải cứu thị trường tiêu thụ xe điện của các tập đoàn sân sau.",
  },
  {
    id: "doi-the-can-cuoc",
    policy: "Chiến dịch liên tục đổi phôi thẻ CCCD, tích hợp ADN & Mống mắt",
    sheepPerspective: "“Nhà nước đang chuyển đổi số 4.0 hiện đại hóa, làm vậy để tiện tích hợp giấy tờ một cửa.”",
    cuiBono: "Các công ty sân sau độc quyền cung cấp phôi thẻ, thiết bị quét sinh trắc học và phần mềm cơ sở dữ liệu quốc gia.",
    cashFlow: "Hàng nghìn tỷ đồng ngân sách công chảy thẳng vào hợp đồng mua sắm trang thiết bị CNTT giá trần.",
    whyNow: "Giải ngân nguồn vốn dự án công nghệ cuối kỳ ngân sách, đồng thời siết chặt khả năng kiểm soát tài sản cá nhân.",
  },
  {
    id: "quy-hoach-dat-dai",
    policy: "Thu hồi đất nông nghiệp làm 'Khu đô thị sinh thái & Công viên tri thức'",
    sheepPerspective: "“Khu này sắp phát triển thành phố thông minh rồi, đất nước đang đổi mới từng ngày.”",
    cuiBono: "Tập đoàn bất động sản thân hữu đền bù giá nông nghiệp 500k/m² rồi phân lô bán nền 50-100 triệu/m².",
    cashFlow: "Chênh lệch địa tô khổng lồ chảy vào túi quan chức phê duyệt và tài phiệt đỏ; người dân gốc nhận tiền đền bù ra vùng ven.",
    whyNow: "Dọn đường đón sóng đầu tư hạ tầng cao tốc, hợp thức hóa tài sản trước các kỳ đại hội thay đổi nhân sự.",
  },
];

export function ChuHeoChanCuuArticle() {
  // State for interactive features
  const [selectedJargon, setSelectedJargon] = useState(0);
  const [selectedPersona, setSelectedPersona] = useState(2);
  const [selectedCuiBono, setSelectedCuiBono] = useState(0);

  // Poll 1 State
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Votes, setPoll1Votes] = useState([56, 37, 59, 61]);

  // Poll 2 State
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Votes, setPoll2Votes] = useState([35, 91, 53, 39]);

  // Copied quotes state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleVotePoll1 = (index: number) => {
    if (poll1Vote !== null) return;
    setPoll1Vote(index);
    setPoll1Votes((prev) => {
      const copy = [...prev];
      copy[index] += 1;
      return copy;
    });
  };

  const handleVotePoll2 = (index: number) => {
    if (poll2Vote !== null) return;
    setPoll2Vote(index);
    setPoll2Votes((prev) => {
      const copy = [...prev];
      copy[index] += 1;
      return copy;
    });
  };

  const poll1Total = poll1Votes.reduce((a, b) => a + b, 0);
  const poll2Total = poll2Votes.reduce((a, b) => a + b, 0);

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="emerald"
      topicLabel="Triết học Xã hội & Quyền lực"
      readTime="12 phút"
    >
      <div className="space-y-6 sm:space-y-8 text-foreground leading-relaxed">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="ngu-ngon-mo-dau"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-card to-card/90 p-4 sm:p-6 shadow-xl shadow-emerald-950/10"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-28 text-emerald-500/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-mono font-bold tracking-widest text-emerald-500 dark:text-emerald-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Ngụ ngôn & Bản năng Sinh tồn
            </div>
            <Link
              href="https://viettalk.substack.com/p/chu-heo-chan-cuu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500 hover:text-emerald-400 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>
          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Anh hùng trong mắt cừu, quái thai trong mắt đời. Sự ngu dốt nhiệt tình của kẻ có học còn phá hoại khủng khiếp hơn sự tàn độc của kẻ lưu manh.”
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-emerald-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-emerald-500">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 12 Tháng 1, 2026</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: NGỤ NGÔN MỞ ĐẦU                                    */}
        {/* ============================================================ */}
        <ArticleSection
          id="ngu-ngon-mo-dau"
          badge="Phần 1: Khởi nguồn"
          icon={SparklesIcon}
          title="Một con heo có thể chăn cừu được không?"
          subtitle="Chuyện ngụ ngôn về những sinh vật không bao giờ tự quyết định số phận"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Một con heo có thể chăn cừu được không? Thật kệch cỡm, nực cười khi đặt hai loài động vật chẳng bao giờ phải tự quyết định về bất cứ chuyện gì về đời mình.
            </ArticleParagraph>

            <ArticleParagraph>
              Trong một ngày từ lúc hừng đông đến khi mặt trời lặn, chúng không hề đọc một quyển sách ngắn ngủi, không hiểu được những chuyện người ta bàn kháo nhau ở những nơi xa xôi về tên vua điên loạn nào đó đang muốn xâm lược nơi mình sống. Đối với hai giống loài này, <strong>chỉ cần ăn và cho uống thế là hài lòng, thế là quá đủ.</strong>
            </ArticleParagraph>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Ảo ảnh về kẻ chăn dắt">
              Vậy nếu bất chợt, chú heo chăn cừu này biến thành con sói hung ác, giết hết con này đến con khác thì cả lũ chết gần hết rồi mới biết: Vì chúng <strong>mù quáng tin ở kẻ chăn dắt</strong> chứ không còn tin ở <strong>bản năng sinh tồn</strong> của mình — thứ vốn dĩ dẫn chúng đến những đồng cỏ xanh và nguồn nước mát.
            </ArticleCallout>

            {/* Satirical Art 1 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-chan-cuu-cover.jpg"
                  alt="Animal Farm Satire - Chú heo chăn cừu"
                  fill
                  className="object-cover transition-transform duration-500 hover:scale-105"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Hình ảnh minh họa: Animal Farm (1954) — Bi kịch của bầy súc vật giao phó số phận cho kẻ có tài hùng biện.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: CON HEO MẶC ÁO TIẾN SĨ                            */}
        {/* ============================================================ */}
        <ArticleSection
          id="heo-tien-si"
          badge="Phần 2: Thẩm quyền"
          icon={BookOpenIcon}
          title="Con Heo mặc áo Tiến sĩ & Hội chứng Cuồng tín"
          subtitle="Khi bằng cấp từ Harvard, Oxford hay Toronto trở thành 'Giấy phép lùa gà'"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Tao nói chuyện ngụ ngôn thế là đủ rồi. Vậy nếu tụi mày đảo ngược lại: Con heo chăn cừu đó được <strong>mặc chiếc áo Tiến sĩ</strong> từ một trường đại học danh giá ở Mỹ hoặc Canada, nói những lý thuyết siêu phàm lạ tai cả đời mình chưa bao giờ nghe đến, liệu bầy cừu có bị cảm giác phải vâng phục, nghe lời vàng ý ngọc kia để được dắt đến “đồng cỏ xanh” (hay <strong>tri thức</strong>) mình mong muốn không?
            </ArticleParagraph>

            <ArticleCard variant="emerald" className="space-y-3">
              <div className="text-base font-bold text-emerald-500">Câu trả lời ngắn gọn: CÓ. Thậm chí là &quot;CÓ MỘT CÁCH CUỒNG TÍN&quot;.</div>
              <ArticleParagraph>
                Một con heo khi được khoác lên cái bằng Tiến sĩ Havard, Oxford hay Toronto thì trong mắt bầy cừu nó không còn là một con heo nữa. &quot;Con heo có bằng cấp&quot; này còn nguy hiểm hơn sự sợ hãi trước con sói.
              </ArticleParagraph>
              <ArticleParagraph>
                Con heo bình thường chỉ biết kêu &quot;éc éc&quot; đòi cám. Nhưng con heo Tiến sĩ biết dùng những thuật ngữ như: <em>&quot;Lạm phát cấu trúc&quot;</em>, <em>&quot;Địa chính trị phi đối xứng&quot;</em>, <em>&quot;Hegemony&quot;</em>, <em>&quot;Paradigm shift&quot;</em>...
              </ArticleParagraph>
            </ArticleCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: HỒ SƠ VENEZUELA & BẪY HỌC THUẬT                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="ho-so-venezuela"
          badge="Phần 3: Case Study Thực tế"
          icon={GlobeIcon}
          title="Hồ sơ Venezuela & Khuôn mẫu 'Thể dục cho Não bộ'"
          subtitle="Cách các học giả biến nỗi đau triệu người thành bài tập tình huống lạnh lùng"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Khi giải thích về khủng hoảng Venezuela, bài vở khuôn mẫu của đám heo Tiến sĩ sẽ diễn ra như thế này:
            </ArticleParagraph>

            {/* Academic Paper Quote Box */}
            <div className="rounded-2xl border border-blue-500/30 bg-blue-950/20 p-4 sm:p-5 space-y-2.5 relative overflow-hidden">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                <FileTextIcon className="size-3.5" /> Mẫu bài phân tích Công pháp Quốc tế tiêu chuẩn
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                Hồ sơ Venezuela: Giữa lằn ranh Can thiệp Nhân đạo (Humanitarian Intervention) và Vi phạm Chủ quyền — Một tiếp cận từ lý thuyết R2P
              </h3>
              <blockquote className="text-xs sm:text-sm text-muted-foreground italic leading-relaxed border-l-2 border-blue-500 pl-3 space-y-2">
                <p>
                  “Chào mừng quý khán thính giả quay trở lại. Hôm nay chúng ta sẽ không bàn về cảm xúc hay những tranh cãi chính trị thông thường, mà sẽ cùng nhau ‘tập thể dục cho não bộ’ để nhìn nhận sự kiện tại Venezuela dưới góc độ khoa học chính trị và công pháp quốc tế...
                </p>
                <p>
                  Liệu hành động của Hoa Kỳ có cấu thành <strong>hành vi xâm lược (Act of Aggression)</strong> theo <strong>Nghị quyết 3314 của ĐHĐ LHQ</strong>? Hay đây là sự va chạm giữa <strong>‘The Law of Recognition’</strong> và <strong>‘The Law on the Use of Force’</strong>? Việc áp dụng R2P mà không có sự ủy quyền của Hội đồng Bảo an sẽ tạo ra tiền lệ nguy hiểm cho trật tự Westphalia...”
                </p>
              </blockquote>
            </div>

            <ArticleQuote
              quote="“Đọc xong mày có cảm giác khá là sang trọng, hàn lâm học thức, dễ lọt lỗ tai, đầu óc lùng bùng nhưng … VÔ DỤNG VÃI CẢ LỒN.”"
              context="Bình luận thẳng thắn của Bocchi981"
              onCopy={() => copyText("Đọc xong mày có cảm giác khá là sang trọng, hàn lâm học thức, dễ lọt lỗ tai, đầu óc lùng bùng nhưng … VÔ DỤNG VÃI CẢ LỒN.", "quote-vodung")}
              copied={copiedKey === "quote-vodung"}
            />

            <ArticleParagraph>
              Thay vì nói về việc Maduro khiến dân bới rác kiếm ăn vì siêu lạm phát biến đồng tiền quốc gia thành giấy vụn, hay việc Mỹ nhảy vào kiểm soát mỏ dầu lớn nhất thế giới, thì nó mời gọi mày “tập thể dục cho não” — biến nỗi đau của hàng triệu người Venezuela đang vật lộn sinh tồn suốt 17 năm thành một <strong>case study lạnh lùng trên giấy</strong> cho đám sinh viên ngồi ngáp trên giảng đường.
            </ArticleParagraph>

            {/* Interactive Jargon Decoder Widget */}
            <div className="my-6 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-emerald-500 flex items-center gap-1.5">
                  <SlidersIcon className="size-4" /> Bảng đối chiếu: Ngôn từ Hàn lâm vs. Thực tế Trần trụi
                </div>
                <span className="text-xs text-muted-foreground">Nhấn để xem bóc trần bản chất</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {JARGON_DECODERS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedJargon(idx)}
                    className={cn(
                      "text-left p-4 rounded-xl border transition-all cursor-pointer",
                      selectedJargon === idx
                        ? "border-emerald-500/60 bg-emerald-500/15 shadow-md shadow-emerald-500/10"
                        : "border-border/60 bg-card/40 hover:bg-accent/40"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Badge variant="outline" className={cn("text-[10px] font-mono", item.impactColor)}>
                        {item.field}
                      </Badge>
                      {selectedJargon === idx && <CheckIcon className="size-3.5 text-emerald-400" />}
                    </div>
                    <div className="font-bold text-sm text-foreground">{item.jargon}</div>
                  </button>
                ))}
              </div>

              {/* Decoder Details Card */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedJargon}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emerald-500/30 bg-card/80 p-5 space-y-3.5"
                >
                  <div className="space-y-1">
                    <span className="text-xs font-mono text-muted-foreground uppercase">Học giả Viện hàn lâm viết:</span>
                    <p className="text-sm italic text-muted-foreground/90 bg-muted/30 p-3 rounded-lg border border-border/50">
                      “{JARGON_DECODERS[selectedJargon].academicText}”
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-mono font-bold text-emerald-500 uppercase flex items-center gap-1">
                      <FlameIcon className="size-3.5" /> Thực tế trần trụi ngoài đời:
                    </span>
                    <p className="text-sm font-semibold text-foreground bg-emerald-500/10 p-3 rounded-lg border border-emerald-500/30">
                      {JARGON_DECODERS[selectedJargon].rawReality}
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Satirical Art 2 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[4/3] max-h-[420px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-scales-justice.jpg"
                  alt="Cán cân công lý và hàng triệu người lao động"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Hình ảnh minh họa: Cán cân công lý và mâu thuẫn giai cấp — Luật pháp không viết ra cho người yếu thế.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: THẾ GIỚI VẬN HÀNH BẰNG SÚNG & TIỀN                */}
        {/* ============================================================ */}
        <ArticleSection
          id="sung-va-tien"
          badge="Phần 4: Bản chất Quyền lực"
          icon={FlameIcon}
          title="Thế giới vận hành bằng Súng & Tiền — Không phải Mực in"
          subtitle="Sức sát thương thực tế và sự vô dụng của cuốn sách luật khi đối mặt với bạo lực"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trump có thèm đọc nghị quyết 3314 trước khi cho thả lính dù xuống nóc Dinh Miraflores đâu? Maduro có quan tâm đến <em>The Law of Recognition</em> khi bảo kê ngầm cho các băng đảng ma túy (Cartel de los Soles, Cartel Sinaloa, Tren de Aragua) bằng cách nhắm mắt làm ngơ cho tệ nạn tham nhũng trong quân đội không?
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Sợ mất cái vẻ 'Trung lập Học thuật'">
              Không ai trong đám học giả dám đưa ra nhận định gai góc mang tính cá nhân như kiểu: Trump gây chiến để đánh lạc hướng khỏi vụ Epstein List ô nhục; các tập đoàn dầu khí (ExxonMobil, ConocoPhillips, Chevron) quay trở lại hút dầu giá rẻ; hay Maduro trở thành con cờ hết giá trị sử dụng. Nó dắt mày đi một vòng qua LHQ, qua Tòa án Hà Lan, rồi thả mày về đúng chỗ ban đầu: <strong>Trắng tay và Hoang mang.</strong>
            </ArticleCallout>

            <ArticleParagraph>
              Nếu một thằng ất ơ hàng xóm cầm cuốn &quot;Đạo đức kinh&quot; sang bảo mày cắt đầu trọc theo kiểu Mãn Thanh, mày sẽ đấm vỡ mồm nó hoặc gọi nó là thằng điên. Nhưng nếu thằng đó mặc bộ đồ xanh, đeo hàm sĩ quan, bên hông lủng lẳng khẩu K59, thì mày sẽ ngoan ngoãn cắt tóc, thậm chí vừa cắt vừa cảm ơn nó đã nhắc nhở.
            </ArticleParagraph>

            <ArticleCard variant="amber">
              <div className="text-sm sm:text-base font-bold text-amber-500">
                Sự khác biệt nằm ở đâu? Không nằm ở cuốn sách luật dày cộp nó cầm, mà nằm ở KHẢ NĂNG GÂY SÁT THƯƠNG của nó.
              </div>
            </ArticleCard>

            {/* Satirical Art 3 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-power-gun.jpg"
                  alt="Tranh châm biếm Pawel Kuczynski - Súng và Sách"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Tranh châm biếm Pawel Kuczynski: Khi quyền lực nằm ở nòng súng, sách luật chỉ đóng vai trò che đậy.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: KHẾ ƯỚC XÃ HỘI & CHI PHÍ BẠO LỰC                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="khe-uoc-va-bao-luc"
          badge="Phần 5: Cơ chế Thể chế"
          icon={ScaleIcon}
          title="Khế ước Xã hội & Mục đích Tiết kiệm Chi phí Bạo lực"
          subtitle="Cuốn sách luật là chiếc 'ống giảm thanh' cho khẩu súng của bộ máy cai trị"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Đám heo mặc áo Tiến sĩ, Giáo sư luật học phương Tây hay ra rả về cái gọi là <strong>&quot;Khế ước xã hội&quot; (Social Contract)</strong>. Tụi nó bảo rằng con người tự nguyện nhường bớt quyền tự do để được nhà nước bảo vệ. Nghe êm tai vãi lúa.
            </ArticleParagraph>

            <ArticleParagraph>
              Nhưng thực tế, cái &quot;khế ước&quot; đó được ký bằng mực in trên giấy, còn được <strong>bảo lãnh bằng nòng súng và nhà tù</strong>. Mày thử không ký xem? Mày thử tuyên bố &quot;tao rút khỏi khế ước này, tao không đóng thuế, tao tự lo&quot; xem? Chưa đầy 24 giờ, cái bộ máy bạo lực khổng lồ sẽ ập đến còng tay mày và tịch thu tài sản với lý do &quot;trốn thuế&quot; hoặc &quot;chống người thi hành công vụ&quot;.
            </ArticleParagraph>

            <ArticlePillarCard pillarNumber="1" title="Tại sao xã hội cần lũ heo Tiến sĩ đọc sách luật?" badgeColor="emerald">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                Là để TIẾT KIỆM CHI PHÍ BẠO LỰC.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Nếu ngày nào kẻ cai trị cũng phải vác súng dí vào đầu từng người dân bắt họ làm việc, chi phí quản lý sẽ cực cao, và rủi ro bạo loạn rất lớn vì con người bị dồn vào chân tường sẽ làm liều. Súng đạn tốn tiền mua, lính tráng tốn tiền nuôi. Vậy nên tụi nó đẻ ra một lớp đệm ở giữa: <strong>Luật pháp và Đạo đức</strong>.
              </ArticleParagraph>
            </ArticlePillarCard>

            <ArticleCallout variant="neutral" icon={LockIcon} title="Ống giảm thanh cho khẩu súng">
              <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-sm">
                <li>Biến hành động <strong>&quot;cướp bóc&quot;</strong> thành <strong>&quot;thu thuế&quot;</strong>.</li>
                <li>Biến hành động <strong>&quot;bắt cóc&quot;</strong> thành <strong>&quot;tạm giam&quot;</strong>.</li>
                <li>Biến hành động <strong>&quot;giết người&quot;</strong> thành <strong>&quot;tử hình&quot;</strong>.</li>
              </ul>
              <p className="mt-2 text-xs sm:text-sm text-muted-foreground">
                Khi có cuốn sách luật che chắn, thằng cầm súng cảm thấy mình đang thực thi công lý, còn kẻ bị chĩa súng lại cảm thấy mình có tội. Đỉnh cao của hệ thống này là khiến bầy cừu <strong>Tự Kiểm Duyệt (Self-Censorship)</strong>.
              </p>
            </ArticleCallout>

            {/* Satirical Art 4 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-square max-h-[400px] w-full mx-auto overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-guard-contract.jpg"
                  alt="Guard by Pawel Kuczynski - Khế ước và kẻ canh gác"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Tác phẩm &quot;Guard&quot; của Pawel Kuczynski: Người gác cổng và ranh giới vô hình của các định chế.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: BỆNH ĐEM ĐÍT LỘN NGƯỢC LÊN ĐẦU                    */}
        {/* ============================================================ */}
        <ArticleSection
          id="nguy-bien-tham-quyen"
          badge="Phần 6: Lỗi Ngụy biện"
          icon={AlertTriangleIcon}
          title="Bệnh 'Đem đít lộn ngược lên đầu' & Argument from Authority"
          subtitle="Bạo lực đẻ ra Trật tự, Luật pháp chỉ là biên bản nghiệm thu của bạo lực"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Cái việc đem lý lẽ từ trong sách rao giảng chẳng khác nào <strong>đem đít lộn ngược lên đầu</strong>. Nó là căn bệnh điển hình của bọn khoác áo Tiến sĩ tư duy theo kiểu <strong>Argument from Authority</strong> (Lỗi ngụy biện dựa vào thẩm quyền):
            </ArticleParagraph>

            <ArticleCallout variant="warning" icon={QuoteIcon} title="Ngụy biện Thẩm quyền">
              “Điều này đúng không phải vì nó hợp lý, thực tế, hay vì tiền chảy về túi ai, mà là vì <em>Tòa án Công lý Quốc tế (ICJ), Nghị quyết 3314 của Đại hội đồng LHQ</em> đã nói thế.”
            </ArticleCallout>

            <ArticleCard variant="red" className="space-y-3">
              <div className="text-sm sm:text-base font-bold text-rose-500">Sự thật trần trụi:</div>
              <div className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">
                Tụi nó tin &quot;Luật pháp đẻ ra Trật tự&quot;. Trong khi thực tế: BẠO LỰC ĐẺ RA TRẬT TỰ, và Luật pháp được viết ra sau đó để hợp thức hóa cái trật tự ấy.
              </div>
              <ArticleParagraph className="text-sm sm:text-base text-muted-foreground">
                Nhìn lên quả địa cầu: Những đường biên giới chia cắt các quốc gia không được vẽ bởi các luật sư cầm bút chì trong phòng máy lạnh. Nó được vẽ bằng máu, dừng lại ở đúng chỗ những chiếc xe tăng hết xăng hoặc chỗ xác lính chất cao không vượt qua được nữa. Sau khi tiếng súng ngưng hẳn, kẻ thắng cuộc mới ngồi xuống lấy giấy bút vẽ lại đường biên đó và gọi là &quot;Hiệp ước biên giới&quot;.
              </ArticleParagraph>
            </ArticleCard>

            {/* Satirical Art 5 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[16/11] max-h-[380px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-satire-violence.jpg"
                  alt="Tranh châm biếm bạo lực đẻ ra trật tự"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Tranh châm biếm Pawel Kuczynski: Trật tự xã hội và cái gốc rễ của sức mạnh bạo lực.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: BẪY COMPLEXITY & THẦN CHÚ HỌC THUẬT               */}
        {/* ============================================================ */}
        <ArticleSection
          id="bay-complexity"
          badge="Phần 7: Tâm lý Đám đông"
          icon={LayersIcon}
          title="Bẫy Complexity — Khi sự Phức tạp biến thành Thần chú"
          subtitle="Càng khó hiểu, bầy cừu càng vững tin và bám đuôi con heo để được khai sáng"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Đối với bầy cừu vốn chỉ quan tâm cỏ và nước sạch, những từ ngữ học thuật đao to búa lớn kia giống như <strong>Thần chú tiếng Phạn</strong>:
            </ArticleParagraph>

            <ArticleQuote
              quote="“Nó nói cái gì mình đéo hiểu, chắc là nó thông minh hơn mình, chắc là nó nhìn thấy cái gì mình không thấy.”"
              context="Tâm lý bầy cừu trước Thẩm quyền"
              onCopy={() => copyText("Nó nói cái gì mình đéo hiểu, chắc là nó thông minh hơn mình, chắc là nó nhìn thấy cái gì mình không thấy.", "quote-cuu")}
              copied={copiedKey === "quote-cuu"}
            />

            <ArticleParagraph>
              Lúc này <strong>sự phức tạp (Complexity)</strong> trở thành thước đo của chân lý. Càng khó hiểu đến mấy, cừu càng vững tin đến đấy. Con heo trên cương vị PhD đã dựng nên một hàng rào vô hình, khiến mày trở nên nhỏ bé, tự ti và buộc phải bám đuôi con heo để được &quot;khai sáng&quot;.
            </ArticleParagraph>

            <ArticleCallout variant="info" icon={HelpCircleIcon} title="Bản năng sinh tồn bị tước đoạt">
              Khi Sói (chiến tranh, lạm phát, cướp bóc) nhe răng ra, phản xạ tự nhiên của cừu là chạy. Nhưng con Heo sẽ trấn an: <em>&quot;Các em đừng sợ, theo Công pháp quốc tế điều X khoản Y, Sói không được phép cắn chúng ta...&quot;</em>. Cừu yên tâm gặm cỏ tiếp. <strong>Và BÙM.</strong> Sói lao vào cắn cổ. Con heo chết đầu tiên vì béo nhất, nhưng cả bầy cừu chết theo vì mất thời gian vàng để thoát thân.
            </ArticleCallout>

            {/* Meme / Complexity Image */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[3/4] max-h-[480px] w-full mx-auto overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-complexity-trap.png"
                  alt="Complexity Trap Diagram"
                  fill
                  className="object-contain bg-zinc-950/70"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bẫy sự phức tạp: Khi ngôn từ hàn lâm trở thành màn sương che mắt thực tế.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: MA TRẬN 3 CÂU HỎI CUI BONO?                       */}
        {/* ============================================================ */}
        <ArticleSection
          id="bo-loc-cui-bono"
          badge="Phần 8: Bộ lọc Tư duy"
          icon={SearchIcon}
          title="Ma trận 3 Câu hỏi 'Cui Bono?' — Bóc trần Logic Lợi ích"
          subtitle="Nhìn vào mục đích, động cơ và dòng tiền thay vì những lời hoa mỹ"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Khi một quan chức ban hành một đạo luật mới (cấm xe máy, đổi thẻ căn cước, quy hoạch đất đai), thằng Cừu sẽ đọc báo và gật gù: <em>“À, nhà nước muốn giảm kẹt xe, muốn hiện đại hóa”</em>. Còn một cái đầu tỉnh táo phải đặt ngay 3 câu hỏi:
            </ArticleParagraph>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ArticlePillarCard pillarNumber="1" title="Cui Bono? (Ai có lợi?)" badgeColor="emerald">
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Thằng nào trúng thầu dự án này? Lô đất của ai sẽ tăng giá sau quy hoạch? Sân sau của ai độc quyền bán phôi thẻ?
                </p>
              </ArticlePillarCard>
              <ArticlePillarCard pillarNumber="2" title="Dòng tiền chảy về đâu?" badgeColor="blue">
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Tiền phạt đi về ngân sách hay đi vào quỹ riêng? Tiền thuế bảo vệ môi trường thực chất được chi cho mục đích gì?
                </p>
              </ArticlePillarCard>
              <ArticlePillarCard pillarNumber="3" title="Tại sao là lúc này?" badgeColor="amber">
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Có phải để đánh lạc hướng dư luận khỏi vụ việc to hơn? Hay là phe cánh này đang chuẩn bị triệt hạ phe cánh kia?
                </p>
              </ArticlePillarCard>
            </div>

            {/* Interactive Policy Simulator */}
            <div className="my-6 space-y-3">
              <div className="text-sm font-bold text-emerald-500 flex items-center gap-1.5">
                <ActivityIcon className="size-4" /> Mô phỏng thực nghiệm: Áp dụng 3 câu hỏi vào chính sách thực tế
              </div>

              <div className="flex flex-wrap gap-2">
                {CUI_BONO_CASES.map((item, idx) => (
                  <Button
                    key={idx}
                    variant={selectedCuiBono === idx ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCuiBono(idx)}
                    className={cn(
                      "rounded-full text-xs cursor-pointer",
                      selectedCuiBono === idx && "bg-emerald-600 hover:bg-emerald-500 text-white"
                    )}
                  >
                    Case {idx + 1}: {item.policy.split("&")[0]}
                  </Button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedCuiBono}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emerald-500/30 bg-card/70 p-5 space-y-4 shadow-sm"
                >
                  <div className="font-bold text-base text-foreground flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-emerald-500" />
                    {CUI_BONO_CASES[selectedCuiBono].policy}
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-mono text-muted-foreground uppercase">Góc nhìn bầy Cừu (Tin vào truyền thông):</span>
                    <p className="text-xs sm:text-sm text-muted-foreground italic bg-muted/40 p-2.5 rounded-lg border border-border/40">
                      {CUI_BONO_CASES[selectedCuiBono].sheepPerspective}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                    <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-1">
                      <div className="text-xs font-bold text-emerald-500">1. Cui Bono (Ai lợi)?</div>
                      <div className="text-xs text-foreground/90">{CUI_BONO_CASES[selectedCuiBono].cuiBono}</div>
                    </div>
                    <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-1">
                      <div className="text-xs font-bold text-blue-400">2. Dòng tiền về đâu?</div>
                      <div className="text-xs text-foreground/90">{CUI_BONO_CASES[selectedCuiBono].cashFlow}</div>
                    </div>
                    <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
                      <div className="text-xs font-bold text-amber-400">3. Tại sao lúc này?</div>
                      <div className="text-xs text-foreground/90">{CUI_BONO_CASES[selectedCuiBono].whyNow}</div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Satirical Art 6 */}
            <div className="my-6 space-y-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/chu-heo-carrot-illusion.jpg"
                  alt="Ảo ảnh củ cà rốt và vặt lông cừu"
                  fill
                  className="object-cover"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Tranh Pawel Kuczynski: Củ cà rốt treo trước mũi — Ảo ảnh kéo dài để duy trì guồng máy vặt lông.
              </p>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: HÒA NHẬP NHƯNG KHÔNG HÒA TAN                      */}
        {/* ============================================================ */}
        <ArticleSection
          id="hoa-nhap-khong-hoa-tan"
          badge="Phần 9: Chiến lược Sinh tồn"
          icon={ShieldCheckIcon}
          title="Hòa nhập nhưng không Hòa tan — Sự Thận trọng của Kẻ Săn Mồi"
          subtitle="Cách sống khôn ngoan nhất trong một thế giới đầy cạm bẫy và bạo lực ngầm"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Đó là cách sống thực tế nhất thay vì chỉ biết ra giữa chợ đứng gào lên <em>&quot;Luật pháp là dối trá!&quot;</em>. Làm thế chỉ tổ ăn đạn lạc. Cách sống khôn ngoan nhất là: <strong>HÒA NHẬP NHƯNG KHÔNG HÒA TAN.</strong>
            </ArticleParagraph>

            <ArticleCallout variant="success" icon={CheckIcon} title="3 Nguyên tắc 'Hòa nhập không hòa tan'">
              <ol className="list-decimal list-inside space-y-2 text-sm sm:text-base">
                <li>
                  <strong>Ngoài mặt đóng vai công dân tốt:</strong> Vẫn gật đầu dạ vâng trước kẻ cầm súng; vẫn dùng những từ ngữ văn minh khi cần để giao tiếp với lũ heo tiến sĩ, tránh để chúng nghĩ mình là mối đe dọa.
                </li>
                <li>
                  <strong>Luôn giữ đầu óc tỉnh táo:</strong> Biết khi nào chúng nó đang diễn, khi nào đang lùa gà; không bao giờ dốc hết vốn liếng niềm tin vào bất kỳ cái “bánh vẽ” nào.
                </li>
                <li>
                  <strong>Tích lũy nguồn lực thật:</strong> Tiền mặt, Vàng vật chất, Kiến thức thực chiến, Sức khỏe và Mối quan hệ chất lượng. Khi biến cố xảy ra (sói đến), trong khi bầy cừu chờ giải cứu thì mày đã có phương án B, phương án C để tẩu thoát.
                </li>
              </ol>
            </ArticleCallout>

            {/* Interactive 3 Personas Explorer */}
            <div className="my-6 space-y-3">
              <div className="text-sm font-bold text-emerald-500 flex items-center gap-1.5">
                <UsersIcon className="size-4" /> Khám phá 3 vị thế đối diện với Luật pháp & Quyền lực
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PERSONAS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPersona(idx)}
                    className={cn(
                      "p-3.5 rounded-xl border text-left transition-all cursor-pointer",
                      selectedPersona === idx
                        ? "border-emerald-500/60 bg-emerald-500/15 shadow-sm"
                        : "border-border/60 bg-card/40 hover:bg-accent/40"
                    )}
                  >
                    <div className="text-xl mb-1">{p.icon}</div>
                    <div className="font-bold text-sm text-foreground">{p.title}</div>
                    <div className="text-xs text-muted-foreground">{p.tag}</div>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedPersona}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emerald-500/30 bg-card/80 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-base font-bold text-foreground">
                      {PERSONAS[selectedPersona].icon} {PERSONAS[selectedPersona].title}
                    </div>
                    <Badge variant="outline" className="text-xs font-mono text-emerald-400 border-emerald-500/30">
                      {PERSONAS[selectedPersona].subtitle}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground/90 leading-relaxed">
                    <strong>Đặc trưng hành vi:</strong> {PERSONAS[selectedPersona].behavior}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    <strong>Điểm chí mạng:</strong> {PERSONAS[selectedPersona].fatalFlaw}
                  </p>
                  <blockquote className="text-xs sm:text-sm italic text-emerald-600 dark:text-emerald-300 border-l-2 border-emerald-500 pl-3 py-1 bg-emerald-500/5 rounded-r">
                    {PERSONAS[selectedPersona].quote}
                  </blockquote>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 10: THUỐC GIẢI ĐỘC & KHẢO SÁT CỘNG ĐỒNG             */}
        {/* ============================================================ */}
        <ArticleSection
          id="thuoc-giai-doc-khao-sat"
          badge="Phần 10: Tương tác"
          icon={RadioIcon}
          title="Thuốc Giải Độc & Khảo sát Độc giả VietTalk"
          subtitle="Viết cho những người tìm kiếm sự thật, không viết cho những kẻ nghiện thuốc mê"
          themeColor="emerald"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Còn đối với đám heo sẽ lao vào bài này bảo tao là “vô học”, “phản trí thức”? Tao viết cho những người đang tìm kiếm <strong>Thuốc Giải Độc</strong>, chứ không viết cho những kẻ nghiện thuốc mê.
            </ArticleParagraph>

            <ArticleQuote
              quote="“Cứ để mặc xác chúng nó trở thành miếng ngon béo bở nhất khi tai họa ập đến trong khi đó tao và mày cùng chạy trước và nhìn cái lũ bị chính những lời mình rao giảng phản bội trong bất lực trước nòng khói thuốc súng.”"
              context="Lời kết bài viết"
              onCopy={() => copyText("Cứ để mặc xác chúng nó trở thành miếng ngon béo bở nhất khi tai họa ập đến trong khi đó tao và mày cùng chạy trước và nhìn cái lũ bị chính những lời mình rao giảng phản bội trong bất lực trước nòng khói thuốc súng.", "quote-loiket")}
              copied={copiedKey === "quote-loiket"}
            />

            <ArticleParagraph className="font-mono text-xs sm:text-sm text-muted-foreground">
              P/s: Có muốn tao công khai ví USDT để tụi mày donate không? Nếu có thì bình chọn bên dưới để tao cân nhắc làm.
            </ArticleParagraph>

            {/* Interactive Substack Polls */}
            <div className="my-6 space-y-6 pt-2">
              {/* Poll 1 */}
              <div className="rounded-2xl border border-emerald-500/30 bg-card/70 p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-500">
                    <VoteIcon className="size-4.5" />
                    Khảo sát 1: Bao nhiêu thằng ở đây biết dùng ví Crypto?
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">
                    {poll1Total} lượt bình chọn
                  </Badge>
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: "Có sẵn USDT trong ví", votes: poll1Votes[0] },
                    { label: "Có tiền trên Binance", votes: poll1Votes[1] },
                    { label: "Muốn làm nhưng mù công nghệ", votes: poll1Votes[2] },
                    { label: "Phiền quá, tao đọc chùa tiếp đây", votes: poll1Votes[3] },
                  ].map((opt, idx) => {
                    const pct = Math.round((opt.votes / poll1Total) * 100);
                    const isSelected = poll1Vote === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleVotePoll1(idx)}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border relative overflow-hidden transition-all cursor-pointer",
                          isSelected
                            ? "border-emerald-500 bg-emerald-500/15"
                            : "border-border/60 bg-card/40 hover:bg-accent/40"
                        )}
                      >
                        {/* Progress bar background */}
                        <div
                          className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between text-xs sm:text-sm font-medium">
                          <span className="flex items-center gap-2">
                            {isSelected && <CheckIcon className="size-3.5 text-emerald-500 shrink-0" />}
                            {opt.label}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground shrink-0 ml-2">
                            {pct}% ({opt.votes})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {poll1Vote !== null && (
                  <div className="text-xs text-emerald-500 font-mono">
                    ✓ Cảm ơn bạn đã bình chọn! Ý kiến của bạn đã được ghi nhận.
                  </div>
                )}
              </div>

              {/* Poll 2 */}
              <div className="rounded-2xl border border-emerald-500/30 bg-card/70 p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-500">
                    <VoteIcon className="size-4.5" />
                    Khảo sát 2: Nếu tao quăng cái địa chỉ ví Crypto lên thì mày sẽ làm gì?
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">
                    {poll2Total} lượt bình chọn
                  </Badge>
                </div>

                <div className="space-y-2.5">
                  {[
                    { label: "Shut up and take my money", votes: poll2Votes[0] },
                    { label: "Mời ly cà phê (5-10$)", votes: poll2Votes[1] },
                    { label: "Đọc chùa muôn năm", votes: poll2Votes[2] },
                    { label: "Viết hay hơn đi rồi tính", votes: poll2Votes[3] },
                  ].map((opt, idx) => {
                    const pct = Math.round((opt.votes / poll2Total) * 100);
                    const isSelected = poll2Vote === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleVotePoll2(idx)}
                        className={cn(
                          "w-full text-left p-3 rounded-xl border relative overflow-hidden transition-all cursor-pointer",
                          isSelected
                            ? "border-emerald-500 bg-emerald-500/15"
                            : "border-border/60 bg-card/40 hover:bg-accent/40"
                        )}
                      >
                        {/* Progress bar background */}
                        <div
                          className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between text-xs sm:text-sm font-medium">
                          <span className="flex items-center gap-2">
                            {isSelected && <CheckIcon className="size-3.5 text-emerald-500 shrink-0" />}
                            {opt.label}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground shrink-0 ml-2">
                            {pct}% ({opt.votes})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {poll2Vote !== null && (
                  <div className="text-xs text-emerald-500 font-mono">
                    ✓ Cảm ơn bạn đã bình chọn! Ý kiến của bạn đã được ghi nhận.
                  </div>
                )}
              </div>
            </div>

            {/* Final Key Takeaways Card */}
            <ArticleCard variant="emerald" className="space-y-3 mt-6">
              <div className="flex items-center gap-2 font-bold text-base text-emerald-500">
                <ShieldCheckIcon className="size-5" />
                5 Nguyên Tắc Vàng của Kẻ Săn Mồi Thận Trọng
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500 shrink-0">1.</span>
                  <span><strong>Không bao giờ tắt phản biện:</strong> Bằng cấp, học hàm, comple cà vạt chỉ chứng minh khả năng thi cử và viết lách trong viện hàn lâm, không chứng minh đạo đức hay khả năng đối phó với sói.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500 shrink-0">2.</span>
                  <span><strong>Nhìn vào Súng & Tiền:</strong> Mọi bộ luật, khế ước xã hội đều được bảo lãnh bằng năng lực sát thương và cưỡng chế. Đừng nhầm lẫn giữa &quot;lớp phấn son đạo đức&quot; và &quot;bộ máy bạo lực thực tế&quot;.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500 shrink-0">3.</span>
                  <span><strong>Luôn hỏi 3 câu Cui Bono:</strong> Ai hưởng lợi? Dòng tiền chảy về đâu? Tại sao lại ban hành vào lúc này?</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500 shrink-0">4.</span>
                  <span><strong>Hòa nhập nhưng không hòa tan:</strong> Tuân thủ luật vì tính toán rủi ro/lợi ích kinh doanh, không phải vì ngây thơ tin vào lời hoa mỹ. Giữ mình an toàn và vô hại trước mắt kẻ cầm quyền.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-500 shrink-0">5.</span>
                  <span><strong>Tích lũy tài sản phòng vệ:</strong> Vàng, Tiền mặt, Sức khỏe, Kỹ năng thực chiến và Phương án B & C trước khi biến cố xảy đến.</span>
                </li>
              </ul>
            </ArticleCard>

            {/* Author and Source Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-6">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (12/01/2026)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/chu-heo-chan-cuu"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white font-semibold hover:bg-emerald-600 transition-colors shadow-2xs"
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
