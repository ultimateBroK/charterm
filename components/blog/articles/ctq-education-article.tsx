"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  GraduationCapIcon,
  AlertTriangleIcon,
  ScaleIcon,
  ShieldAlertIcon,
  FileTextIcon,
  HelpCircleIcon,
  CheckCircle2Icon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  Share2Icon,
  FlameIcon,
  InfoIcon,
  CalculatorIcon,
  UsersIcon,
  FileSpreadsheetIcon,
  ShieldCheckIcon,
  BookOpenIcon,
  BuildingIcon,
  TrendingUpIcon,
  LockIcon,
  ExternalLinkIcon,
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
  { id: "khoa-cu-ban-on", label: "1. Bản chất Khoa cử & Chiêu 'Ban ơn'", icon: GraduationCapIcon, cat: "Khởi nguồn" },
  { id: "phong-kien-ao-do", label: "2. Phong kiến 'Áo Đỏ' & Trò Nhà cái", icon: BuildingIcon, cat: "Thể chế" },
  { id: "bat-thuong-147-diem-10", label: "3. Hồ sơ 147 Điểm 10 & Biểu đồ Quái dị", icon: TrendingUpIcon, cat: "Dữ liệu" },
  { id: "5-van-mau-tay-trang", label: "4. 5 Bài 'Văn Mẫu' Tẩy Trắng & Kiêu binh", icon: FileTextIcon, cat: "Phòng thủ" },
  { id: "vo-kich-nguyen-ha-duy", label: "5. Vở kịch 'Nguyễn Hà Duy' & Logic Toán", icon: CalculatorIcon, cat: "Logic" },
  { id: "chan-tuong-day-chuyen", label: "6. Mạng Lưới Thượng Tầng & 2 Giả Thuyết", icon: ShieldAlertIcon, cat: "Hội đồng" },
  { id: "danh-tinh-phu-huynh-vip", label: "7. Bí mật Danh tính Phụ huynh VIP", icon: UsersIcon, cat: "Hồ sơ" },
  { id: "chieu-tro-thi-lai", label: "8. Chiêu trò 'Đòi thi lại' & Chạy án", icon: ScaleIcon, cat: "Chạy án" },
  { id: "hau-hoa-gop-ky-thi", label: "9. Hậu Họa Gộp Kỳ Thi (2015-2026)", icon: BuildingIcon, cat: "Hậu quả" },
  { id: "loi-noi-doi-khoa-cu", label: "10. Lời Nói Dối Khoa Cử & Sinh Tồn", icon: SparklesIcon, cat: "Tổng kết" },
];

export function CtqEducationArticle() {
  // Interactive Math logic calculator state
  const [examRooms, setExamRooms] = useState<number>(15);
  const [questionsToSolve, setQuestionsToSolve] = useState<number>(5);
  const minutesPerCode = Math.round((questionsToSolve * 6)); // ~6 mins per advanced math question
  const totalMinutesPerRoom = 24 * minutesPerCode;

  // 5 Defenses interactive active tab
  const [activeDefense, setActiveDefense] = useState<number>(0);

  // Poll 1 state
  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([1845, 92, 412]);

  // Poll 2 state
  const [poll2Vote, setPoll2Vote] = useState<number | null>(null);
  const [poll2Counts, setPoll2Counts] = useState<number[]>([2310, 115, 340]);

  // Copy quote state
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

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

  const defenses = [
    {
      title: "“Vùng đất hiếu học, Địa linh nhân kiệt”",
      tag: "Văn mẫu 1",
      desc: "Lấp liếm bằng lý do cải tiến phương pháp giảng dạy và tinh thần vượt khó. Nhưng Tuyên Quang (sát nhập với Hà Giang) có truyền thống học hành nổi trội gì đâu khi bê bối chấn động năm 2018 vẫn còn nhơ nhuốc chưa rửa sạch?",
      counter: "Không thể dùng khái niệm địa linh nhân kiệt để giải thích sự vượt trội áp đảo 147 điểm 10 so với toàn bộ các trường chuyên danh giá nhất Hà Nội và Sài Gòn.",
    },
    {
      title: "Điểm cao nhờ “Trúng tủ”",
      tag: "Văn mẫu 2",
      desc: "Lý do càng ấu trĩ và nhảm nhí. Thầy cô giáo dạy giỏi tới mấy cũng chỉ luyện trúng dạng cho vài chục con 10 là cùng, tuyệt đối không thể phù phép đồng loạt đến 147 điểm 10 và hàng trăm điểm 9.0+ ở một đề thi phân hóa cao độ.",
      counter: "Trúng tủ môn Toán với 24 mã đề trắc nghiệm đảo lộn hoàn toàn là bất khả thi về mặt lý thuyết xác suất nếu không có đáp án gốc.",
    },
    {
      title: "“Đừng dìm hàng nỗ lực của các em”",
      tag: "Văn mẫu 3",
      desc: "Chiêu bài lấy tấm bình phong đạo đức và bảo vệ trẻ em để biến những người lên tiếng truy vấn thành kẻ ác độc, ghen ăn tức ở với thành tích học sinh chuyên.",
      counter: "Đánh tráo khái niệm giữa việc bảo vệ quyền lợi trẻ em trung thực với việc tiếp tay cho hành vi cướp đoạt tương lai của hàng ngàn học sinh khác.",
    },
    {
      title: "Lấy học lực thật để che điểm giả",
      tag: "Văn mẫu 4",
      desc: "Đường dây lấy một vài học sinh chuyên có năng lực thật (như giải quốc gia, thủ khoa tiếng Anh) ra làm 'bùa hộ mệnh' cho hơn 100 đứa khác gian lận cùng chuyến tàu, dùng hào quang thật che đậy tội lỗi tập thể.",
      counter: "Vài cá nhân giỏi thật không thể hợp thức hóa cho phổ điểm 148 học sinh khối Xã hội đạt điểm trung bình môn Toán 9.0.",
    },
    {
      title: "“Quy trình nghiêm ngặt, không có sai sót”",
      tag: "Văn mẫu 5",
      desc: "Chiêu phòng thủ hành chính quen thuộc trước khi bị phanh phui, nhằm dán nhãn những ai nghi ngờ khâu in sao, vận chuyển, coi thi và chấm thi là kẻ suy diễn vô căn cứ.",
      counter: "Khi quy trình 'nghiêm ngặt' được chính các mắt xích lãnh đạo cao nhất vô hiệu hóa thì nó chỉ còn là chiếc bình phong che mắt dư luận.",
    },
  ];

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="red"
      topicLabel="Xã hội & Giáo dục"
      readTime="15 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* ============================================================ */}
        {/* HERO BANNER & QUOTE                                          */}
        {/* ============================================================ */}
        <motion.div
          id="khoa-cu-ban-on"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-rose-500/30 bg-gradient-to-br from-rose-950/30 via-card/70 to-card/90 p-4 sm:p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-widest text-rose-400 uppercase">
              <SparklesIcon className="size-4 animate-pulse" />
              Đại án Gian lận Thi cử & Phân tích Thể chế
            </div>
            <Link
              href="https://viettalk.substack.com/p/nen-giao-duc-chuyen-tuyen-quang-ctq"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300 transition-colors underline-offset-4 hover:underline"
            >
              <ExternalLinkIcon className="size-3" />
              Nguồn bài viết: VietTalk Substack
            </Link>
          </div>

          <p className="mt-3 text-sm sm:text-base md:text-lg font-serif italic text-foreground font-medium leading-snug">
            “Muốn bị cấm thi thì gian lận một mình, Muốn được thi lại thì gian lận có tổ chức. Ăn cắp vặt thì đi tù, ăn cắp có tổ chức thì được làm lại cuộc đời.”
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-rose-500/20 pt-3 text-xs sm:text-sm text-muted-foreground gap-2">
            <span className="font-semibold text-rose-400">Tác giả: Bocchi981 • r/VietTalk</span>
            <span className="font-mono text-foreground/80 dark:text-muted-foreground">Xuất bản: 15 Tháng 8, 2026</span>
          </div>
        </motion.div>

        {/* ============================================================ */}
        {/* SECTION 1: BẢN CHẤT KHOA CỬ & BAN ƠN                         */}
        {/* ============================================================ */}
        <ArticleSection
          id="khoa-cu-ban-on"
          badge="Phần 1: Nguồn gốc Lịch sử"
          icon={GraduationCapIcon}
          title="Bản chất Khoa cử & Chiêu trò 'Ban ơn - Mua chuộc'"
          subtitle="Khi thi cử được giai cấp thống trị tạo ra như một lời hứa hẹn để ngăn chặn sự phản kháng"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Mục đích của việc tổ chức các kỳ thi khoa cử thực chất là một lời hứa hẹn, thỏa hiệp ngầm của giai cấp thống trị đối với tầng lớp bị trị:
            </ArticleParagraph>

            <ArticleQuote
              context="Bản chất thỏa hiệp của Thi cử Phong kiến"
              quote="“Chúng tao đã cướp đoạt hết sạch sẽ mọi tài nguyên quý giá, chà đạp lên luật lệ để thâu tóm hết phần lợi nhuận kếch xù. Bọn dân bị trị hoàn toàn lệ thuộc vào sự nhân từ, ban ơn để van xin quyền tồn tại. Nhưng đổi lại, chúng tao trao cho một cơ hội vươn lên thành công chức cai trị bằng các kỳ thi do chính bọn ta tổ chức.”"
              onCopy={() =>
                handleCopyText(
                  "“Chúng tao đã cướp đoạt hết sạch sẽ mọi tài nguyên quý giá, chà đạp lên luật lệ để thâu tóm hết phần lợi nhuận kếch xù. Bọn dân bị trị hoàn toàn lệ thuộc vào sự nhân từ, ban ơn để van xin quyền tồn tại. Nhưng đổi lại, chúng tao trao cho một cơ hội vươn lên thành công chức cai trị bằng các kỳ thi do chính bọn ta tổ chức.”",
                  "quote-compromise"
                )
              }
              copied={copiedQuote === "quote-compromise"}
            />

            <ArticleParagraph>
              Kỳ thi khoa cử thời phong kiến lẫn Kỳ thi đại học bây giờ là một chiêu trò <strong>ban ơn và mua chuộc</strong> để dân nghèo không vì uất ức, đói khổ, túng quẩn mà đứng lên nổi loạn. Muốn được làm quan mà đổi đời nhờ đục khoét chính những người nuôi nấng mình thì phải học sách của chúng nó viết, dạy rằng <em>“Quân xử thần tử, Thần bất tử bất trung”</em>.
            </ArticleParagraph>

            <ArticleParagraph>
              Những cái đầu thông minh nhất có thể trở thành hạt nhân lãnh đạo phong trào đấu tranh, lật đổ triều đình thay vì đứng về phía nhân dân lại trở thành “người một nhà” với giai cấp thống trị. Thay vì làm cách mạng, họ lại lao đầu vào học hành để đi làm thuê, cai trị lại chính đồng bào mình.
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={AlertTriangleIcon} title="Thao túng Cơ chế: Nhà cái luôn thắng">
              Có đời nào bọn chúng lại mở rộng đường, rộng lối để đám con dân thấp hèn kia có cơ hội thay thế mình và con cháu? Không, chúng nó tiếp tục <strong>thao túng cơ chế</strong>, biến cuộc thi cử thành trò chơi xác suất mà Nhà cái luôn nắm đằng chuôi.
            </ArticleCallout>

            {/* Bất bình đẳng điều kiện */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <UsersIcon className="size-4" /> Con nhà Nông / Dân dã
                </div>
                <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
                  <li>Phải nhịn ăn nhịn mặc quanh năm chưa chắc mua nổi vài bộ sách quý giá cắt cổ.</li>
                  <li>Phải ra đồng cày ruộng, lo kiếm ăn từng bữa, không có cửa tiếp cận thầy giỏi.</li>
                  <li>Chỉ có thể tự học với thầy đồ làng chưa từng đỗ quá Cử nhân.</li>
                </ul>
              </ArticleCard>

              <ArticleCard variant="blue" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                  <ShieldCheckIcon className="size-4" /> Con nhà Quan / Quý tộc
                </div>
                <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5 list-disc list-inside">
                  <li>Gia sư riêng uyên bác, thuộc lòng mẹo làm văn và đoán trúng dạng đề thi.</li>
                  <li>Cả ngày chỉ việc chuyên tâm đọc sách viết văn, có người hầu cơm nước quần áo.</li>
                  <li>Được ca ngợi bài ca “vượt sướng” và “nỗ lực tự thân” dù đã đứng sẵn ở vạch đích.</li>
                </ul>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: PHONG KIẾN ÁO ĐỎ & TRÒ CHƠI NHÀ CÁI               */}
        {/* ============================================================ */}
        <ArticleSection
          id="phong-kien-ao-do"
          badge="Phần 2: Thể chế Hiện đại"
          icon={BuildingIcon}
          title="Phong kiến 'Áo Đỏ' & Trò chơi Nhà cái luôn thắng"
          subtitle="Luật chơi, cơ chế xử phạt và nhà cái điều hành vẫn giữ nguyên bản chất"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Thời phong kiến đã như thế, vậy còn thời đại chúng ta đang sống thì sao? Nó vẫn là một dạng <strong>phong kiến cha truyền con nối</strong>, nhưng được khoác lớp áo màu <span className="text-rose-500 font-bold">đỏ</span> với nhiều khẩu hiệu ồn ào. Luật chơi, Cơ chế xử phạt, Nhà cái điều hành vẫn giữ nguyên như cũ.
            </ArticleParagraph>

            <ArticleParagraph>
              Cả nước thi chung cùng một đề, học thuộc lòng cùng một bộ Sách giáo khoa nhưng cuộc chơi có công bằng đâu khi những vị trí ngon ăn nhất đã được cơ cấu trước cho lũ con ông cháu cha (#NepoKid). Chúng nó được học trường quốc tế, học tiếng Anh với người bản địa, vào những “lò luyện thi” danh tiếng để rồi tiếp tục thi vào các ngành Công an, Quân đội, Hành chính công, Kinh tế nhằm nhảy vào thay thế cái ghế cha mẹ để lại.
            </ArticleParagraph>

            <ArticlePillarCard pillarNumber="1" title="Tại sao có lợi thế áp đảo rồi mà vẫn phải gian lận?" badgeColor="red">
              <p className="text-xs sm:text-sm leading-relaxed text-foreground/90 font-semibold">
                Đó là để ĐẢM BẢO TUYỆT ĐỐI 100%, TRIỆT TIÊU LUÔN MỌI ĐỐI THỦ CẠNH TRANH.
              </p>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Chúng nó không chấp nhận việc phải cạnh tranh sòng phẳng như bao người khác để giành giật chiến thắng sít sao 0,1 điểm quyết định đậu hay rớt. Nắm trong tay quyền lực tập trung quá lớn từ công an, thanh tra đến Hội đồng thi tại chỗ, làm gì có chuyện Nhà cái chịu để thua lũ nhà nghèo. Phải xé luật để ban phát điểm số, giành danh Thủ khoa, vừa rạng danh gia đình vừa có thành tích báo cáo về Trung Ương để thăng quan tiến chức.
              </ArticleParagraph>
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: HỒ SƠ 147 ĐIỂM 10 & BIỂU ĐỒ QUÁI DỊ               */}
        {/* ============================================================ */}
        <ArticleSection
          id="bat-thuong-147-diem-10"
          badge="Phần 3: Dữ liệu Bất thường"
          icon={TrendingUpIcon}
          title="Hồ sơ 147 Điểm 10 Môn Toán & Biểu đồ Quái dị"
          subtitle="Kính chiếu yêu thống kê lật tẩy vết nhơ không thể che giấu tại THPT Chuyên Tuyên Quang"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Thông thường, một phổ điểm thi chuẩn sẽ có hình dạng như <strong>cây thông</strong>: phình to ở phần giữa điểm trung bình và thu hẹp dần về hai đầu. Mọi chuyện chỉ trót lọt nếu đề thi năm đó không có tính phân hóa quá cao. Nhưng khi đề thi môn Toán năm 2026 trở nên cực kỳ khó để lọc nhân tài, cỗ máy gian lận không cập nhật kịp tình hình, và sự ngạo mạn chết người đã làm mọi sự vỡ lở.
            </ArticleParagraph>

            {/* Banner báo chí Thanh Niên */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/8] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/ctq-school-banner.jpg"
                  alt="319/328 thí sinh tại điểm thi Trường THPT chuyên Tuyên Quang"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Báo Thanh Niên: <a href="https://thanhnien.vn/319-328-thi-sinh-tai-diem-thi-truong-thpt-chuyen-tuyen-quang-se-do-truong-dh-top-1-18526071408453511.htm" target="_blank" rel="noopener noreferrer" className="text-rose-400 underline">319/328 thí sinh tại điểm thi Trường THPT chuyên Tuyên Quang sẽ đỗ trường ĐH tốp 1?</a>
              </p>
            </div>

            {/* Thống kê bất thường */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-3.5 text-center space-y-1">
                <div className="text-2xl font-black text-rose-500">147 / 328</div>
                <div className="text-xs font-semibold text-foreground">Điểm 10 Môn Toán</div>
                <div className="text-[11px] text-muted-foreground">Chiếm hơn 95% điểm 10 toàn tỉnh</div>
              </div>

              <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-3.5 text-center space-y-1">
                <div className="text-2xl font-black text-amber-500">2,2 Thí sinh</div>
                <div className="text-xs font-semibold text-foreground">Tỉ lệ có 1 Điểm 10</div>
                <div className="text-[11px] text-muted-foreground">Cứ ngồi cạnh nhau là có Thủ khoa</div>
              </div>

              <div className="rounded-2xl border border-blue-500/30 bg-blue-950/20 p-3.5 text-center space-y-1">
                <div className="text-2xl font-black text-blue-400">9.58 Điểm</div>
                <div className="text-xs font-semibold text-foreground">Điểm Trung Bình Toán</div>
                <div className="text-[11px] text-muted-foreground">Cao nhất toàn quốc (299/328 em ≥ 9.0)</div>
              </div>
            </div>

            <ArticleCallout variant="danger" icon={InfoIcon} title="Nghịch lý Khối Xã hội">
              Có <strong>148 học sinh thuộc ban Xã hội</strong> (chỉ chuyên Sử, Địa, GDCD, không học Lý, Hóa) nhưng điểm trung bình môn Toán của nhóm này vẫn đạt tới <strong>9,0 điểm</strong>. Bất kể năng lực hay khối học gì, chỉ cần ngồi trong dải SBD <code>0801631x – 0801664x</code> là điểm Toán tự động chạm trần. Cả 328 bài thi không có bài nào dưới trung bình (thấp nhất là 6.0 điểm).
            </ArticleCallout>

            <ArticleParagraph>
              Một sự phi lý đến mức nực cười, giống như việc một chiếc xe cà tàng bỗng nhiên chạy nhanh hơn xe đua công thức 1. Nhưng lạ lùng thay, suốt một tuần lễ sau khi công bố điểm, trường THPT Chuyên Tuyên Quang không hề có một lễ vinh danh, không một tấm bảng vàng nào được dựng lên để ca ngợi 147 con điểm 10 tuyệt đối này — điều mà bất kỳ ngôi trường nào cũng tự hào khoe khắp nơi.
            </ArticleParagraph>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: 5 BÀI VĂN MẪU TẨY TRẮNG                           */}
        {/* ============================================================ */}
        <ArticleSection
          id="5-van-mau-tay-trang"
          badge="Phần 4: Cơ chế Phòng thủ"
          icon={FileTextIcon}
          title="5 Bài 'Văn Mẫu' Tẩy Trắng & Tâm lý Kiêu Binh"
          subtitle="Bộ cẩm nang quen thuộc được phe nhóm lợi ích đem ra để bịt miệng dư luận"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Thông thường, nếu gian lận trót lọt thì chỉ cần bê các khuôn mẫu truyền thông sau đây ra để dập tắt nghi vấn từ công chúng:
            </ArticleParagraph>

            {/* Interactive Defenses Tabs */}
            <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-4 shadow-sm">
              <div className="flex flex-wrap gap-1.5">
                {defenses.map((d, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveDefense(idx)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer",
                      activeDefense === idx
                        ? "bg-rose-500 text-white shadow-sm"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                    )}
                  >
                    {d.tag}
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-2.5">
                <div className="text-sm font-bold text-rose-500">
                  {defenses[activeDefense].title}
                </div>
                <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                  {defenses[activeDefense].desc}
                </p>
                <div className="text-xs text-muted-foreground border-t border-border/60 pt-2 flex items-start gap-1.5">
                  <span className="font-bold text-amber-500">Thực tế vạch trần:</span>
                  <span>{defenses[activeDefense].counter}</span>
                </div>
              </div>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: VỞ KỊCH NGUYỄN HÀ DUY                              */}
        {/* ============================================================ */}
        <ArticleSection
          id="vo-kich-nguyen-ha-duy"
          badge="Phần 5: Lỗ hổng Logic"
          icon={CalculatorIcon}
          title="Vở kịch 'Nguyễn Hà Duy' & Lỗ hổng Logic Toán học"
          subtitle="Vạch trần lời khai nhận tội đơn lẻ bằng phép tính thời gian và xác suất"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Chiều 5/7/2026, Công An tỉnh Tuyên Quang bắt khẩn cấp giáo viên Nguyễn Hà Duy (sinh năm 1998) với cáo buộc hành động đơn lẻ <em>“vào phòng thi hướng dẫn, nhắc bài”</em>.
            </ArticleParagraph>

            <ArticleQuote
              context="Lời khai của bị cáo Nguyễn Hà Duy"
              quote="“Tôi đứng ở góc phòng, hướng mặt về phía học sinh và đưa ra cách làm khoảng 2-3 câu hỏi. Tôi vào mỗi phòng thi 2-3 phút, sau đó đi ra và chuyển sang các phòng khác. Tôi không biết rõ các em có tiếp thu được cách làm đó và giải được đến đâu.”"
              onCopy={() =>
                handleCopyText(
                  "“Tôi đứng ở góc phòng, hướng mặt về phía học sinh và đưa ra cách làm khoảng 2-3 câu hỏi. Tôi vào mỗi phòng thi 2-3 phút, sau đó đi ra và chuyển sang các phòng khác. Tôi không biết rõ các em có tiếp thu được cách làm đó và giải được đến đâu.” — Bị cáo Nguyễn Hà Duy",
                  "quote-duy"
                )
              }
              copied={copiedQuote === "quote-duy"}
            />

            <ArticleParagraph>
              Một lời nói dối thô kệch và coi thường trí tuệ của bàn dân thiên hạ. Hãy cùng làm một phép tính logic số học cơ bản:
            </ArticleParagraph>

            {/* Interactive Math Logic Box */}
            <ArticleCard variant="red" className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-rose-400">
                <CalculatorIcon className="size-4" /> Mô hình Định lượng Thời gian Giải Đề
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-muted-foreground">Số phòng thi cần can thiệp:</label>
                  <div className="font-bold text-foreground text-sm">15 Phòng thi</div>
                </div>
                <div className="space-y-1">
                  <label className="text-muted-foreground">Số mã đề gốc mỗi phòng:</label>
                  <div className="font-bold text-foreground text-sm">24 – 28 Mã đề khác nhau</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-background/80 border border-border/80 space-y-2 text-xs sm:text-sm">
                <p>
                  • Một đề thi Toán trắc nghiệm có <strong>50 câu làm trong 90 phút</strong>. Để giải trọn vẹn 5-10 câu phân hóa cực khó nhằm lấy điểm 10, một giáo viên xuất sắc cần ít nhất <strong>30–45 phút</strong>.
                </p>
                <p>
                  • Với 24 mã đề riêng biệt trong 1 phòng, tổng thời gian cần thiết để giải là: <code>24 × 30 phút = 720 phút (12 tiếng)</code>.
                </p>
                <p className="text-rose-400 font-semibold">
                  ➔ Lời khai "vào phòng 2-3 phút đứng góc phòng chỉ bài cho cả lớp" đạt tốc độ của động cơ phản lực chứ không phải con người. Đọc đề lên còn chưa hết 2 phút, nói gì đến chuyện giảng giải phương pháp giải toán nâng cao.
                </p>
              </div>
            </ArticleCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: MẠNG LƯỚI THƯỢNG TẦNG & 2 GIẢ THUYẾT              */}
        {/* ============================================================ */}
        <ArticleSection
          id="chan-tuong-day-chuyen"
          badge="Phần 6: Cơ chế Vận hành"
          icon={ShieldAlertIcon}
          title="Mạng Lưới Thượng Tầng & 2 Giả Thuyết Gian Lận"
          subtitle="Ai đã trao chiếc chìa khóa vạn năng cho Thư ký điểm thi càn quét 15 phòng thi?"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Theo nguyên tắc khảo thí, giám thị không được coi thi tại chính trường mình đang công tác. Nhưng Nguyễn Hà Duy và Nguyễn Thị Diệu Thúy (giáo viên Văn, đầu thú ngày 17/7/2026) lại được chọn làm <strong>Thư ký điểm thi</strong> — vị trí có đặc quyền tự do đi lại dọc hành lang và bước vào bất kỳ phòng thi nào.
            </ArticleParagraph>

            <ArticleCallout variant="neutral" icon={LockIcon} title="Đầu mối điều hành Hội đồng thi">
              <ul className="text-xs sm:text-sm space-y-1.5 list-disc list-inside">
                <li><strong>Bà Nguyễn Thị Hằng</strong> (Hiệu trưởng THPT Chuyên Tuyên Quang): Đầu mối tiếp nhận “đơn đặt hàng” từ các phụ huynh VIP.</li>
                <li><strong>Bà Trần Thị Thu Hằng</strong> (Trưởng điểm thi CTQ): Điều hành, “bật đèn xanh” và bao che cho cấp dưới tuồn đáp án.</li>
                <li><strong>Vũ Đình Hưng</strong> (Giám đốc Sở GD&ĐT) & <strong>Vương Ngọc Hà</strong> (Phó Chủ tịch tỉnh kiêm Trưởng ban chỉ đạo kỳ thi — người từng dính bê bối nâng điểm Hà Giang 2018 cho con gái Mai Vương Bảo Ngọc).</li>
                <li><strong>Nhóm 22 giáo viên trẻ</strong> tại 15 phòng thi đóng vai trò “tốt thí” trực tiếp tuồn đáp án.</li>
              </ul>
            </ArticleCallout>

            {/* 2 Giả thuyết */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <ArticleCard variant="amber" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-500 flex items-center gap-1.5">
                  <FileSpreadsheetIcon className="size-4" /> Giả thuyết 1: Lộ đề tuồn ra ngoài
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Đề thi Toán tối mật bị tuồn ra ngoài từ sớm. Nhóm 22 giáo viên túc trực tại "phòng tối" giải sẵn 24 mã đề thành các dải đáp án (1A, 2B, 3C...). Sau đó thư ký mang các dải đáp án này vào phòng phát cho học sinh chép.
                </p>
              </ArticleCard>

              <ArticleCard variant="red" className="space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-rose-500 flex items-center gap-1.5">
                  <FileTextIcon className="size-4" /> Giả thuyết 2: Tráo phiếu trắc nghiệm
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Sau khi thu bài, hội đồng xử lý dùng đáp án chính thức của Bộ để tô lại trực tiếp trên Phiếu trả lời trắc nghiệm trước khi quét máy. Cách này giải thích vì sao dải điểm 10 lại đồng đều và hoàn hảo tuyệt đối.
                </p>
              </ArticleCard>
            </div>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: BÍ MẬT DANH TÍNH PHỤ HUYNH VIP                    */}
        {/* ============================================================ */}
        <ArticleSection
          id="danh-tinh-phu-huynh-vip"
          badge="Phần 7: Hồ sơ Rò rỉ"
          icon={UsersIcon}
          title="Bí mật Danh tính Phụ huynh VIP & Bảng Phong Thần"
          subtitle="Tại sao truyền thông tuyệt đối né tránh việc công khai danh tính gia thế thí sinh?"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trong các vụ việc thông thường, con nhà nghèo vi phạm quy chế (đi trễ, quay cóp) sẽ bị lập biên bản, bêu tên công khai và cấm thi 1-3 năm. Nhưng ở đại án Chuyên Tuyên Quang, danh tính của các “thủ khoa dỏm” được bọc lót kỹ lưỡng dưới danh nghĩa “bảo vệ quyền riêng tư của trẻ vị thành niên”.
            </ArticleParagraph>

            {/* Bảng rò rỉ */}
            <div className="my-5 space-y-2">
              <div className="relative aspect-[16/13] max-h-[480px] w-full overflow-hidden rounded-2xl border border-border/80 shadow-md">
                <Image
                  src="/images/blog/ctq-exam-score-table.png"
                  alt="Danh sách rò rỉ chức vụ phụ huynh thí sinh Chuyên Tuyên Quang"
                  fill
                  className="object-contain bg-zinc-950/60"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground italic">
                Bảng thông tin rò rỉ: Danh sách nghề nghiệp phụ huynh gồm Tỉnh ủy viên, Giám đốc Sở, Phó GĐ Công an tỉnh, Phó Viện trưởng VKS, Trưởng phòng Thuế...
              </p>
            </div>

            <ArticleCallout variant="danger" icon={ShieldAlertIcon} title="Nguy cơ Sụp đổ Domino">
              Nếu khui danh tính của một người ra, hiệu ứng domino sẽ kéo sập toàn bộ mạng lưới từ khối Đảng (Ban Tổ chức, Ban Tuyên giáo Tỉnh ủy) sang khối Chính quyền (UBND, Sở ban ngành, Thanh tra, Thuế) và cả khối Vũ trang (Công an tỉnh). Việc Cơ quan An ninh điều tra A09 (Bộ Công an) phải rút hồ sơ lên Trung ương tối 17/7 là minh chứng cho thấy bộ máy tại địa phương đã hoàn toàn bị tê liệt vì bao che cho nhau.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: CHIÊU TRÒ ĐÒI THI LẠI                             */}
        {/* ============================================================ */}
        <ArticleSection
          id="chieu-tro-thi-lai"
          badge="Phần 8: Kịch bản Chạy án"
          icon={ScaleIcon}
          title="Chiêu trò 'Đòi thi lại' & Màn Chạy án Nhân văn"
          subtitle="Tại sao phụ huynh ban đầu chỉ xin thi lại mỗi môn Toán, và cú tát từ quyết định thi lại toàn bộ?"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Ngày 9/7/2026, đám phụ huynh 100% đồng thuận viết đơn đề nghị thi lại để dập tắt ngọn lửa dư luận, nhưng lại chỉ <strong>đòi thi lại mỗi môn Toán</strong>.
            </ArticleParagraph>

            <ArticleCard variant="red" className="space-y-2.5">
              <div className="text-sm font-bold text-rose-500">Mục đích của việc chỉ xin thi lại môn Toán:</div>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Môn Toán bị biểu đồ 147 điểm 10 vạch trần không thể chối cãi, nên họ chấp nhận buông môn này để tỏ ra "hợp tác". Quan trọng hơn, thi lại môn Toán giúp xóa dấu vết gian lận, đưa điểm Toán về mức bình thường để xoa dịu dư luận, nhưng <strong>bảo toàn trọn vẹn điểm số gian lận ở các môn khác</strong> (Văn 9.0–9.5, Sử, Anh 10) để giật vé vào trường VIP khối C03 (Toán - Văn - Sử).
              </ArticleParagraph>
            </ArticleCard>

            <ArticleParagraph>
              Tuy nhiên, trước làn sóng phẫn nộ của hơn 1 triệu thí sinh cả nước, ngày 5/8/2026 Bộ GD&ĐT họp báo chấp nhận cho thi lại toàn bộ theo Thông tư 24/2024/TT-BGDĐT.
            </ArticleParagraph>

            <ArticleCallout variant="warning" icon={AlertTriangleIcon} title="Nghịch lý Chạy án Quy mô lớn">
              <p className="text-xs sm:text-sm">
                Theo Điều 57 Quy chế thi, gian lận có tổ chức phải bị <strong>hủy bài, điểm 0 và cấm thi 1–3 năm</strong>. Nhưng ở đây, toàn bộ thí sinh được thi lại đợt 2 bằng một đề thi mới, có thêm 2 tháng ôn luyện, nguyện vọng xét tuyển Đại học vẫn giữ nguyên như chưa hề có sai phạm. Một tội ác gian lận có tổ chức bị biến thành “sự cố kỹ thuật tập thể”.
              </p>
            </ArticleCallout>

            {/* Substack Poll 1 */}
            <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-rose-400 uppercase">
                <VoteIcon className="size-4" /> Thăm dò Ý kiến Độc giả
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Theo bạn, việc cho 328 thí sinh Chuyên Tuyên Quang thi lại đợt 2 thể hiện điều gì?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Một màn chạy án có tổ chức, cào bằng gian lận thành lỗi hệ thống",
                  "Giải pháp nhân văn đúng đắn để bảo vệ cơ hội học sinh học thật",
                  "Cần hủy toàn bộ kết quả, cấm thi và xử lý hình sự phụ huynh đứng sau",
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
                          ? "border-rose-500 bg-rose-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {poll1Vote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-rose-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {poll1Vote !== null && (
                          <span className="font-mono text-xs font-bold text-rose-400 shrink-0 ml-2">
                            {pct}% ({poll1Counts[idx].toLocaleString()})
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
        {/* SECTION 9: HẬU HỌA GỘP KỲ THI                                */}
        {/* ============================================================ */}
        <ArticleSection
          id="hau-hoa-gop-ky-thi"
          badge="Phần 9: Nhìn lại Thể chế"
          icon={BuildingIcon}
          title="Hậu Họa Gộp Kỳ Thi (2015–2026) & Cỗ Máy Xay Thịt"
          subtitle="Khi quyền khảo thí bị thả lỏng về địa phương cho đám 'vua con' tự tung tự tác"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Trước đây khi các trường Đại học tự tổ chức thi (Đại học Y Dược, Bách Khoa, Tổng Hợp, Kinh Tế Quốc Dân), uy tín ngôi trường gắn liền với chất lượng sinh viên đầu ra. Dù thời đó có tiêu cực ngầm ở một vài ngóc ngách, nhưng khâu coi thi và chấm thi của các trường là cực kỳ gắt gao. Đề thi khó phân hóa đến tận xương tủy. Điểm 8 ngày xưa có giá trị gấp vạn lần con điểm 10 ăn cắp thời nay.
            </ArticleParagraph>

            <ArticleParagraph>
              Nhưng từ năm 2009 dưới thời Bộ trưởng Nguyễn Thiện Nhân, Bộ GD&ĐT đã nhen nhóm gộp hai kỳ thi làm một dưới khẩu hiệu: <em>“Giảm áp lực cho thí sinh, đỡ tốn kém tiền bạc thuê trọ lên thành phố”</em>. Thực chất đằng sau là gom quyền về Bộ độc quyền ra đề, nhưng thả lỏng toàn bộ khâu coi thi, chấm thi về cho các Sở GD&ĐT địa phương tự biên tự diễn.
            </ArticleParagraph>

            <ArticleCallout variant="danger" icon={FlameIcon} title="'Chuyên Tuyên Quang' — Một tính từ mới">
              Từ năm 2015 đến nay, đã có hơn <strong>12 triệu thí sinh</strong> đi qua cỗ máy xay thịt này. Bao nhiêu đứa trẻ nhà nghèo học hành trầy da tróc vảy đã bị cướp mất suất học chính đáng bởi những đường dây bọc nhung suốt 12 năm qua? Hãy biến <strong>“Chuyên Tuyên Quang” (CTQ)</strong> thành một tính từ để chỉ sự gian lận có tổ chức, trơ trẽn, được bọc lót bằng quyền lực và kết thúc bằng một màn chạy án nhân văn.
            </ArticleCallout>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 10: LỜI NÓI DỐI KHOA CỬ & SINH TỒN                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="loi-noi-doi-khoa-cu"
          badge="Phần 10: Tổng kết & Lời khuyên"
          icon={SparklesIcon}
          title="Lời Nói Dối Khoa Cử & Lời Khuyên Sinh Tồn"
          subtitle="Quy trình tẩy trắng lý lịch thế hệ NepoKid và lời nhắn nhủ đanh thép từ Bocchi981"
          themeColor="red"
        >
          <div className="space-y-4">
            <ArticleParagraph>
              Đám CTQ đó đi lên từ con điểm ăn cắp trên ghế nhà trường chắc chắn sẽ không dừng lại. Lên Đại học, chúng tiếp tục dùng tiền mua điểm, thuê người thi hộ để có bằng xuất sắc. Lên Thạc sĩ, Tiến sĩ thì đi mua đề tài, đạo văn để đắp lên vỏ bọc học thức cao quý.
            </ArticleParagraph>

            <ArticleCard variant="red" className="space-y-3">
              <div className="text-sm font-bold text-rose-500">Hậu quả dài hạn đối với quốc gia:</div>
              <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
                Khi quy trình tẩy trắng hoàn tất, lũ CTQ sẽ ngồi vào ghế Giám đốc Sở, Viện kiểm sát, Quan tòa, Kỹ sư, Bác sĩ... Những kẻ chưa từng bỏ mồ hôi học hành tử tế nay nắm quyền sinh quyền sát, định đoạt sinh mạng và tài sản người dân. Đất nước tràn ngập chuyên gia dỏm, quan tòa dỏm, bác sĩ dỏm chỉ giỏi đi cửa sau, khiến nội lực quốc gia bị bào mòn tận xương tủy.
              </ArticleParagraph>
            </ArticleCard>

            <ArticleParagraph>
              Học bạ điểm 10 ăn cắp còn được dùng để xin học bổng du học, định cư hoặc về nước làm "hạt giống đỏ", cướp đi cơ hội của những học sinh nghèo có tài năng thật sự. Các trường Đại học quốc tế nhìn học bạ Việt Nam với ánh mắt khinh bỉ và đề phòng tối đa, biến những học sinh trung thực thành những kẻ luôn phải chật vật chứng minh mình trong sạch.
            </ArticleParagraph>

            <ArticleQuote
              context="Bocchi981 — 14 Tháng 8, 2026"
              quote="“Nên nếu đi được sang nước ngoài hãy đi. Đi bằng mọi giá. Lao động chân tay, làm thuê, kết hôn hay diện Kỹ sư gì cũng được, hãy đi nhanh khi còn có thể. Đừng cố gắng ở lại làm công cụ cai trị và làm bàn đạp cho lũ dốt nát leo lên đầu lên cổ mình. Thứ ở lại bây giờ chẳng hơn gì một cái bãi rác cho một lũ chột làm vua xứ mù.”"
              onCopy={() =>
                handleCopyText(
                  "“Nên nếu đi được sang nước ngoài hãy đi. Đi bằng mọi giá. Lao động chân tay, làm thuê, kết hôn hay diện Kỹ sư gì cũng được, hãy đi nhanh khi còn có thể. Đừng cố gắng ở lại làm công cụ cai trị và làm bàn đạp cho lũ dốt nát leo lên đầu lên cổ mình. Thứ ở lại bây giờ chẳng hơn gì một cái bãi rác cho một lũ chột làm vua xứ mù.” — Bocchi981 (r/VietTalk)",
                  "quote-bocchi"
                )
              }
              copied={copiedQuote === "quote-bocchi"}
            />

            {/* Copyable Final Quote Box */}
            <div className="rounded-2xl border border-rose-500/40 bg-gradient-to-r from-rose-950/30 to-card p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-400">
                  Trích dẫn ghi nhớ
                </div>
                <p className="text-xs sm:text-sm italic text-foreground font-serif">
                  “Ăn cắp vặt thì đi tù, ăn cắp có tổ chức thì được làm lại cuộc đời.”
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleCopyText(
                    "“Muốn bị cấm thi thì gian lận một mình, Muốn được thi lại thì gian lận có tổ chức. Ăn cắp vặt thì đi tù, ăn cắp có tổ chức thì được làm lại cuộc đời.” — Bocchi981 (r/VietTalk)",
                    "ctq-quote"
                  )
                }
                className="shrink-0 rounded-full text-xs gap-1.5 cursor-pointer border-rose-500/40 hover:bg-rose-500/10"
              >
                {copiedQuote === "ctq-quote" ? (
                  <>
                    <CheckIcon className="size-3.5 text-emerald-500" />
                    <span className="text-emerald-500">Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-3.5" />
                    <span>Sao chép trích dẫn</span>
                  </>
                )}
              </Button>
            </div>

            {/* Substack Poll 2 */}
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-500 uppercase">
                <VoteIcon className="size-4" /> Khảo sát Mô hình Thi cử
              </div>
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                Bạn đánh giá thế nào về mô hình "Gộp 2 kỳ thi (2-trong-1)" từ năm 2015 đến nay?
              </h4>
              <div className="space-y-2 pt-1">
                {[
                  "Thất bại hoàn toàn: Hạ thấp chất lượng đề thi và mở toang cửa cho tiêu cực địa phương",
                  "Cần quay lại mô hình các trường Đại học tự chủ ra đề và gác thi độc lập",
                  "Mô hình tốt nhưng khâu giám sát địa phương bị buông lỏng",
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
                          ? "border-amber-500 bg-amber-500/20 font-bold text-foreground"
                          : "border-border/80 bg-background/60 hover:bg-accent text-foreground/90"
                      )}
                    >
                      {poll2Vote !== null && (
                        <div
                          className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div className="relative flex items-center justify-between z-10">
                        <span>{opt}</span>
                        {poll2Vote !== null && (
                          <span className="font-mono text-xs font-bold text-amber-400 shrink-0 ml-2">
                            {pct}% ({poll2Counts[idx].toLocaleString()})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Author and Source Attribution */}
            <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground">
              <div>
                <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
                <div>Đăng tải lần đầu trên diễn đàn r/VietTalk & Substack (15/08/2026)</div>
              </div>
              <Link
                href="https://viettalk.substack.com/p/nen-giao-duc-chuyen-tuyen-quang-ctq"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 text-white font-semibold hover:bg-rose-600 transition-colors shadow-2xs"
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
