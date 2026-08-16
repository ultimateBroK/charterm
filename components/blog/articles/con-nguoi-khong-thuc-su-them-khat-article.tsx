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
  CompassIcon,
  EyeIcon,
  LockIcon,
  LayersIcon,
  UsersIcon,
  AlertTriangleIcon,
  BrainIcon,
  ActivityIcon,
  HistoryIcon,
  GlobeIcon,
  RadioIcon,
  ZapIcon,
  CheckCircle2Icon,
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
import { EvilRegimeCollapseChart } from "../diagrams/evil-charts/evil-regime-collapse-chart";
import { EvilDemocraticTransitionChart } from "../diagrams/evil-charts/evil-democratic-transition-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "khoi-nguon-quyen-luc", label: "Quyền Lực Kéo Lên Từ Đáy", icon: SparklesIcon, cat: "Khởi nguồn" },
  { id: "dai-phan-quan-dostoevsky", label: "Huyền Thoại Đại Phán Quan", icon: BookOpenIcon, cat: "Triết học" },
  { id: "nhu-cau-nguoi-cam-den", label: "Ảo Giác 'Người Cầm Đèn'", icon: EyeIcon, cat: "Tâm lý" },
  { id: "plato-va-muon-gio-be-mang", label: "Plato & Chiêu 'Mượn Gió Bẻ Măng'", icon: FlameIcon, cat: "Thao túng" },
  { id: "3-tru-cot-sup-do", label: "Khi Nào Khối U Độc Tài Chết?", icon: LayersIcon, cat: "Cơ chế" },
  { id: "khoang-trong-quyen-luc", label: "Khoảng Trống Quyền Lực & Vòng Lặp", icon: ActivityIcon, cat: "Hệ quả" },
  { id: "2-case-study-thanh-cong", label: "2 Lối Thoát Hiếm Hoi: Tây Ban Nha & Hàn Quốc", icon: CompassIcon, cat: "Giải pháp" },
  { id: "khao-sat-va-ket-luan", label: "Khảo Sát Cộng Đồng & Bài Học", icon: ShieldCheckIcon, cat: "Tổng kết" },
];

/* ------------------------------------------------------------------ */
/* 3 Temptations of the Grand Inquisitor                              */
/* ------------------------------------------------------------------ */

const GRAND_INQUISITOR_TEMPTATIONS = [
  {
    id: "miracle",
    num: "1",
    name: "Phép Màu (Miracle)",
    sub: "Biến đá thành bánh mì",
    quote: "“Hãy cho họ bánh mì, rồi nhân loại sẽ chạy theo ngài như một đàn cừu.”",
    desc: "Người ta thà làm nô lệ ngoan ngoãn cho kẻ cho họ ăn, còn hơn là được tự do lựa chọn mà phải chịu cảnh chết đói. Nhu cầu no bụng dập tắt mọi khát khao phẩm giá.",
    theme: "border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-400",
  },
  {
    id: "mystery",
    num: "2",
    name: "Điều Bí Ẩn (Mystery)",
    sub: "Gieo mình từ nóc đền thờ",
    quote: "“Con người cần những điều bí ẩn siêu nhiên để củng cố đức tin, chứ không cần một sự lựa chọn tự do.”",
    desc: "Đám đông không muốn đối diện với sự mông lung của hiện thực; họ cần một giáo điều thần bí hoặc một kịch bản số phận được vẽ sẵn để tôn thờ vô điều kiện.",
    theme: "border-purple-200 bg-purple-50/80 text-purple-950 dark:border-purple-500/30 dark:bg-purple-950/20 dark:text-purple-400",
  },
  {
    id: "authority",
    num: "3",
    name: "Uy Quyền (Authority)",
    sub: "Quỳ lạy để nhận lấy các vương quốc trần gian",
    quote: "“Một quyền lực tuyệt đối trên toàn thế giới để tất cả cùng quy phục và xóa bỏ sự lựa chọn.”",
    desc: "Thứ nhân loại khao khát nhất là xóa bỏ hoàn toàn gánh nặng phải tự quyết định. Tòa án Dị giáo lấy đi tự do để ban cho họ hạnh phúc yếu đuối của những đứa trẻ được chăn dắt.",
    theme: "border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-400",
  },
];

/* ------------------------------------------------------------------ */
/* 3 Psychological Functions of the "Lantern Bearer"                  */
/* ------------------------------------------------------------------ */

const LANTERN_FUNCTIONS = [
  {
    title: "1. Đơn giản hóa thế giới",
    desc: "Mọi sự phức tạp, đa chiều của kinh tế, địa chính trị và xã hội bỗng chốc được thu nhỏ thành một cuộc chiến nhị phân thô sơ giữa 'Chúng ta' (thiện) và 'Bọn chúng' (ác).",
  },
  {
    title: "2. Xóa bỏ trách nhiệm cá nhân",
    desc: "Người dân không cần phải suy nghĩ, tự vấn lương tâm hay chịu trách nhiệm cho số phận mình nữa. Việc duy nhất của họ là nhắm mắt tin tưởng và tuyệt đối tuân phục mệnh lệnh.",
  },
  {
    title: "3. Mang lại cảm giác thuộc về",
    desc: "Họ thoát khỏi nỗi cô đơn hiện sinh, trở thành một tế bào trong dòng thác phong trào vĩ đại, một đội quân chính nghĩa đi theo ngọn cờ của Đấng cứu thế.",
  },
];

/* ------------------------------------------------------------------ */
/* 3 Pillars of Authoritarian Collapse Data                           */
/* ------------------------------------------------------------------ */

const THREE_PILLARS_COLLAPSE = [
  {
    num: "1",
    title: "Trụ Cột 1: Người Dân Ngừng Sợ",
    subtitle: "Khi liều thuốc giảm đau bị quá liều và ngưỡng chịu đựng bị phá vỡ",
    detail: "Nỗi sợ là chất keo dính xã hội độc tài. Nhưng khi cái bụng đói meo, đồng tiền mất giá, con cái không có thuốc chữa và hai hiện thực song song (TV ca ngợi vs đời sống địa ngục) va chạm nhau, người dân nhận ra: 'Tao không còn gì để mất và tao không đơn độc'. Chế độ rơi vào thế lưỡng nan: Đàn áp quá mạnh tạo thánh tử đạo; đàn áp không đủ mạnh làm bộc lộ sự yếu đuối.",
    color: "border-purple-200/90 bg-purple-50/60 text-foreground dark:border-purple-500/30 dark:bg-purple-950/20 dark:text-purple-400",
  },
  {
    num: "2",
    title: "Trụ Cột 2: Đám Cầm Súng Ngừng Tin",
    subtitle: "Điểm bùng phát biến cuộc biểu tình thành cách mạng",
    detail: "Tại sao lính buông súng, công an quay lưng? 1. Vì tiền: Ngân khố vỡ nợ không còn trả nổi lương bổng. 2. Vì niềm tin biến mất: Sĩ quan tham nhũng bỏ chạy, lính từ chối bắn vào đồng bào quê nhà (như VNCH 1975 trong 'Tháng Ba gãy súng'). 3. Kẻ cầm đầu mới: Một vị tướng làm đảo chính hoặc quay súng về phe nhân dân (như Ceaușescu ở Romania 1989).",
    color: "border-rose-200/90 bg-rose-50/60 text-foreground dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-400",
  },
  {
    num: "3",
    title: "Trụ Cột 3: Bệ Đỡ Ngoại Bang Rút Lui",
    subtitle: "Không chế độ nào tồn tại nếu bị cô lập hoàn toàn khỏi bảo trợ quốc tế",
    detail: "Độc tài luôn cần một siêu cường bảo kê vũ khí, ngoại giao và tiền bạc (Liên Xô với Đông Âu, Mỹ với Nam Mỹ/Ngô Đình Diệm/Shah Iran). Khi bên bảo trợ kiệt quệ tài chính hoặc thấy chi phí quá đắt đỏ, họ rút ống thở. Tín hiệu phát đi rõ ràng: 'Con tàu đang chìm, hãy nhảy đi!'",
    color: "border-blue-200/90 bg-blue-50/60 text-foreground dark:border-blue-500/30 dark:bg-blue-950/20 dark:text-blue-400",
  },
];

/* ------------------------------------------------------------------ */
/* 2 Case Studies of Successful Democratic Transitions                */
/* ------------------------------------------------------------------ */

const SUCCESS_CASE_STUDIES = [
  {
    id: "spain",
    country: "🇪🇸 Tây Ban Nha",
    title: "Cái Chết Của Bạo Chúa Franco & Con Ngựa Thành Troy (1975)",
    points: [
      "Di chúc sai lầm của Franco: Trao quyền cho Vua Juan Carlos I vì tưởng ông là bù nhìn ngoan ngoãn; nhưng nhà vua đã dùng chính uy quyền được trao để tháo dỡ toàn bộ chế độ.",
      "Tầng lớp trung lưu trỗi dậy: 'Phép màu kinh tế' tạo ra thế hệ thành thị có học thức, khao khát dân chủ nhưng đòi hỏi chuyển đổi ôn hòa vì sợ tái diễn nội chiến.",
      "Mặc cả của giới tinh hoa: Ký kết 'Hiệp ước Lãng quên' (Pact of Forgetting) chấp nhận ân xá để tránh vòng xoáy hận thù trả đũa.",
      "Củ cà rốt Cộng đồng châu Âu: Tấm vé gia nhập EEC/EU buộc Tây Ban Nha phải duy trì nền dân chủ ổn định nếu không muốn bị cô lập.",
    ],
  },
  {
    id: "korea",
    country: "🇰🇷 Hàn Quốc",
    title: "Khi Con Rồng Kinh Tế Đòi Hỏi Linh Hồn Dân Chủ (1987)",
    points: [
      "Mâu thuẫn nội tại của phát triển: Nền kinh tế công nghệ cao cần lực lượng lao động có học thức — mà người có tri thức thì không chấp nhận bị chăn dắt như cừu.",
      "Xã hội dân sự kiên cường: Phong trào sinh viên, công đoàn và tổ chức nhà thờ bền bỉ phản kháng sau thảm sát Gwangju 1980.",
      "Giới hạn của bạo lực: Phong trào Dân chủ Tháng Sáu 1987 đẩy Chun Doo-hwan vào thế kẹt: Hoặc tạo Thiên An Môn thứ hai phá hủy kinh tế trước Olympic Seoul 1988, hoặc nhượng bộ.",
      "Nội bộ rạn nứt: Roh Tae-woo bất ngờ 'phản thùng' chấp nhận bầu cử trực tiếp để tự bảo tồn; Mỹ gia tăng áp lực ngoại giao ngăn chặn đàn áp đẫm máu.",
    ],
  },
];

export function ConNguoiKhongThucSuThemKhatArticle() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  // Active Temptation in Grand Inquisitor
  const [activeTemptation, setActiveTemptation] = useState<string>("miracle");

  // Active Case Study Tab
  const [activeCase, setActiveCase] = useState<string>("spain");

  // Interactive Poll 1
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([2410, 480, 790]);

  // Interactive Poll 2
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Counts, setPoll2Counts] = useState<number[]>([1950, 390, 1020]);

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
      themeColor="purple"
      topicLabel="Triết học Chính trị & Tâm lý Học Đám đông"
      readTime="18 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & PRIMARY QUOTE                                  */}
        {/* ============================================================ */}
        <motion.div
          id="khoi-nguon-quyen-luc"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-purple-200/90 bg-gradient-to-br from-purple-50/90 via-card to-purple-50/40 dark:border-purple-500/30 dark:from-purple-950/40 dark:via-card/80 dark:to-card/90 p-5 sm:p-7 shadow-xs dark:shadow-md backdrop-blur-xl"
        >
          <QuoteIcon className="absolute right-3 bottom-3 size-32 text-purple-500/10 dark:text-purple-400/10 pointer-events-none" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-purple-700 dark:text-purple-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse text-purple-600 dark:text-purple-400" />
              Tâm Lý Học Quyền Lực & Khảo Luận Hiện Sinh
            </div>
            <Link
              href="https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 hover:text-purple-900 dark:text-purple-400 dark:hover:text-purple-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Bài viết gốc trên VietTalk Substack
            </Link>
          </div>

          <p className="mt-4 text-base sm:text-lg md:text-xl font-serif italic text-foreground font-medium leading-relaxed">
            “Con người không thực sự thèm khát tự do, mà muốn được cai trị. Vì tự do đi kèm với gánh nặng của trách nhiệm khủng khiếp và bắt buộc phải tự quyết giữa vô vàn lựa chọn mà chỉ cần sai một cái là rớt xuống vực sâu.”
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between border-t border-purple-200 dark:border-purple-500/20 pt-3.5 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-purple-700 dark:text-purple-400">Tác giả: Bocchi981 • Diễn đàn r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 2 Tháng 7, 2025</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: QUYỀN LỰC KÉO LÊN TỪ ĐÁY                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="khoi-nguon-quyen-luc"
          badge="Phần 1: Nghịch lý Quyền lực"
          icon={SparklesIcon}
          title="1. Quyền Lực Độc Tài: Được Kéo Lên Từ Dưới Đáy Xã Hội"
          subtitle="Tại sao đám đông lại tự nguyện trải thảm đỏ đón bạo chúa bước lên ngai vàng?"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Người ta nói rất nhiều về các chế độ độc tài từ Phát xít Đức, Liên Xô, Mao Trạch Đông cho đến Marcos, Franco hay Pinochet... Ai cũng thừa nhận đó là những cỗ máy khốn nạn nhất, vùi dập nhân phẩm con người dưới họng súng để một nhóm cầm quyền chia chác trên mồ hôi và nước mắt của dân tộc.
            </ArticleParagraph>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Câu hỏi nhức nhối">
              Nhưng làm sao bọn chúng leo được tới đỉnh cao quyền lực mà không bị hất cẳng dù cái sai rành rành trước mắt? Hàng vạn sĩ quan quân đội, công an, cảnh sát cho đến những kẻ cận kề mỗi ngày — tại sao họ không đứng lên lật đổ cỗ máy đó đi?
            </ArticleCallout>

            <ArticleParagraph>
              Đáp án trần trụi: <strong>Quyền lực độc tài không chỉ được áp đặt từ trên xuống, mà nó được kéo lên từ dưới đáy.</strong> Nó là một nhu cầu, một cơn khát của chính đám đông khi họ đã quá mệt mỏi, hoang mang và tuyệt vọng trước sự hỗn loạn. Một kẻ dân túy xuất hiện cung cấp liều thuốc cho nỗi sợ hãi, và đám đông mất phương hướng lập tức tìm thấy chỗ dựa dẫm.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/cover.png"
              alt="Con người không thực sự thèm khát tự do"
              caption="Hình 1: Chiếc lồng tự nguyện — Khi sự tự do biến thành gánh nặng quá sức chịu đựng."
              priority
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: ĐẠI PHÁN QUAN DOSTOEVSKY                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="dai-phan-quan-dostoevsky"
          badge="Phần 2: Tuyệt tác Văn học"
          icon={BookOpenIcon}
          title="2. Huyền Thoại Đại Phán Quan (Anh Em Nhà Karamazov)"
          subtitle="Dostoevsky và 3 cám dỗ trói buộc lương tâm nhân loại vĩnh viễn"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong kiệt tác <em>Anh em nhà Karamazov</em> của đại văn hào Dostoevsky (Quyển V: &ldquo;Đại Phán Quan&rdquo;), khi Chúa Jesus trở lại trần gian, tên Đại Phán Quan già nua đã bắt giam Chúa vào ngục tối và đưa ra một lập luận sắt đá: <strong>Tự do lựa chọn giữa thiện và ác là một gánh nặng vượt quá sức chịu đựng của con người.</strong>
            </ArticleParagraph>

            {/* Interactive 3 Temptations Explorer */}
            <div className="my-6 rounded-2xl border border-purple-200/90 dark:border-purple-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400 uppercase flex items-center gap-2">
                  <BrainIcon className="size-4" /> 3 Cám Dỗ Của Đại Phán Quan
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">Bấm từng cám dỗ để khám phá</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GRAND_INQUISITOR_TEMPTATIONS.map((tmp) => (
                  <button
                    key={tmp.id}
                    onClick={() => setActiveTemptation(tmp.id)}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1",
                      activeTemptation === tmp.id
                        ? tmp.theme + " ring-2 ring-purple-500/40 shadow-xs"
                        : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground"
                    )}
                  >
                    <div className="text-[10px] font-mono font-bold">Cám dỗ #{tmp.num}</div>
                    <div className="text-xs font-bold text-foreground">{tmp.name}</div>
                  </button>
                ))}
              </div>

              {(() => {
                const current = GRAND_INQUISITOR_TEMPTATIONS.find((t) => t.id === activeTemptation) || GRAND_INQUISITOR_TEMPTATIONS[0];
                return (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={cn("rounded-xl border p-4 sm:p-5 space-y-3", current.theme)}
                  >
                    <div className="text-sm font-bold text-foreground">
                      #{current.num}. {current.name} — <span className="text-xs font-normal text-muted-foreground">{current.sub}</span>
                    </div>
                    <p className="text-xs sm:text-sm font-serif italic text-foreground font-medium leading-relaxed">
                      {current.quote}
                    </p>
                    <div className="text-xs text-muted-foreground leading-relaxed pt-2 border-t border-border/40">
                      {current.desc}
                    </div>
                  </motion.div>
                );
              })()}
            </div>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-02.png"
              alt="Đại Phán Quan và Tòa án Dị giáo"
              caption="Hình 2: Tòa án Dị giáo ban cho nhân loại sự che chở của đàn cừu để tước đoạt lương tâm tự do."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: ẢO GIÁC NGƯỜI CẦM ĐÈN                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="nhu-cau-nguoi-cam-den"
          badge="Phần 3: Tâm lý Đám đông"
          icon={EyeIcon}
          title="3. Nhu Cầu 'Người Cầm Đèn' Trong Đêm Đen Vô Định"
          subtitle="Một lời nói dối có định hướng còn dễ chịu hơn một sự thật hỗn loạn không lối thoát"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Con người đa phần không thể sống trong trạng thái &ldquo;vô định, không có lối thoát rõ ràng&rdquo; giữa thiên tai, đại dịch, khủng hoảng kinh tế hay chiến tranh. Ai cũng mù lòa đi giữa đêm tối, và chúng ta đều khao khát một kẻ ra vẻ mình là <strong>&ldquo;Người cầm đèn&rdquo;</strong>.
            </ArticleParagraph>

            <ArticleParagraph>
              Gã không cần đưa ra một lối thoát thực sự; gã chỉ cần rọi ngọn đèn vào một con đường duy nhất (dù dẫn xuống vực thẳm) và hô to: <em>&ldquo;Hãy đi theo ta! Kẻ thù chính là bọn chúng kia kìa!&rdquo;</em>
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-03.png"
              alt="Người cầm đèn chỉ lối"
              caption="Hình 3: Người cầm đèn giải phóng đám đông khỏi sự cô đơn và gánh nặng suy nghĩ."
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 my-4">
              {LANTERN_FUNCTIONS.map((fn, idx) => (
                <div key={idx} className="rounded-xl border border-purple-200/90 dark:border-purple-500/20 bg-card/90 dark:bg-card/80 p-4 space-y-2 shadow-2xs">
                  <div className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400">{fn.title}</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{fn.desc}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
              <ArticleImage
                src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-04.png"
                alt="Nhà tù có trật tự"
                caption="Hình 4: Một nhà tù có trật tự luôn cho cảm giác an toàn hơn một khu rừng tự do đầy hiểm nguy."
                containerClassName="my-0"
              />

              <ArticleImage
                src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-05.png"
                alt="Uống rượu vang với bạo chúa"
                caption="Hình 5: Bạo chúa được mời vào nhà uống rượu vang cùng tiếng reo hò của những người đã chán ngán việc tự tìm đường."
                containerClassName="my-0"
              />
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: PLATO & CHIÊU MƯỢN GIÓ BẺ MĂNG                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="plato-va-muon-gio-be-mang"
          badge="Phần 4: Cơ chế Đàn áp"
          icon={FlameIcon}
          title="4. Plato & Nghệ Thuật 'Khai Thác Khủng Hoảng Để Củng Cố Quyền Lực'"
          subtitle="Xóa nhòa ranh giới giữa 'phản biện' và 'phản quốc' để biến an ninh quốc gia thành tấm séc trắng"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Hơn 2400 năm trước trong tác phẩm <em>Cộng Hòa</em>, Plato đã chỉ ra: <strong>Nền dân chủ tự đào mồ chôn mình khi nó say xỉn tự do vô độ.</strong> Sự hỗn loạn sẽ đẩy người dân đến chỗ tuyệt vọng, tự tay trao quyền cho một kẻ mạnh để tái lập trật tự bằng vũ lực.
            </ArticleParagraph>

            <ArticleParagraph>
              Ví dụ tại Iran: Chỉ 12 ngày sau khi Israel ném bom ngừng bắn, việc đầu tiên chế độ làm không phải là tái thiết trường học, bệnh viện mà là tung Vệ binh Cách mạng và dân quân Basij ra đường đàn áp mầm mống chống đối. Kẻ thù mà độc tài sợ nhất không phải là thế lực bên ngoài, mà chính là <strong>người dân bị cai trị trong nước</strong>.
            </ArticleParagraph>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-06.png"
              alt="Đàn áp sau khủng hoảng"
              caption="Hình 6: Súng đạn hướng vào trong nước — Vũ khí tối thượng để bảo toàn ghế quyền lực."
            />

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Chiêu trò 'Mượn Gió Bẻ Măng' trong lịch sử hiện đại">
              <ul className="space-y-1 text-xs text-foreground/90 list-disc list-inside">
                <li><strong>Nước Mỹ sau 11/9:</strong> Ban hành PATRIOT ACT để nghe lén toàn dân, coi mọi tiếng nói phản chiến là &ldquo;ủng hộ khủng bố&rdquo; (vụ việc Snowden bóc trần).</li>
                <li><strong>Nước Nga 1999:</strong> Vụ đánh bom chung cư bí ẩn tạo cớ cho chiến dịch bàn tay sắt ở Chechnya, đưa Putin bước lên ngai vàng.</li>
                <li><strong>Thổ Nhĩ Kỳ 2016:</strong> Erdogan dùng vụ đảo chính hụt để thanh trừng hơn 150.000 công chức, thẩm phán, tướng lĩnh và đóng cửa hàng trăm tòa báo.</li>
                <li><strong>Thời kỳ COVID-19:</strong> Mã sức khỏe và vòng kim cô số hóa bị lạm dụng để kiểm soát di chuyển, dẹp yên biểu tình và trục lợi kit test/chuyến bay giải cứu.</li>
              </ul>
            </ArticleCallout>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-07.png"
              alt="An ninh quốc gia như tấm séc trắng"
              caption="Hình 7: Tấm séc trắng an ninh quốc gia — Biến mọi lời phê bình thành tội phản quốc."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: 3 TRỤ CỘT SỤP ĐỔ                                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="3-tru-cot-sup-do"
          badge="Phần 5: Điểm Bùng Phát"
          icon={LayersIcon}
          title="5. Khi Nào Khối U Độc Tài Này Sẽ Chết?"
          subtitle="3 Chân kiềng sinh tử quyết định sự tồn vong hay sụp đổ của một chế độ toàn trị"
          themeColor="purple"
        >
          <div className="space-y-4">
            <div className="space-y-4 my-4">
              {THREE_PILLARS_COLLAPSE.map((pil) => (
                <div key={pil.num} className={cn("rounded-2xl border p-4 sm:p-5 space-y-2 shadow-xs", pil.color)}>
                  <div className="text-sm font-bold text-foreground">{pil.title}</div>
                  <div className="text-xs font-serif italic text-muted-foreground">{pil.subtitle}</div>
                  <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed pt-1 border-t border-border/40">
                    {pil.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* EvilChart: Mô phỏng Động lực học 3 Trụ Cột Sụp Đổ */}
            <EvilRegimeCollapseChart />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
              <ArticleImage
                src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-08.png"
                alt="Người dân ngừng sợ"
                caption="Hình 8: Khi nỗi sợ hãi tan biến — Những cánh tay lao động cầm biểu ngữ xuống đường."
                containerClassName="my-0"
              />

              <ArticleImage
                src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-09.png"
                alt="Đám cầm súng ngừng tin"
                caption="Hình 9: Nòng súng quay lưng — Khi hệ thống công cụ bạo lực sụp đổ về mặt đạo đức và tiền lương."
                containerClassName="my-0"
              />

              <ArticleImage
                src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-10.png"
                alt="Bệ đỡ bên ngoài sụp đổ"
                caption="Hình 10: Khi siêu cường bảo trợ rút ống thở — Con tàu chìm và trò chơi kết thúc."
                containerClassName="my-0"
              />
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: KHOẢNG TRỐNG QUYỀN LỰC & VÒNG LẶP                */}
        {/* ============================================================ */}
        <ArticleSection
          id="khoang-trong-quyen-luc"
          badge="Phần 6: Cạm bẫy Hậu suy tàn"
          icon={ActivityIcon}
          title="6. Khi Cả 3 Chân Kiềng Cùng Gãy: Khoảng Trống Quyền Lực Đẫm Máu"
          subtitle="Sự sụp đổ của một chế độ độc tài không phải là trang cuối, mà chỉ là dấu chấm hết của chương một"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Nhiều người ngây thơ tin rằng độc tài đổ thì dân chủ tự do sẽ lập tức nở hoa. Nhưng bi kịch lịch sử cho thấy điều tồi tệ hơn thường xuất hiện ngay sau đó: <strong>Khoảng trống quyền lực (Power vacuum)</strong>. Khi con hổ già chết đi, khu rừng biến thành bãi chiến trường đẫm máu cho bầy linh cẩu và chó sói xâu xé lãnh thổ.
            </ArticleParagraph>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-3">
              <ArticleCard variant="red" className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-rose-400">1. Nội Chiến Đẫm Máu</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Các nhóm sắc tộc, lãnh chúa vũ trang xâu xé như Libya và Syria sau khi Gaddafi và Assad mất quyền kiểm soát.
                </p>
              </ArticleCard>

              <ArticleCard variant="purple" className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-purple-400">2. Bạo Chúa Mới Lên Ngôi</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Một vị tướng mới xuất hiện dẹp tan hỗn loạn bằng nắm đấm thép và tái lập vòng lặp độc tài.
                </p>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-blue-400">3. Quốc Gia Tan Rã</div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Đất nước vỡ thành nhiều mảnh theo lằn ranh sắc tộc, tôn giáo như Liên Xô và Nam Tư thập niên 90.
                </p>
              </ArticleCard>
            </div>

            <ArticleImage
              src="/images/blog/con-nguoi-khong-thuc-su-them-khat/fig-11.png"
              alt="Bãi chiến trường khoảng trống quyền lực"
              caption="Hình 11: Sau khi người cầm đèn cũ chết đi — Đám đông vẫn mù lòa và lại điên cuồng tìm kiếm một kẻ cầm đèn mới."
            />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: 2 CASE STUDY THÀNH CÔNG                          */}
        {/* ============================================================ */}
        <ArticleSection
          id="2-case-study-thanh-cong"
          badge="Phần 7: Bài học Thực tế"
          icon={CompassIcon}
          title="7. Vậy Có Lối Thoát Hòa Bình Không? 2 Case Study Kinh Điển"
          subtitle="Tây Ban Nha (1975) & Hàn Quốc (1987) — Khi chuyển đổi ôn hòa là ván cờ mặc cả khôn ngoan của giới tinh hoa"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Chuyển đổi dân chủ hòa bình thành công là cực kỳ hiếm hoi trong lịch sử. Nó không đến từ chuyện &ldquo;toàn dân thức tỉnh&rdquo; viển vông, mà là <strong>kết quả của một ván bài chính trị tàn nhẫn</strong>, nơi các bên nhận ra thỏa hiệp là lựa chọn ít thiệt hại nhất cho lợi ích của chính họ.
            </ArticleParagraph>

            {/* Interactive Case Study Tabs */}
            <div className="my-6 rounded-2xl border border-purple-200/90 dark:border-purple-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center gap-2">
                {SUCCESS_CASE_STUDIES.map((cs) => (
                  <button
                    key={cs.id}
                    onClick={() => setActiveCase(cs.id)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer",
                      activeCase === cs.id
                        ? "border-purple-600 bg-purple-50 text-purple-700 dark:border-purple-500 dark:bg-purple-500/20 dark:text-purple-300 shadow-2xs"
                        : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground"
                    )}
                  >
                    {cs.country}
                  </button>
                ))}
              </div>

              {(() => {
                const current = SUCCESS_CASE_STUDIES.find((c) => c.id === activeCase) || SUCCESS_CASE_STUDIES[0];
                return (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-3"
                  >
                    <div className="text-sm font-bold text-purple-700 dark:text-purple-400">{current.title}</div>
                    <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 list-disc list-inside">
                      {current.points.map((pt, i) => (
                        <li key={i} className="leading-relaxed">
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                );
              })()}
            </div>

            <ArticleCard variant="purple" className="space-y-2">
              <div className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                <CheckCircle2Icon className="size-4" /> 5 Điều Kiện Vàng Cho Một Cuộc Chuyển Đổi Hòa Bình:
              </div>
              <ol className="space-y-1.5 text-xs sm:text-sm text-foreground/90 list-decimal list-inside">
                <li><strong>Tầng lớp trung lưu đủ lớn:</strong> Khao khát tự do nhưng sợ hãi bạo loạn, thúc đẩy cải cách trong trật tự.</li>
                <li><strong>Nội bộ chế độ rạn nứt:</strong> Phe cải cách thắng thế hoặc người kế vị &ldquo;phản thùng&rdquo; để tự bảo tồn.</li>
                <li><strong>Quân đội đứng trung lập:</strong> Từ chối xả súng vào người dân biểu tình ôn hòa.</li>
                <li><strong>Xã hội dân sự có tổ chức:</strong> Công đoàn, sinh viên, tôn giáo kiên trì duy trì áp lực đàm phán.</li>
                <li><strong>Áp lực ngoại giao kinh tế mạnh mẽ:</strong> Củ cà rốt hội nhập quốc tế hoặc đòn trừng phạt cô lập từ bên ngoài.</li>
              </ol>
            </ArticleCard>

            {/* EvilChart: Ma Trận 5 Điều Kiện Chuyển Đổi Dân Chủ Hòa Bình */}
            <EvilDemocraticTransitionChart />
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: KHẢO SÁT CỘNG ĐỒNG & KẾT LUẬN                     */}
        {/* ============================================================ */}
        <ArticleSection
          id="khao-sat-va-ket-luan"
          badge="Phần 8: Suy ngẫm"
          icon={ShieldCheckIcon}
          title="8. Khảo Sát Ý Kiến Độc Giả & Bài Học Lịch Sử"
          subtitle="Tự do không phải là món quà được ban tặng, mà là năng lực tự chịu trách nhiệm cho số phận"
          themeColor="purple"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Vậy còn Việt Nam thì sao? Khi mà xã hội dân sự chưa hình thành, tầng lớp trung lưu còn mải mê đầu cơ bất động sản, và mọi ngóc ngách đời sống đều bị công nghệ số hóa giám sát... Liệu chúng ta có hội tụ đủ những điều kiện vàng để thoát khỏi vòng xoáy của sự cai trị? Câu trả lời xin dành cho mỗi độc giả tự suy ngẫm.
            </ArticleParagraph>

            {/* Interactive Polls */}
            <div className="my-6 space-y-4">
              <div className="rounded-2xl border border-purple-200/90 bg-purple-50/60 dark:border-purple-500/30 dark:bg-purple-950/20 p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-purple-700 dark:text-purple-400 uppercase">
                  <VoteIcon className="size-4" /> Thăm dò 1: Tâm Lý Chấp Nhận Sự Cai Trị
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Theo bạn, lý do sâu kín nhất khiến đám đông chấp nhận đánh đổi tự do lấy trật tự độc tài là gì?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Nỗi sợ phải tự chịu trách nhiệm cho các quyết định sinh tử giữa một thế giới hỗn loạn",
                    "Nhu cầu sinh tồn: Thà làm nô lệ no bụng còn hơn tự do mà đói khát (Cám dỗ Bánh mì)",
                    "Ảo tưởng an toàn: Tin vào những kẻ mị dân đóng vai 'Người cầm đèn' chỉ đường",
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
                            ? "border-purple-500 bg-purple-500/20 font-bold text-foreground"
                            : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll1Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-purple-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll1Vote !== null && (
                            <span className="font-mono text-xs font-bold text-purple-700 dark:text-purple-400 shrink-0 ml-2">
                              {pct}% ({poll1Counts[idx].toLocaleString()})
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-blue-200/90 bg-blue-50/60 dark:border-blue-500/30 dark:bg-blue-950/20 p-4 sm:p-5 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-blue-700 dark:text-blue-400 uppercase">
                  <VoteIcon className="size-4" /> Thăm dò 2: Triển Vọng Chuyển Đổi Dân Chủ
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                  Theo bạn, yếu tố nào còn thiếu vắng nhất tại các quốc gia đang phát triển để có thể chuyển đổi hòa bình?
                </h4>
                <div className="space-y-2 pt-1">
                  {[
                    "Một xã hội dân sự có tổ chức bền bỉ và tầng lớp trung lưu dám lên tiếng",
                    "Sự rạn nứt và tinh thần thỏa hiệp của các phe phái tinh hoa trong nội bộ chế độ",
                    "Nhận thức của người dân về trách nhiệm tự do thay vì trông chờ đấng cứu thế",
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
                            ? "border-blue-500 bg-blue-500/20 font-bold text-foreground"
                            : "border-border/80 bg-background/80 hover:bg-accent text-foreground/90"
                        )}
                      >
                        {poll2Vote !== null && (
                          <div
                            className="absolute inset-y-0 left-0 bg-blue-500/15 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between z-10">
                          <span>{opt}</span>
                          {poll2Vote !== null && (
                            <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400 shrink-0 ml-2">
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

            {/* Author Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-8">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground text-sm">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (02/07/2025)</div>
                <div className="text-[11px] text-muted-foreground font-mono">11 hình ảnh phân tích chất lượng cao được lưu trữ cục bộ</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 text-white font-semibold hover:bg-purple-700 transition-colors shadow-2xs shrink-0"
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
