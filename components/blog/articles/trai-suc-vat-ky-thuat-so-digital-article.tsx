"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  EyeIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  Share2Icon,
  FlameIcon,
  InfoIcon,
  SlidersIcon,
  BuildingIcon,
  TrendingUpIcon,
  LockIcon,
  ExternalLinkIcon,
  ServerIcon,
  DatabaseIcon,
  GlobeIcon,
  CpuIcon,
  AlertTriangleIcon,
  LayersIcon,
  CheckCircle2Icon,
  KeyIcon,
  RadioIcon,
  SmartphoneIcon,
  CreditCardIcon,
  UsersIcon,
  ScaleIcon,
  FileSpreadsheetIcon,
  BanIcon,
  HelpCircleIcon,
  BookOpenIcon,
  QuoteIcon,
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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "mo-dau-orwell", label: "Lời mở đầu & Giấc mộng vĩ cuồng", icon: SparklesIcon, cat: "Khởi nguồn" },
  { id: "giai-ma-huyen-thoai", label: "Giải Mã Huyền Thoại Social Credit TQ", icon: EyeIcon, cat: "Sự thật & Thêu dệt" },
  { id: "3-mang-kiem-soat", label: "3 Mảng Kiểm Soát & Jack Ma Bị 'Thiến'", icon: LayersIcon, cat: "Thực tế TQ" },
  { id: "black-mirror-vinh-thanh", label: "Thí Nghiệm Vinh Thành & Cỗ Máy Chạy Bằng Cơm", icon: FlameIcon, cat: "Formalism" },
  { id: "kien-truc-he-thong", label: "Ảo Tưởng Real-time & Bài Toán Kiến Trúc", icon: CpuIcon, cat: "Kỹ thuật" },
  { id: "bai-hoc-estonia-xroad", label: "Kỳ Tích Estonia: X-Road & SplitKey", icon: ServerIcon, cat: "Đối chiếu" },
  { id: "sieu-ung-dung-vneid", label: "Tham Vọng VNeID: Gom Dữ Liệu & Triệt Tiêu Tiền Mặt", icon: SmartphoneIcon, cat: "Thực tiễn VN" },
  { id: "phong-ve-so-ket-luan", label: "Vậy Giờ Làm Gì? Phòng Vệ Số & Sự Thức Tỉnh", icon: ShieldCheckIcon, cat: "Hành động" },
];

interface DimensionOption {
  label: string;
  points: number;
  desc: string;
}

const SESAME_DIMENSIONS = [
  {
    id: "identity",
    name: "1. Đặc điểm nhân thân",
    desc: "Bằng cấp, nghề nghiệp, mức độ khai báo đời tư trần trụi",
    options: [
      { label: "Khai báo tối giản (ẩn danh)", points: 50, desc: "Bị nghi ngờ thiếu minh bạch, điểm thấp" },
      { label: "Bằng cử nhân + Thẻ nhân viên cty vừa", points: 100, desc: "Xác thực danh tính cơ bản" },
      { label: "Bằng Tiến sĩ/Thạc sĩ + Quản lý tập đoàn lớn", points: 160, desc: "Độ uy tín danh nghĩa cực cao trong mắt thuật toán" },
    ],
  },
  {
    id: "financial",
    name: "2. Năng lực tài chính",
    desc: "Nhà phố, xe hơi, số dư ngân hàng và tài sản cố định",
    options: [
      { label: "Công nhân ở trọ, đi xe buýt", points: 40, desc: "Bị thuật toán gán mác rủi ro cao" },
      { label: "Nhân viên văn phòng, có sổ tiết kiệm", points: 100, desc: "Dòng tiền ổn định trung bình" },
      { label: "Sở hữu BĐS, xe sang liên kết Alipay", points: 180, desc: "Thượng lưu mặc định được xem là uy tín" },
    ],
  },
  {
    id: "history",
    name: "3. Lịch sử tín dụng",
    desc: "Sử dụng ví trả sau Huabei và trả nợ đúng hạn",
    options: [
      { label: "Chưa từng vay / Trễ hạn nợ vặt", points: 40, desc: "Hồ sơ mờ nhạt hoặc bị trừ điểm ngầm" },
      { label: "Dùng ví trả sau đều đặn, trả đúng hạn", points: 120, desc: "Khách hàng tiêu dùng kiểu mẫu" },
      { label: "Lịch sử thanh toán hoàn hảo 5 năm liên tiếp", points: 180, desc: "Hạng tín dụng vàng" },
    ],
  },
  {
    id: "network",
    name: "4. Mạng lưới quan hệ",
    desc: "Thuật toán soi điểm số danh bạ bạn bè ('Ngưu tầm ngưu, mã tầm mã')",
    options: [
      { label: "Bạn bè nhiều người nợ nần, chây ì", points: 30, desc: "Bị kéo tụt điểm theo đàn vì chơi với người nợ xấu" },
      { label: "Bạn bè bình thường (điểm 600-650)", points: 90, desc: "Mức cân bằng trung tính" },
      { label: "Danh bạ toàn tinh hoa, đại gia điểm 800-900", points: 160, desc: "Được thuật toán kéo điểm uy tín lên vù vù" },
    ],
  },
  {
    id: "behavior",
    name: "5. Hành vi & Sở thích (Big Data)",
    desc: "Phân loại giỏ hàng Taobao / Tmall: Bỉm sữa vs Game/Bia rượu",
    options: [
      { label: "Mua game, đồ chơi người lớn, nạp quán net", points: 30, desc: "Gán nhãn 'lối sống không lành mạnh / trẻ trâu'" },
      { label: "Mua sắm tiêu dùng tổng hợp bình thường", points: 80, desc: "Không có tín hiệu hành vi đặc thù" },
      { label: "Thường xuyên mua tã bỉm, sữa, sách vở", points: 140, desc: "Gán nhãn 'người có trách nhiệm gia đình', cộng điểm" },
    ],
  },
];

export function TraiSucVatKyThuatSoDigitalArticle() {
  const [selectedOptions, setSelectedOptions] = useState<number[]>([1, 1, 1, 1, 1]);
  
  const currentScore = 350 + selectedOptions.reduce((acc, optIdx, dimIdx) => {
    return acc + SESAME_DIMENSIONS[dimIdx].options[optIdx].points;
  }, 0);

  const [poll1Vote, setPoll1Vote] = useState<number | null>(null);
  const [poll1Counts, setPoll1Counts] = useState<number[]>([2180, 145, 87]);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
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

  const toggleCheck = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const privacyScore = Object.values(checkedItems).filter(Boolean).length;

  return (
    <BlogArticleShell sections={SECTIONS} themeColor="indigo" readTime="35 phút đọc">
      {/* ============================================================ */}
      {/* SECTION 0: LỜI MỞ ĐẦU & GIẤC MỘNG VĨ CUỒNG                  */}
      {/* ============================================================ */}
      <ArticleSection
        id="mo-dau-orwell"
        title="Lời Mở Đầu: Trại Súc Vật Kỹ Thuật Số (Digital Panopticon)"
        subtitle="Từ giấc mơ số hóa toàn diện đến nguy cơ tập trung quyền lực giám sát tuyệt đối vào một điểm nút."
        badge="Dẫn nhập"
        icon={SparklesIcon}
      >
        <ArticleCard variant="indigo">
          <div className="space-y-1 mb-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">George Orwell • Animal Farm</div>
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">Là cơn ác mộng hay địa đàng trần gian?</h3>
          </div>
          <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20 font-sans italic text-sm text-foreground/90 space-y-1 my-2">
            <div>“All animals are equal but some animals are more equal than others.”</div>
            <div className="text-xs text-muted-foreground font-sans not-italic">*(Tất cả súc vật đều bình đẳng nhưng có vài con khác lại bình đẳng hơn phần còn lại)*</div>
          </div>
          <ArticleParagraph>
            Cái hệ thống chấm điểm công dân mà Bộ Công An đang thèm khát bê về đất nước này liệu có thực sự là một <strong>Dystopia đời thực</strong> khi mọi hành vi cử chỉ của con người bị biến thành một chuỗi robot chỉ biết răm rắp làm theo mệnh lệnh từ hệ thống vô hồn vốn bị thao túng bởi tầng lớp tinh hoa chính trị?
          </ArticleParagraph>
          <ArticleParagraph>
            Hay vốn dĩ cái thứ giấc mơ mà Tô Lâm thèm khát để gom toàn bộ dữ liệu số của 100 triệu người vào tay mình và bắt đầu nhen nhóm thực hiện nền độc tài kỹ thuật số có thể trở thành hiện thực trong triều đại của mình?
          </ArticleParagraph>
          <ArticleCallout variant="danger" title="Nhận định cốt lõi của tác giả">
            Không, đó chỉ là <strong>một giấc mộng vĩ cuồng</strong> mà bản thân “nó” cũng không hiểu biết rằng: <strong>Đến Trung Quốc cũng không thể kham nổi</strong>.
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 1: GIẢI MÃ HUYỀN THOẠI SOCIAL CREDIT                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="giai-ma-huyen-thoai"
        title="Hệ Thống Kiểm Soát Công Dân Ở Trung Quốc: Giải Mã Huyền Thoại vs Thực Tế"
        subtitle="Tách bạch huyền thoại truyền thông phương Tây về điểm số toàn dân với thực tế phân mảnh của hạ tầng tín dụng Trung Quốc."
        badge="Phần 1"
        icon={EyeIcon}
      >
        <ArticleParagraph>
          Khi tra cứu bằng từ khóa <em>“Social Credit in China”</em>, thường mày chỉ thấy đúng một nội dung duy nhất theo mô-típ: Một bảng điểm thần thánh 3 chữ số với cả đống camera nhận diện khuôn mặt và những hình ảnh mang tính chất bêu rếu người đi đường vì vi phạm luật giao thông, rồi kết luận đó là <strong>Hệ thống Tín dụng Xã hội (Social Credit System)</strong>.
        </ArticleParagraph>
        <ArticleParagraph>
          Có điều là: <strong>Nó hoàn toàn sai bét.</strong>
        </ArticleParagraph>

        <ArticleCallout variant="warning" title="Bối cảnh lịch sử 1990-2000: Bùng nổ kinh tế & Khủng hoảng niềm tin">
          Để hiểu rõ ngọn ngành, trước tiên cần phải quay về thời kỳ những năm 1990-2000. Lúc đó, Trung Quốc từ một nước thế giới thứ ba nghèo rớt mồng tơi bỗng vụt lên phát triển nhanh chóng mặt kể từ khi Đặng Tiểu Bình thực hiện chính sách mở cửa <em>“mèo đen mèo trắng, miễn là bắt được chuột”</em>.
          Hàng triệu người trẻ sinh ra trong vòng ảnh hưởng của chính sách một con vào những năm 1980 trở thành lực lượng lao động chính tạo ra của cải và làm nền cho thời kỳ bùng nổ kinh tế. Chi phí nhân công thấp đến mức rẻ mạt: nếu mày không chấp nhận, một người từ Sơn Đông, Quý Châu hay Cam Túc sẵn sàng chịu vắt khô 12h/ngày với mức lương bằng 8h.
        </ArticleCallout>

        <ArticleParagraph>
          Điều đó thu hút các công ty nước ngoài đến mở nhà máy, xưởng xí nghiệp để đầu tư lợi nhuận ngược vào đất nước tỷ dân. Sự tăng trưởng nhanh khủng khiếp này được thể hiện bằng con số GDP đẹp mã, nhưng <strong>lòng tin xã hội lúc này hoàn toàn vỡ vụn</strong> khi dân quê rời bỏ làng xóm để di cư lên thành phố, ở trong chung cư cao tầng, làm việc sấp mặt để trả tiền thuê nhà và không hề biết mặt hàng xóm của mình là ai.
        </ArticleParagraph>
        <ArticleParagraph>
          Khi các công nhân bắt đầu đến độ tuổi nghỉ hưu, lao động Trung Quốc trở nên đắt đỏ hơn vì cán cân cung cầu bắt đầu lệch pha. Để duy trì tăng trưởng, Trung Quốc cần chuyển dịch từ sản xuất sang tiêu dùng mua sắm. Nhưng chỉ mới có <strong>1/5 dân số</strong> có ghi nhận trong hệ thống tín dụng ngân hàng truyền thống! WeChat và Alipay đã thay thế tài khoản ngân hàng để thực hiện cho vay tín dụng mà hệ thống ngân hàng không tiếp cận được.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-5">
          <ArticlePillarCard
            pillarNumber="1"
            title="Đại án Sữa độc Melamine 2008 & Khủng hoảng đạo đức"
            badgeColor="red"
          >
            <ArticleParagraph className="text-xs">
              Vụ bê bối sữa Tam Lộc (Sanlu), Mengniu, Yili, Yashili pha hợp chất Melamine khiến <strong>53.000 trẻ mắc bệnh, 12.800 trẻ nhập viện và 4 trẻ tử vong</strong> vì sỏi thận và suy thận. Bê bối để lại vết sẹo đạo đức sâu sắc đến tận hôm nay. Cùng với đại dịch SARS 2003, sập trường học “đậu phụ” động đất Tứ Xuyên 2008, tai nạn tàu cao tốc Ôn Châu 2011, dân chúng hoàn toàn mất niềm tin vào sự liêm chính của quan chức.
            </ArticleParagraph>
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="2"
            title="Quy luật: Quyền lực tuyệt đối đi kèm Trách nhiệm tuyệt đối"
            badgeColor="purple"
          >
            <ArticleParagraph className="text-xs">
              Trong chế độ độc tài không có phe đối lập để làm vật tế thần đổ lỗi. Để tránh bị chỉ trích trực tiếp mỗi khi xảy ra sự cố, Thường Vụ Bộ Chính Trị Trung Ương chọn giải pháp <strong>“ủy quyền” (Fragmentation / Outsource)</strong>: Ban hành các văn bản quy hoạch mơ hồ kiểu kiến trúc sư vẽ phác thảo, rồi bắt chính quyền địa phương (các kỹ sư) tự thi công mò mẫm.
            </ArticleParagraph>
          </ArticlePillarCard>
        </div>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-02.jpg"
          alt="China's new party Central Committee"
          caption="Who's in, who's out of China's new party Central Committee | Reuters"
        />

        <ArticleCard variant="indigo">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Vụ dịch sai thế kỷ: Chữ 'Mã' (Code/ID) bị biến thành 'Score' (Điểm số)</h3>
          </div>
          <ArticleParagraph>
            Ngày 14/06/2014, Quốc vụ viện Trung Quốc ban hành <em>“Đề cương quy hoạch xây dựng hệ thống tín dụng xã hội 2014-2020”</em> (社会信用体系建设规划纲要) dài ~16.000 chữ với ngôn ngữ khô như ngói. Trong đó có cụm từ:
          </ArticleParagraph>
          <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20 font-mono text-xs space-y-1.5 my-2">
            <div><strong>统一社会信用代码</strong> (<em>Tǒngyī Shèhuì Xìnyòng Dàimǎ</em>): <strong>“Mã số tín dụng xã hội thống nhất”</strong>.</div>
            <div>Chữ <strong>“Mã” (代码 - Dàimǎ)</strong> nghĩa là <em>Code / ID</em> (tương tự Mã số thuế hay Số An sinh xã hội cấp cho tổ chức, doanh nghiệp, công dân để định danh dữ liệu), hoàn toàn <strong>KHÔNG PHẢI là Score / Điểm số</strong>.</div>
          </div>
          <ArticleParagraph>
            Đến ngày 25/04/2015, tờ nhật báo lớn nhất Hà Lan <em>De Volkskrant</em> đăng bài phỏng vấn học giả Rogier Creemers với tiêu đề <em>“China krijgt ‘sociaal krediet’ voor alle burgers”</em>. Creemers không hiểu Hán tự nên đánh đồng giữa “Credit Code” với “Credit Score” và diễn giải thành: <em>“Mỗi công dân sẽ có một con số duy nhất quyết định mọi thứ trong đời”</em>.
          </ArticleParagraph>
          <ArticleParagraph>
            Các tờ báo tiếng Anh lớn như <em>Wired, BBC, The Guardian</em> lập tức vồ lấy tin này mà không kiểm tra bản gốc. Một chuyên viên ACLU là Jay Stanley viết bài cảnh báo <em>“China’s Nightmarish Citizen Scores Are a Warning for Americans”</em> (5/10/2015). Đỉnh điểm là năm 2018, Phó Tổng thống Mỹ Mike Pence tại Viện Hudson đã trích dẫn hệ thống này như một công cụ Orwellian toàn trị. Dù sau này Jeremy Daum (<em>China Law Translate</em>) và chính Creemers đã lên tiếng đính chính, nhưng tin vịt đã lan truyền khắp thế giới.
          </ArticleParagraph>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-03.jpg"
          alt="How China Is Using Big Data to Create a Social Credit Score"
          caption="How China Is Using Big Data to Create a Social Credit Score | Time.com"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: 3 MẢNG KIỂM SOÁT & JACK MA BỊ 'THIẾN'             */}
      {/* ============================================================ */}
      <ArticleSection
        id="3-mang-kiem-soat"
        title="Sự Thật Trần Trụi: 3 Mảng Kiểm Soát Ở Trung Quốc & Jack Ma Bị 'Thiến' Quyền Lực"
        subtitle="Ba trụ cột Sesame Credit, danh sách đen Laolai của Tòa án Tối cao và bài học quyền lực khi Ant Group bị siết cổ."
        badge="Phần 2"
        icon={LayersIcon}
      >
        <ArticleParagraph>
          Ở Trung Quốc, cái gọi là hệ thống “niềm tin công chúng” thực chất được chia làm <strong>3 mảng hoàn toàn riêng biệt</strong>:
        </ArticleParagraph>

        {/* 3 Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5">
          <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/20 space-y-2">
            <Badge variant="info" size="sm" className="font-mono text-[10px]">Mảng 1: Tài chính tư nhân</Badge>
            <h4 className="text-sm font-bold text-foreground">Sesame Credit (Alipay)</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Năm 2015, PBoC cấp phép cho 8 cty tư nhân (Ant Financial, Tencent) chạy thử nghiệm chấm điểm tín dụng cá nhân 350-950 điểm dựa trên 5 chiều dữ liệu tiêu dùng Taobao/Alipay để miễn tiền đặt cọc thuê xe, khách sạn.
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20 space-y-2">
            <Badge variant="destructive" size="sm" className="font-mono text-[10px]">Mảng 2: Tòa án Tối cao</Badge>
            <h4 className="text-sm font-bold text-foreground">Hệ thống Laolai (失信被执行人)</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Danh sách con nợ già mồm trốn thi hành án dân sự (*zxgk.court.gov.cn*). Chặn mua vé máy bay, tàu cao tốc theo logic <em>If/Then</em> lập trình đơn thuần khi có lệnh tòa án, không cần AI suy diễn.
            </p>
          </div>

          <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 space-y-2">
            <Badge variant="success" size="sm" className="font-mono text-[10px]">Mảng 3: Doanh nghiệp & Quan chức</Badge>
            <h4 className="text-sm font-bold text-foreground">Danh sách Đỏ / Đen DN</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mục tiêu gốc của hệ thống: Phạt cty gian lận an toàn xây dựng, trốn thuế, hạn chế đấu thầu; và công cụ chính trị ép các hãng hàng không quốc tế đổi tên Đài Loan năm 2018.
            </p>
          </div>
        </div>

        {/* Sesame Credit Simulator */}
        <ArticleCard variant="indigo">
          <div className="space-y-1 mb-3">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">Trải nghiệm tương tác thuật toán</div>
            <h3 className="text-sm sm:text-base font-bold text-foreground">Mô phỏng 5 Chiều Dữ Liệu Chấm Điểm Sesame Credit (Ant Group / Alipay)</h3>
            <p className="text-xs text-muted-foreground">Tự tay điều chỉnh 5 tiêu chí để xem thuật toán xếp hạng và mở khóa đặc quyền xã hội</p>
          </div>
          <div className="space-y-5">
            {SESAME_DIMENSIONS.map((dim, dimIdx) => (
              <div key={dim.id} className="space-y-2 border-b border-border/40 pb-3 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-xs font-bold text-foreground">{dim.name}</span>
                  <span className="text-[11px] text-muted-foreground italic">{dim.desc}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {dim.options.map((opt, optIdx) => {
                    const isSelected = selectedOptions[dimIdx] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => {
                          const next = [...selectedOptions];
                          next[dimIdx] = optIdx;
                          setSelectedOptions(next);
                        }}
                        className={cn(
                          "p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer",
                          isSelected
                            ? "border-indigo-500 bg-indigo-500/15 text-foreground font-semibold shadow-xs ring-1 ring-indigo-500/30"
                            : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted/60"
                        )}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="truncate">{opt.label}</span>
                          <span className="font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-400">+{opt.points}đ</span>
                        </div>
                        <div className="text-[10px] opacity-80 line-clamp-2">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Score Output Banner */}
            <div className="p-4 rounded-2xl border border-indigo-300 dark:border-indigo-500/40 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-transparent flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider">Điểm tín dụng Sesame giả lập:</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold font-mono text-indigo-700 dark:text-indigo-400">{currentScore}</span>
                  <span className="text-xs text-muted-foreground font-mono">/ 950 điểm</span>
                  <Badge variant="outline" className="ml-2 font-mono text-xs">
                    {currentScore >= 750 ? "Hạng Kim Cương (VIP)" : currentScore >= 650 ? "Hạng Ưu Tú" : currentScore >= 550 ? "Hạng Trung Bình" : "Hạng Thấp"}
                  </Badge>
                </div>
              </div>
              <div className="text-right text-xs space-y-1">
                <div className="font-semibold text-foreground">Đặc quyền được mở khóa:</div>
                <div className="text-muted-foreground text-[11px]">
                  {currentScore >= 700
                    ? "Thuê xe hơi không cọc, đặt phòng KS cao cấp, hỗ trợ visa nhanh Singapore/Luxembourg"
                    : currentScore >= 600
                    ? "Thuê xe đạp & sạc dự phòng không cần cọc, vay tiêu dùng lãi suất thấp"
                    : "Phải đặt cọc 100% tiền mặt cho mọi dịch vụ, giới hạn hạn mức tín dụng"}
                </div>
              </div>
            </div>
          </div>
        </ArticleCard>

        {/* Bund Summit & Jack Ma's downfall */}
        <ArticleCard variant="purple">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Vụ sụp đổ IPO Ant Group 37 Tỷ USD: Jack Ma chê Ngân hàng là 'Tiệm cầm đồ'</h3>
          </div>
          <ArticleParagraph>
            Ngày 24/10/2020, tại Hội nghị Thượng đỉnh Bến Thượng Hải (Bund Summit), Jack Ma đang chuẩn bị cho thương vụ IPO lớn nhất lịch sử nhân loại (37 tỷ USD). Trước mặt toàn bộ giới quản lý tài chính cấp cao, Jack Ma tuyên bố ngân hàng nhà nước có <em>“tư duy tiệm cầm đồ”</em> (chỉ cho vay khi có tài sản thế chấp) và gọi Hiệp ước Basel là <em>“câu lạc bộ của người già”</em>.
          </ArticleParagraph>
          <ArticleParagraph>
            Nhưng ở Trung Quốc, ngân hàng là con đẻ của Đảng, là mạch máu chế độ. Ngày 03/11/2020 (chỉ 48h trước giờ lên sàn), Bắc Kinh đình chỉ IPO của Ant Group, Jack Ma bị “mời uống trà”. Sau đó, Ant Group bị ép tái cơ cấu, bẻ gãy độc quyền dữ liệu và chia sẻ thông tin cho <strong>Baihang Credit (百行征信)</strong> do Hiệp hội Tài chính Internet Quốc gia (NIFA - cánh tay nối dài của PBoC) nắm 36% cổ phần chi phối, 8 cty tư nhân mỗi bên chỉ được 8%.
          </ArticleParagraph>
        </ArticleCard>

        {/* Case Study Xu Xiaodong */}
        <ArticleCard variant="amber">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Hồ sơ Laolai: Vụ án võ sĩ Từ Hiểu Đông (Xu Xiaodong)</h3>
          </div>
          <ArticleParagraph>
            Truyền thông phương Tây thêu dệt Từ Hiểu Đông bị “hạ điểm tín dụng” vì phát biểu về biểu tình Hồng Kông tháng 8/2019 nên bị cấm đi máy bay và phải đi tàu chậm 36 tiếng. Sự thật trần trụi: Tháng 5/2019, Từ Hiểu Đông bị đại sư Thái Cực Quyền Trần Tiểu Vượng kiện tội phỉ báng. Tòa xử Từ Hiểu Đông thua kiện, bắt bồi thường 400.000 NDT (~60.000 USD) và xin lỗi công khai. Do từ chối thi hành án, họ Từ bị đưa vào danh sách <strong>Laolai của Tòa án Tối cao</strong> và áp dụng biện pháp “Hạn chế tiêu dùng cao” (cấm máy bay, tàu cao tốc, khách sạn hạng sang).
          </ArticleParagraph>
        </ArticleCard>

        {(() => {
          const qText = "Ở Trung Quốc, ngân hàng là con đẻ của Đảng, là mạch máu của chế độ. Chửi ngân hàng nhà nước là 'tiệm cầm đồ' chẳng khác nào tát thẳng vào mặt giới lãnh đạo Bắc Kinh. Jack Ma đã phạm vào nguyên tắc sống còn: Đảng lãnh đạo mọi thứ.";
          return (
            <ArticleQuote
              quote={qText}
              context="Phân tích vụ bẻ gãy quyền lực Ant Group (Bocchi981)"
              copied={copiedQuote === "jack-ma-quote"}
              onCopy={() => handleCopy(qText, "jack-ma-quote")}
            />
          );
        })()}

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-04.jpg"
          alt="The Messy Truth About Social Credit"
          caption="The Messy Truth About Social Credit | ChinaFile"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: THÍ NGHIỆM VINH THÀNH (RONGCHENG)                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="black-mirror-vinh-thanh"
        title="Black Mirror Ngoài Đời Thực: Thí Nghiệm Vinh Thành & Cỗ Máy Chạy Bằng Cơm"
        subtitle="Thất bại của mô hình chấm điểm đạo đức 1.000 điểm tại Vinh Thành và sự trỗi dậy của bệnh thành tích hình thức."
        badge="Phần 3"
        icon={FlameIcon}
      >
        <ArticleParagraph>
          Tập phim nổi tiếng <em>Nosedive</em> trong series Black Mirror thực chất lấy cảm hứng từ chính thí nghiệm có thật tại <strong>thành phố Vinh Thành (Rongcheng, tỉnh Sơn Đông)</strong> với nửa triệu dân khi quan chức nơi đây cố gắng hiện thực hóa bảng điểm như game online.
        </ArticleParagraph>

        {/* 4 Tier Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 text-center">
            <div className="font-mono font-bold text-emerald-800 dark:text-emerald-300 text-base">Hạng AAA</div>
            <div className="text-[11px] text-muted-foreground">&gt; 1050 điểm</div>
            <div className="text-xs font-semibold text-foreground mt-1">Công dân gương mẫu</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Giảm giá tiền sưởi mùa đông, vay ưu đãi</div>
          </div>
          <div className="p-3.5 rounded-xl border border-blue-300 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 text-center">
            <div className="font-mono font-bold text-blue-800 dark:text-blue-300 text-base">Hạng A</div>
            <div className="text-[11px] text-muted-foreground">960 - 1049 điểm</div>
            <div className="text-xs font-semibold text-foreground mt-1">Dân thường</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Hưởng dịch vụ công bình thường</div>
          </div>
          <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 text-center">
            <div className="font-mono font-bold text-amber-800 dark:text-amber-300 text-base">Hạng B</div>
            <div className="text-[11px] text-muted-foreground">850 - 959 điểm</div>
            <div className="text-xs font-semibold text-foreground mt-1">Đối tượng theo dõi</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Hạn chế tiếp cận một số khoản vay</div>
          </div>
          <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-950/20 text-center">
            <div className="font-mono font-bold text-rose-800 dark:text-rose-300 text-base">Hạng C & D</div>
            <div className="text-[11px] text-muted-foreground">&lt; 849 điểm</div>
            <div className="text-xs font-semibold text-foreground mt-1">Đáy xã hội</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">Bêu rếu trên màn hình LED, cấm thi công chức</div>
          </div>
        </div>

        <ArticleCallout variant="info" title="Nghịch lý: Cỗ máy 4.0 nhưng vận hành 100% 'chạy bằng cơm'">
          Không hề có AI thần thánh chấm điểm tự động 24/7. Hệ thống Vinh Thành dựa vào đội quân các bà hàng xóm, tổ trưởng tổ dân phố mang tên mỹ miều <strong>“Người thu thập thông tin” (Information Collector)</strong> thuộc dự án <em>Tuyết Lượng (Sharp Eyes - 雪亮)</em>:
          <ul className="list-disc pl-5 mt-2 space-y-1 text-xs">
            <li>Không dọn chuồng gà / chó ị bậy: <strong>Trừ 5 điểm</strong></li>
            <li>Cãi nhau to tiếng làm ồn hàng xóm: <strong>Trừ 5 điểm</strong></li>
            <li>Không về thăm bố mẹ già (thiếu hiếu thảo): <strong>Trừ 10 điểm</strong></li>
            <li>Mua nhiều rượu ngoại: <strong>Bị gán mác lối sống không lành mạnh, trừ điểm</strong></li>
            <li>Đi khiếu kiện vượt cấp lên trung ương đòi đất: <strong>Trừ điểm nặng tội gây rối</strong></li>
            <li>Hiến máu, dọn tuyết, chỉ điểm nhà bên cạnh: <strong>Cộng điểm</strong></li>
          </ul>
        </ArticleCallout>

        <ArticleParagraph>
          Tất cả thông tin được ghi chép <strong>thủ công bằng sổ tay</strong>, đem về phường gõ cạch cạch vào máy tính. Hệ thống biến đạo đức thành một <strong>sàn diễn Formalism</strong>: Người dân đua nhau “diễn” vai người tốt trước mặt cán bộ chấm điểm để kiếm cái voucher giảm giá tiền sưởi ấm mùa đông, trong khi lòng thì nơm nớp sợ hãi và phải biếu xén quà cáp cho tổ trưởng dân phố.
        </ArticleParagraph>
        <ArticleParagraph>
          Đến giai đoạn 2019-2020, chính quyền trung ương Bắc Kinh nhận thấy mô hình Vinh Thành gây hỗn loạn và xói mòn tính chính danh của pháp luật nên đã <strong>ra lệnh tuýt còi</strong>. Trung ương muốn quản lý bằng <strong>Pháp trị (Rule by Law)</strong> chứ không muốn Đức trị phong kiến lai căng công nghệ làm loạn kỷ cương.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-05.jpg"
          alt="Social Credit System in China and its implications"
          caption="Social Credit System in China and its implications | by Archana Matela | Medium"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: ẢO TƯỞNG REAL-TIME & KIẾN TRÚC HỆ THỐNG           */}
      {/* ============================================================ */}
      <ArticleSection
        id="kien-truc-he-thong"
        title="Tham Vọng Sao Chép & Bài Toán Kiến Trúc Hệ Thống: Phân Tán vs Tập Trung"
        subtitle="Vì sao hệ thống giám sát thời gian thực toàn quốc thất bại về mặt kỹ thuật nếu gom toàn bộ dữ liệu về một máy chủ trung tâm."
        badge="Phần 4"
        icon={CpuIcon}
      >
        <ArticleParagraph>
          Căn bệnh xuất phát từ các chuyến thăm của Bộ Công An sang Trung Quốc trong khuôn khổ “Dự án 06” và Trung tâm Dữ liệu Quốc gia. Phía Trung Quốc thường dắt khách sang Vinh Thành hay Hàng Châu cho xem giao diện (UI) lấp lánh với hàng nghìn camera nhận diện, nhưng giấu nhẹm đội quân “chạy bằng cơm” phía sau.
        </ArticleParagraph>
        <ArticleParagraph>
          Giới lãnh đạo nảy sinh ảo tưởng: Nghĩ rằng chỉ cần cài cái app vào máy quy mô 100 triệu dân là xã hội sẽ răm rắp nghe lời. Nhưng làm sao quy đổi hành vi <em>“vượt đèn đỏ”</em> và hành vi <em>“trễ hạn trả nợ ngân hàng”</em> ra cùng một đơn vị điểm?
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-06.jpg"
          alt="Is China's Social Credit System a Black Mirror Dystopian Scenario?"
          caption="Is China's Social Credit System a 'Black Mirror' Dystopian Scenario? - Saigoneer"
        />

        <div className="p-5 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-card/80 space-y-3 my-4">
          <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
            <CpuIcon className="size-4" />
            <span>Cách hệ thống thực tế bắt buộc phải vận hành theo Khoa học Máy tính (CAP Theorem & Silos):</span>
          </div>
          <ArticleParagraph className="text-xs">
            Nếu thiết kế hệ thống tập trung gom 1.4 tỷ bản ghi vào một cục database và cập nhật điểm theo thời gian thực mỗi giây thì đốt hết cụm server của AWS lẫn Google cũng không chạy nổi. Thực tế bắt buộc phải dùng <strong>Kiến trúc hướng sự kiện (Event-Driven)</strong>, <strong>Điện toán biên (Edge Computing)</strong> và <strong>Xử lý bất đồng bộ (Asynchronous Batch Processing)</strong>:
          </ArticleParagraph>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
              <div className="font-bold text-foreground mb-1">1. Edge Processing tại camera</div>
              <p className="text-muted-foreground text-[11px]">
                Camera AI nhận diện biển số & khuôn mặt tại chỗ, chỉ gửi gói tin JSON bé tí tẹo (ID, thời gian, mã lỗi) về máy chủ giao thông để tránh nghẽn băng thông mạng.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
              <div className="font-bold text-foreground mb-1">2. Batch Processing Silos</div>
              <p className="text-muted-foreground text-[11px]">
                Dữ liệu nằm ở các tháp riêng (Thuế, Tòa án, Giao thông) độc lập. Chỉ khi đạt ngưỡng cưỡng chế (nợ thuế quá hạn), Tòa án mới bắn API cập nhật Danh sách đen.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
              <div className="font-bold text-foreground mb-1">3. Query Check 1-bit siêu tốc</div>
              <p className="text-muted-foreground text-[11px]">
                Khi mua vé máy bay, hệ thống chỉ query đúng câu hỏi Yes/No: <em>“ID này có trong Blacklist không?”</em>. Phản hồi tính bằng mili-giây, scale được cho hàng tỷ giao dịch.
              </p>
            </div>
          </div>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: KỲ TÍCH ESTONIA: X-ROAD & SPLITKEY               */}
      {/* ============================================================ */}
      <ArticleSection
        id="bai-hoc-estonia-xroad"
        title="Kỳ Tích e-Estonia: Nền Tảng X-Road, Mật Mã SplitKey & Bẫy 'Quyền Lực Một Nửa'"
        subtitle="Đối chiếu kiến trúc phân quyền dịch vụ của Estonia với rủi ro công nghệ SplitKey khi khóa máy chủ nằm trong tay bộ máy an ninh."
        badge="Phần 5"
        icon={ServerIcon}
      >
        <ArticleParagraph>
          Tháng 6/2025, đoàn lãnh đạo cấp cao Việt Nam sang thăm trụ sở <strong>Cybernetica</strong> tại Estonia — cha đẻ của hệ thống <strong>X-Road</strong> và công nghệ định danh <strong>Smart-ID (SplitKey)</strong> nhằm đề xuất thành lập Tổ công tác chung (Joint Task Force).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-07.png"
          alt="Thủ tướng thăm công ty kiến trúc sư chính của chính phủ điện tử Estonia"
          caption="Chuyến thăm làm việc giữa đoàn chính phủ Việt Nam và lãnh đạo công ty Cybernetica tại Estonia (Báo Chính Phủ)"
        />

        <ArticleParagraph>
          Năm 1991, khi Liên Xô sụp đổ, Estonia bước ra với hai bàn tay trắng. Không có tiền xây siêu máy chủ tập trung, Thủ tướng Mart Laar phát động chiến dịch <strong>“Tiigrihüpe” (Cú nhảy của con hổ - Tiger Leap)</strong>. Nhận thấy các bộ ngành xây các <em>“ốc đảo dữ liệu” (Data Silos)</em> cát cứ, năm 2001 họ đẻ ra <strong>X-Road</strong> với triết lý: <strong>“The identity is central, but the data is distributed”</strong> (Định danh tập trung, nhưng dữ liệu phân tán).
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-5">
          <ArticleCard variant="emerald">
            <div className="space-y-1 mb-2">
              <Badge variant="success" size="sm" className="text-[10px]">Tư duy thể chế e-Estonia</Badge>
              <h3 className="text-sm font-bold text-foreground">RIA trực thuộc Bộ Kinh tế & Truyền thông</h3>
            </div>
            <ArticleParagraph className="text-xs">
              Cơ quan vận hành X-Road (RIA) trực thuộc <strong>Bộ Kinh tế</strong> (tư duy dịch vụ, coi dân là khách hàng để tối ưu dòng tiền và thủ tục). Tuyệt đối KHÔNG PHẢI Bộ Công An hay Nội Vụ (tư duy an ninh, coi dân là đối tượng tiềm năng cần giám sát).
            </ArticleParagraph>
            <ArticleParagraph className="text-xs mt-2">
              Để chống độc quyền, Estonia thành lập tổ chức phi lợi nhuận quốc tế <strong>NIIS</strong> cùng Phần Lan và Iceland để mở mã nguồn X-Road, ngăn chặn việc chính trị gia bí mật cài cửa sau (backdoor).
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="indigo">
            <div className="space-y-1 mb-2">
              <Badge variant="info" size="sm" className="text-[10px]">Mật mã học & Rủi ro</Badge>
              <h3 className="text-sm font-bold text-foreground">Công nghệ SplitKey & Quyền phủ quyết sự tồn tại</h3>
            </div>
            <ArticleParagraph className="text-xs">
              Khóa bí mật <code>K = k1 + k2</code> được tách đôi: <code>k1</code> nằm trong chip điện thoại người dân (Client-side), <code>k2</code> nằm trên server nhà nước cấp phép (Server-side). Không bao giờ hợp thể lại thành K ở bất kỳ đâu.
            </ArticleParagraph>
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-900 dark:text-rose-300 font-medium mt-2">
              <AlertTriangleIcon className="size-3.5 inline mr-1 text-warning align-text-bottom" />
              <strong>Mặt tối:</strong> Chính quyền nắm <code>k2</code> nắm <strong>“Quyền phủ quyết sự tồn tại” (The power to veto existence)</strong>. Chỉ cần đóng băng <code>k2</code> trên server, công dân bị tước quyền ký mọi giao dịch tài chính, đất đai, y tế ngay lập tức!
            </div>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-08.jpg"
          alt="Secure Login Guide: Protect Your Accounts & Digital Identity"
          caption="Secure Login Guide: Protect Your Accounts & Digital Identity"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <ArticleImage
            src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-09.png"
            alt="Split key architecture"
            caption="Sơ đồ mật mã học khóa chia tách SplitKey của Cybernetica"
          />
          <ArticleImage
            src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-10.jpg"
            alt="Smart-ID – e-estoniax.com"
            caption="Smart-ID – Nền tảng định danh số đạt chuẩn bảo mật cao nhất EU (e-estoniax.com)"
          />
        </div>

        <ArticleCard variant="purple">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Cuộc chiến tranh mạng 2007: KSI Blockchain & Đại sứ quán Dữ liệu (Data Embassy)</h3>
          </div>
          <ArticleParagraph>
            Năm 2007, sau khi di dời tượng đài lính Xô Viết, Estonia bị Nga tấn công DDoS khổng lồ làm sập toàn bộ web chính phủ, ngân hàng và ATM. Để sinh tồn, họ là nước đầu tiên áp dụng <strong>KSI Blockchain từ năm 2008</strong> (trước cả Bitcoin) để ghi log bất biến chống sửa đổi dữ liệu.
          </ArticleParagraph>
          <ArticleParagraph>
            Đồng thời họ lập ra <strong>“Đại sứ quán Dữ liệu” (Data Embassy) tại Luxembourg</strong> — máy chủ được công nhận là lãnh thổ chủ quyền quốc tế. Nếu thủ đô Tallinn bị tấn công vật lý, chính phủ vẫn có thể vận hành quốc gia từ Luxembourg theo tư duy <em>“State as a service, not a place”</em>.
          </ArticleParagraph>
          <ArticleParagraph className="text-xs text-muted-foreground mt-2">
            Nghiên cứu về <strong>Mật mã học hậu lượng tử (Post-quantum cryptography)</strong> trước năm 2030 cũng là lý do các quốc gia đang chạy đua thu thập sinh trắc học (vân tay, mống mắt, khuôn mặt) như một định danh vật lý bất biến khi RSA/ECC bị máy tính lượng tử bẻ gãy.
          </ArticleParagraph>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-11.jpg"
          alt="20 pictures of Soviet-era Estonia"
          caption="20 pictures of Soviet-era Estonia – Xuất phát điểm nghèo khó nhưng chuyển đổi số thành công nhờ minh bạch"
        />
        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-12.jpg"
          alt="X-road architecture data flow"
          caption="Kiến trúc trao đổi dữ liệu an toàn phi tập trung X-Road"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: THAM VỌNG SIÊU ỨNG DỤNG VNEID                    */}
      {/* ============================================================ */}
      <ArticleSection
        id="sieu-ung-dung-vneid"
        title="Tham Vọng Siêu Ứng Dụng VNeID: Gom Dữ Liệu Tập Trung & Triệt Tiêu Tiền Mặt"
        subtitle="Từ sinh trắc học ngân hàng Quyết định 2345 đến lộ trình tích hợp định danh, tài chính và hồ sơ công dân vào một điểm đơn."
        badge="Phần 6"
        icon={SmartphoneIcon}
      >
        <ArticleParagraph>
          Cách đây 5 năm, 60-70 triệu người dân bị cưỡng ép làm CCCD gắn chip giữa đại dịch COVID và sau đó là định danh mức 2 trên VNeID để Siêu bộ Công An nắm toàn bộ thông tin hành chính.
        </ArticleParagraph>
        <ArticleParagraph>
          Sắp tới là các đề xuất cấp <strong>Email, Mạng xã hội, Ví điện tử trên VNeID và định danh địa chỉ IP</strong> — sao chép mô hình WeChat của Trung Quốc để gom toàn bộ cuộc đời dân chúng về một sân nhà do Bộ Công An kiểm soát.
        </ArticleParagraph>

        {/* Comparison Table */}
        <Card className="overflow-hidden my-5">
          <Table framed striped density="compact">
            <Table.Header>
              <Table.Row>
                <Table.Head className="font-mono uppercase text-[11px]">Tiêu chí so sánh</Table.Head>
                <Table.Head className="font-mono uppercase text-[11px] text-success">
                  Mô hình Estonia (X-Road)
                </Table.Head>
                <Table.Head className="font-mono uppercase text-[11px] text-destructive">
                  Mô hình Siêu App VNeID (Dự án 06)
                </Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body className="text-xs">
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Cơ quan chủ quản</Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Bộ Kinh tế &amp; Truyền thông (Tư duy dịch vụ)
                </Table.Cell>
                <Table.Cell className="font-semibold text-destructive">
                  Bộ Công An (Tư duy an ninh &amp; giám sát)
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Kiến trúc dữ liệu</Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Phi tập trung (Decentralized Silos), X-Road làm cầu nối
                </Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Tập trung một cục (Single Point of Failure)
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Mã nguồn &amp; Giám sát</Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Mã nguồn mở (NIIS quốc tế), dân kiểm tra vết truy cập
                </Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Hộp đen bí mật quốc gia, không có cơ chế đối soát
                </Table.Cell>
              </Table.Row>
              <Table.Row>
                <Table.Cell className="font-semibold text-foreground">Động lực cốt lõi</Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Tiết kiệm 2% GDP chi phí giấy tờ hành chính
                </Table.Cell>
                <Table.Cell className="text-muted-foreground">
                  Thu gom dòng tiền kinh tế ngầm &amp; kiểm soát xã hội
                </Table.Cell>
              </Table.Row>
            </Table.Body>
          </Table>
        </Card>

        <ArticleCallout variant="danger" title="Mảnh ghép tài chính: Quyết định 2345 & Triệt tiêu kinh tế tiền mặt">
          <ArticleParagraph>
            Quyết định 2345 bắt buộc xác thực sinh trắc học khi chuyển tiền trên 10 triệu đồng cùng việc ép hộ kinh doanh dùng máy tính tiền kết nối dữ liệu thuế là để <strong>định danh từng đồng xu di chuyển trong nền kinh tế</strong>.
          </ArticleParagraph>
          <ArticleParagraph className="mt-2">
            Mục tiêu cuối cùng là <strong>triệt tiêu nền kinh tế tiền mặt (Cash Economy)</strong>. Khi tiền mặt biến mất, chỉ cần một cú nhấp chuột đóng băng tài khoản (như cách Canada từng phong tỏa 280 tài khoản ngân hàng của người biểu tình năm 2022) là đối tượng bị tê liệt toàn bộ sự sống.
          </ArticleParagraph>
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-13.jpg"
          alt="Getting Ahead: The Effect of China's Social Credit System"
          caption="Getting Ahead: The Effect of China's Social Credit System - CKGSB Knowledge"
        />

        <ArticleParagraph>
          Chiêu bài <strong>Gamification</strong> (game hóa điều chỉnh hành vi) ban đầu dùng mồi nhử “giảm thuế 10%” để dụ người dân tự nguyện khai báo 100% doanh thu. Nhưng bản chất của xếp hạng là phải có phân loại và nỗi sợ: Sau khi xã hội đã lệ thuộc, các quy định <strong>trừ điểm vi phạm</strong> chắc chắn sẽ được ban hành để phân tầng xã hội.
        </ArticleParagraph>
        <ArticleParagraph>
          Kết quả của sự học đòi nửa mùa này sẽ không tạo ra một Dystopia Cyberpunk 2077 ngầu lòi, mà sẽ tạo ra một <strong>trại súc vật phiên bản lỗi</strong>: lag lòi kèn, chắp vá, lỗi hệ thống thì dân chịu, dữ liệu bị bán tràn lan trên chợ đen, và trở thành công cụ tham nhũng vặt kỹ thuật số.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/trai-suc-vat-ky-thuat-so-digital/fig-14.jpg"
          alt="China just announced a new social credit law"
          caption="China just announced a new social credit law. Here's what it says. | MIT Technology Review"
        />
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 7: PHÒNG VỆ SỐ & SỰ THỨC TỈNH                        */}
      {/* ============================================================ */}
      <ArticleSection
        id="phong-ve-so-ket-luan"
        title="Vậy Giờ Làm Gì? Phòng Vệ Số & Sự Phản Kháng Thụ Động"
        subtitle="Thực hành vệ sinh dữ liệu cá nhân, giảm phụ thuộc thanh toán tập trung và giữ quyền tự chủ trước hạ tầng số."
        badge="Phần 7"
        icon={ShieldCheckIcon}
      >
        <ArticleParagraph>
          Con cháu sau này sẽ không chửi kẻ cai trị, vì bản chất con sói là phải ăn thịt. Nó sẽ chửi chính thế hệ cha ông: <strong>Tại sao thấy cái lồng sắt dựng lên sờ sờ mà vẫn ngoan ngoãn chui vào, thậm chí tranh nhau chui vào cho nhanh để được khen là công dân gương mẫu?</strong>
        </ArticleParagraph>
        <ArticleParagraph>
          Bi kịch lớn nhất chính là <strong>sự đồng thuận trong im lặng</strong> và tư duy “an phận thủ thường, tránh voi chẳng xấu mặt nào”.
        </ArticleParagraph>

        {(() => {
          const qText = "Dữ liệu là Máu, Tiền mặt là Oxy. Sự phản kháng thông minh bắt đầu từ việc không bao giờ để toàn bộ cuộc đời của bạn bị số hóa 100% vào tay kẻ khác.";
          return (
            <ArticleQuote
              quote={qText}
              context="Thông điệp phòng vệ số cho tương lai (Bocchi981)"
              copied={copiedQuote === "privacy-quote"}
              onCopy={() => handleCopy(qText, "privacy-quote")}
            />
          );
        })()}

        {/* Interactive Privacy Checklist */}
        <ArticleCard variant="indigo">
          <div className="space-y-1 mb-3">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">Bộ công cụ tự vệ</div>
            <h3 className="text-sm sm:text-base font-bold text-foreground">Bảng Tự Đánh Giá Phòng Vệ Số (Digital Privacy Self-Audit)</h3>
            <p className="text-xs text-muted-foreground">Tích chọn các biện pháp bạn đã và đang áp dụng để bảo vệ quyền riêng tư cá nhân</p>
          </div>
          <div className="space-y-3">
            {[
              { id: "cash", label: "Ưu tiên dùng tiền mặt cho các chi tiêu sinh hoạt hằng ngày khi có thể để giữ khoảng tối tài chính" },
              { id: "minimal_data", label: "Chỉ khai báo thông tin bắt buộc theo luật, tuyệt đối không nạp thêm dữ liệu tùy chọn trên app nhà nước" },
              { id: "separate_identities", label: "Tách biệt SIM rác / email ẩn danh cho các dịch vụ trực tuyến không trọng yếu" },
              { id: "secure_chat", label: "Không thảo luận chuyện nhạy cảm, tài chính trên Zalo hay các app trong nước" },
              { id: "device_security", label: "Bật mã hóa phần cứng, FaceID/TouchID và sao lưu dữ liệu quan trọng sang ổ cứng ngoại vi" },
            ].map((item) => (
              <label
                key={item.id}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer",
                  checkedItems[item.id]
                    ? "border-indigo-500 bg-indigo-500/10 text-foreground font-medium"
                    : "border-border/60 bg-muted/20 hover:bg-muted/40 text-muted-foreground"
                )}
              >
                <input
                  type="checkbox"
                  checked={!!checkedItems[item.id]}
                  onChange={() => toggleCheck(item.id)}
                  className="mt-0.5 rounded border-border text-indigo-600 focus:ring-indigo-500 size-4"
                />
                <span className="text-xs leading-relaxed">{item.label}</span>
              </label>
            ))}

            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between text-xs font-mono">
              <span>Điểm phòng vệ số của bạn:</span>
              <span className="font-bold text-indigo-700 dark:text-indigo-400">
                {privacyScore} / 5 ({privacyScore >= 4 ? "Rất Tốt" : privacyScore >= 2 ? "Tương Đối" : "Cần Cải Thiện Ngay"})
              </span>
            </div>
          </div>
        </ArticleCard>

        {/* Community Poll 1 */}
        <div className="my-6 p-5 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-card shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold font-mono text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
            <VoteIcon className="size-4" />
            <span>Khảo sát cộng đồng #1: Đánh giá nguy cơ</span>
          </div>
          <h4 className="text-sm font-bold text-foreground">
            Bạn lo ngại nhất điều gì khi toàn bộ dữ liệu (sinh trắc học, thuế, tài chính, giao thông) bị gom về một siêu cơ sở dữ liệu duy nhất?
          </h4>
          <div className="space-y-2">
            {[
              "Rò rỉ dữ liệu / Bán thông tin ra chợ đen cho tội phạm lừa đảo",
              "Bị đóng băng tài khoản & tước quyền giao dịch khi 'lệch sóng'",
              "Hệ thống cùi bắp, tắc nghẽn làm gián đoạn mọi thủ tục dân sinh",
            ].map((option, idx) => {
              const totalVotes = poll1Counts.reduce((a, b) => a + b, 0);
              const percentage = Math.round((poll1Counts[idx] / totalVotes) * 100);
              const isSelected = poll1Vote === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleVotePoll1(idx)}
                  className={cn(
                    "w-full relative overflow-hidden p-3 rounded-xl border text-left text-xs transition-all cursor-pointer",
                    isSelected
                      ? "border-indigo-500 bg-indigo-500/10 font-bold"
                      : "border-border/60 hover:border-indigo-500/40 bg-muted/20"
                  )}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-indigo-500/15 pointer-events-none transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                  <div className="relative flex items-center justify-between z-10">
                    <span>{option}</span>
                    <span className="font-mono text-[11px] font-bold text-muted-foreground ml-2">
                      {percentage}% ({poll1Counts[idx].toLocaleString()})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Closing takeaway */}
        <ArticleCard variant="indigo">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Lời kết & Tuyên ngôn của tác giả</h3>
          </div>
          <ArticleParagraph>
            Thay đổi không phải là cầm gậy gộc xuống đường để bị bắt bớ vô ích. Thay đổi bắt đầu từ một cái đầu lạnh, sự tỉnh ngộ và bất tuân dân sự thụ động: Giữ lại những khoảng tối riêng tư, bảo vệ con cái khỏi sự nô dịch số, và lan tỏa sự thật cho những người xung quanh.
          </ArticleParagraph>
          <ArticleParagraph>
            <strong>Tiếng cười là kẻ thù lớn nhất của sự sợ hãi.</strong> Khi người dân bắt đầu nhìn bộ máy cai trị với ánh mắt khinh bỉ (<em>“À, hóa ra tụi bay chỉ là lũ chủ tiệm cầm đồ đi đòi nợ thuê chứ viễn kiến cái mẹ gì”</em>), thì uy quyền của chế độ đó sụp đổ trong tâm trí họ. Một người dân đã khinh bỉ chính quyền thì không bao giờ có thể bị nô dịch hoàn toàn được nữa.
          </ArticleParagraph>
          <div className="text-xs text-muted-foreground italic mt-3 space-y-1 font-mono">
            <div>“Dẫu sao thì một ngọn đuốc nhỏ vẫn hơn là cả khu rừng chìm sâu trong bóng tối không có lấy nổi lời thỏ thẻ.”</div>
            <div className="font-bold text-foreground mt-2">— Bocchi981 (6 tháng 1 năm 2026)</div>
            <div className="text-rose-500 font-semibold text-[11px] mt-1">P/s: Muốn share bài nhớ đừng dùng Zalo.</div>
          </div>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
