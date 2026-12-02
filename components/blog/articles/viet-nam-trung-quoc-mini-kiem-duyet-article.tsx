"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SparklesIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ScaleIcon,
  BookOpenIcon,
  GlobeIcon,
  RadioIcon,
  CopyIcon,
  CheckIcon,
  VoteIcon,
  LayersIcon,
  AlertTriangleIcon,
  ExternalLinkIcon,
  LockIcon,
  FlameIcon,
  UsersIcon,
  CpuIcon,
  SlidersIcon,
  ArrowRightIcon,
  EyeIcon,
  HelpCircleIcon,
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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  { id: "mo-dau-ngu-ngon", label: "Cái bóng của người khổng lồ", icon: SparklesIcon, cat: "Dẫn nhập" },
  { id: "so-sanh-kiem-duyet", label: "Vạn Lý Hỏa Thành vs. Bức Tường Tre", icon: ShieldAlertIcon, cat: "Kỹ thuật kiểm duyệt" },
  { id: "vung-cam-va-phap-ly", label: "Chiếc lồng vô hình & Điều 331", icon: ScaleIcon, cat: "Chế tài & Chilling effect" },
  { id: "ngu-ngon-trai-suc-vat", label: "Chiếu rọi từ Trại Súc Vật", icon: BookOpenIcon, cat: "Ẩn dụ Orwell" },
  { id: "goc-nhin-da-chieu", label: "Bản sao hay lối đi riêng?", icon: GlobeIcon, cat: "Địa chính trị" },
  { id: "khao-sat-va-suy-ngam", label: "Khảo sát & Lời kết", icon: RadioIcon, cat: "Tương tác & Kết luận" },
];

interface ComparisonRow {
  aspect: string;
  china: string;
  vietnam: string;
  chinaRisk: "high" | "extreme";
  vietnamRisk: "medium" | "high";
}

const COMPARISON_DATA: ComparisonRow[] = [
  {
    aspect: "Nền tảng mạng xã hội",
    china: "Chặn 100% Big Tech phương Tây (Google, Meta, X, YouTube, Reddit).",
    vietnam: "Mở cửa với Big Tech phương Tây nhưng đặt văn phòng đại diện và ép tuân thủ luật nội địa.",
    chinaRisk: "extreme",
    vietnamRisk: "medium",
  },
  {
    aspect: "Cơ chế kiểm duyệt nội dung",
    china: "Bộ lọc tự động bằng AI cấp quốc gia, kiểm duyệt từ khóa cấp ISP ngay trên đường truyền.",
    vietnam: "Kết hợp đòn bẩy hành chính (gỡ bài trong 24h) + Lực lượng 47 và mạng lưới dư luận viên 'tác chiến'.",
    chinaRisk: "extreme",
    vietnamRisk: "high",
  },
  {
    aspect: "Định danh công dân số",
    china: "Hệ thống Real-Name Verification gắn liền số điện thoại, tài khoản ngân hàng và thẻ căn cước thế hệ 2.",
    vietnam: "Nghị định 147/2024/NĐ-CP bắt buộc xác thực số điện thoại/CCCD trên MXH, liên thông siêu CSDL VNeID.",
    chinaRisk: "extreme",
    vietnamRisk: "high",
  },
  {
    aspect: "Chế tài đối với tiếng nói phản biện",
    china: "Tội 'Kích động lật đổ chính quyền', biến mất cưỡng bức, trừ điểm uy tín công dân (Laolai).",
    vietnam: "Điều 331 BLHS (Lợi dụng các quyền tự do dân chủ) & Điều 117 BLHS (Chống phá Nhà nước).",
    chinaRisk: "extreme",
    vietnamRisk: "high",
  },
  {
    aspect: "Mức độ phụ thuộc kinh tế toàn cầu",
    china: "Thị trường nội địa khổng lồ (1,4 tỷ dân), có thể duy trì hệ sinh thái cô lập tương đối.",
    vietnam: "Phụ thuộc sống còn vào FDI phương Tây, xuất khẩu và chuỗi cung ứng toàn cầu.",
    chinaRisk: "high",
    vietnamRisk: "medium",
  },
];

const ORWELL_FIGURES = [
  {
    character: "Heo Squealer (Kẻ bẻ cong sự thật)",
    role: "Bộ máy tuyên truyền & Định hướng dư luận",
    bookQuote: "Không ai trong các bạn muốn ông Jones quay lại, phải không?",
    realityAnalogy:
      "Nghệ thuật 'Newspeak': Biến phản biện xã hội thành 'chống phá', biến thắc mắc về minh bạch ngân sách thành 'âm mưu diễn biến hòa bình', luôn hù dọa quần chúng bằng bóng ma mất ổn định.",
    color: "amber",
  },
  {
    character: "Bầy cừu đồng thanh (The Sheep)",
    role: "Lực lượng 47, Dư luận viên & Bot mồm",
    bookQuote: "Bốn chân tốt, hai chân xấu! Bốn chân tốt, hai chân xấu!",
    realityAnalogy:
      "Mỗi khi có biến cố xã hội bùng nổ, bầy cừu được lệnh đồng thanh 'be be' để át đi tiếng nói chất vấn. Trên mạng xã hội, đó là bão bình luận công kích cá nhân và spam báo cáo vi phạm.",
    color: "red",
  },
  {
    character: "Ngựa Boxer (Sự ngây thơ tận tụy)",
    role: "Quần chúng lao động cần cù nhưng thiếu phản biện",
    bookQuote: "Tôi sẽ làm việc chăm chỉ hơn! Đồng chí Napoleon luôn luôn đúng!",
    realityAnalogy:
      "Tầng lớp dân sự chỉ biết cắm đầu mưu sinh, tin tưởng tuyệt đối vào lời hứa của lãnh đạo, cho đến ngày gặp phải bất công cá nhân (đền bù đất đai, tai nạn công lý) thì mới vỡ lẽ không có tòa án độc lập nào bảo vệ mình.",
    color: "indigo",
  },
  {
    character: "Heo Napoleon (Kẻ độc tôn quyền lực)",
    role: "Tầng lớp tinh hoa chính trị hưởng đặc quyền",
    bookQuote: "Tất cả súc vật đều bình đẳng, nhưng một số con vật bình đẳng hơn những con vật khác.",
    realityAnalogy:
      "Luật pháp được thiết kế làm chiếc lồng nhốt tự do của thường dân, trong khi các nhóm đặc quyền luôn được 'thông cảm', 'rút kinh nghiệm sâu sắc' hoặc xét xử kín.",
    color: "rose",
  },
];

export function VietNamTrungQuocMiniKiemDuyetArticle() {
  const [activeTab, setActiveTab] = useState<"all" | "tech" | "legal">("all");
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const [pollVote, setPollVote] = useState<number | null>(null);
  const [pollCounts, setPollCounts] = useState<number[]>([1420, 890, 610, 320]);

  const handleCopy = (text: string, id: string) => {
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
    <BlogArticleShell sections={SECTIONS} themeColor="red" readTime="25 phút đọc">
      {/* ============================================================ */}
      {/* SECTION 1: CÁI BÓNG CỦA NGƯỜI KHỔNG LỒ                        */}
      {/* ============================================================ */}
      <ArticleSection
        id="mo-dau-ngu-ngon"
        title="Cái Bóng Của Người Khổng Lồ: Nhãn Dán 'Trung Quốc Thu Nhỏ' Đến Từ Đâu?"
        subtitle="Bối cảnh định kiến địa chính trị và câu hỏi cốt lõi về ranh giới giữa sao chép thể chế và biến thể địa phương."
        badge="Dẫn nhập"
        icon={SparklesIcon}
      >
        <ArticleCard variant="red">
          <div className="space-y-1 mb-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              Địa chính trị & Tư tưởng cầm quyền
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-foreground">
              Sự tương đồng về hình thức hay cùng một ADN thể chế?
            </h3>
          </div>

          <ArticleParagraph>
            Trong mắt nhiều nhà quan sát quốc tế và giới phân tích chính trị độc lập, Việt Nam thường bị gắn với cụm từ không mấy dễ chịu: 
            <strong> “Một Trung Quốc thu nhỏ” (Miniature China)</strong>. Người ta nhìn thấy hai quốc gia cùng chia sẻ đường biên giới dài dằng dặc, 
            cùng vận hành dưới sự lãnh đạo tuyệt đối của Đảng Cộng sản, cùng theo đuổi mô hình <em>“kinh tế thị trường định hướng xã hội chủ nghĩa”</em>, 
            và cùng đặt sự ổn định của chế độ lên trên mọi giá trị dân chủ tự do phổ quát.
          </ArticleParagraph>

          <ArticleParagraph>
            Tuy nhiên, nếu chỉ dừng lại ở sự quy chụp đơn giản đó, người ta sẽ bỏ lỡ những biến thiên tinh vi và phức tạp bậc nhất của không gian quyền lực Đông Nam Á: 
            <strong> Liệu Việt Nam có thực sự là một bản sao photocopy của Bắc Kinh?</strong> Khi nói về kiểm duyệt thông tin, kiểm soát tư tưởng và tự do ngôn luận, 
            Việt Nam đang đi theo lộ trình của Trung Quốc hay đang tự sáng tạo ra một cơ chế cai trị riêng biệt?
          </ArticleParagraph>

          <ArticleQuote
            quote="Một người có thể bắt chước cái áo của người khổng lồ, nhưng không thể bước đi bằng đôi chân của người khổng lồ nếu đôi giày của anh ta vốn dĩ được gia công cho một thị trường khác."
            context="Nhận định về bản chất du nhập thể chế"
            onCopy={() => handleCopy("Một người có thể bắt chước cái áo của người khổng lồ, nhưng không thể bước đi bằng đôi chân của người khổng lồ nếu đôi giày của anh ta vốn dĩ được gia công cho một thị trường khác.", "intro-quote")}
            copied={copiedQuote === "intro-quote"}
          />
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: SO SÁNH CƠ CHẾ KIỂM DUYỆT                          */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-kiem-duyet"
        title="Vạn Lý Hỏa Thành (Great Firewall) vs. Bức Tường Tre (Bamboo Firewall)"
        subtitle="So sánh hạ tầng kỹ thuật kiểm duyệt mạng: từ chặn tuyệt đối theo mô hình Trung Quốc sang cơ chế mềm dẻo nhưng răn đe của Việt Nam."
        badge="Phần 1"
        icon={ShieldAlertIcon}
      >
        <ArticleCard variant="default">
          <ArticleParagraph>
            Sự khác biệt lớn nhất giữa hai quốc gia nằm ở <strong>học thuyết kiểm soát không gian mạng</strong>. 
            Trong khi Trung Quốc chọn giải pháp <em>cô lập toàn diện</em>, Việt Nam lại chọn chiến lược <em>sống chung, gây sức ép và kiểm duyệt chọn lọc</em>.
          </ArticleParagraph>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
            <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-950/20 space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 font-mono text-[11px]">
                  Mô hình Trung Quốc
                </Badge>
                <span className="text-xs font-bold text-foreground">Vạn Lý Hỏa Thành (GFW)</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                <strong>Độc quyền tuyệt đối:</strong> Chặn triệt để Facebook, Google, YouTube, Instagram, X. Xây dựng "khu vườn đóng kín" với WeChat, Weibo, Douyin. 
                Dữ liệu và thuật toán nằm gọn trong bàn tay cơ quan an ninh mạng Trung ương.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300 font-mono text-[11px]">
                  Mô hình Việt Nam
                </Badge>
                <span className="text-xs font-bold text-foreground">Bức Tường Tre (Bamboo Firewall)</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                <strong>Sống chung & Dùng đòn bẩy:</strong> Không chặn các nền tảng phương Tây vì chi phí kinh tế và phản ứng xã hội quá lớn. 
                Thay vào đó, dùng đòn bẩy pháp lý (Nghị định 147, Luật An ninh mạng) buộc Big Tech phải cúi đầu gỡ bỏ nội dung trong 24 giờ.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <SlidersIcon className="size-4 text-primary" />
              Bảng ma trận đối chiếu cơ chế kiểm duyệt chi tiết
            </h3>

            <Card className="overflow-hidden">
              <Table framed striped density="compact">
                <Table.Header>
                  <Table.Row>
                    <Table.Head className="font-mono">Hạng mục so sánh</Table.Head>
                    <Table.Head className="font-mono">Trung Quốc (Bắc Kinh)</Table.Head>
                    <Table.Head className="font-mono">Việt Nam (Hà Nội)</Table.Head>
                  </Table.Row>
                </Table.Header>
                <Table.Body className="text-xs">
                  {COMPARISON_DATA.map((row, i) => (
                    <Table.Row key={i}>
                      <Table.Cell className="font-semibold text-foreground/90 whitespace-nowrap">
                        {row.aspect}
                      </Table.Cell>
                      <Table.Cell className="text-muted-foreground">{row.china}</Table.Cell>
                      <Table.Cell className="text-foreground/90 font-medium">{row.vietnam}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table>
            </Card>
          </div>

          <ArticleCallout variant="warning" title="Điểm cốt lõi: Tại sao Việt Nam không làm giống hệt Trung Quốc?">
            Việt Nam <strong>không có một thị trường 1,4 tỷ dân</strong> đủ lớn để nuôi sống các tập đoàn công nghệ nội địa thay thế Facebook hay YouTube. 
            Nếu dựng tường lửa đóng kín như Trung Quốc, các doanh nghiệp thương mại điện tử, xuất khẩu và giới trẻ Việt Nam sẽ bị tê liệt, 
            kéo theo nguy cơ sụp đổ tăng trưởng kinh tế — vốn là trụ cột chính danh duy nhất còn lại của thể chế.
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: VÙNG CẤM & ĐIỀU 331                                */}
      {/* ============================================================ */}
      <ArticleSection
        id="vung-cam-va-phap-ly"
        title="Chiếc Lồng Vô Hình: Điều 331, Điều 117 & Hiệu Ứng Gây Tê Liệt (Chilling Effect)"
        subtitle="Cách các điều khoản luật hình sự định nghĩa mở tạo ra cơ chế tự kiểm duyệt sâu bên trong từng người dùng mạng."
        badge="Phần 2"
        icon={ScaleIcon}
      >
        <ArticleCard variant="indigo">
          <ArticleParagraph>
            Tự do ngôn luận tại Việt Nam không bị chặn bằng một bức tường gạch rõ ràng, mà được định hình bằng một 
            <strong> “chiếc lồng vô hình có khả năng co giãn tùy ý”</strong>.
          </ArticleParagraph>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-2">
            <ArticlePillarCard pillarNumber="1" title="Điều 331 Bộ luật Hình sự" badgeColor="red">
              <div className="text-xs text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground">"Tội lợi dụng các quyền tự do dân chủ..."</div>
                <p>
                  Đây là điều luật có cấu trúc ngữ nghĩa mập mờ nhất. Thế nào là "lợi dụng"? Thế nào là "xâm phạm lợi ích của Nhà nước"? 
                  Vì không có định lượng cụ thể, nó trở thành chiếc túi vạn năng để cơ quan điều tra bắt giữ bất kỳ ai lên tiếng chỉ trích sai phạm của quan chức.
                </p>
              </div>
            </ArticlePillarCard>

            <ArticlePillarCard pillarNumber="2" title="Điều 117 Bộ luật Hình sự" badgeColor="indigo">
              <div className="text-xs text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground">"Tuyên truyền chống Nhà nước CHXHCN Việt Nam..."</div>
                <p>
                  Khung hình phạt nặng từ 5 đến 20 năm tù. Thường được áp dụng với các nhà hoạt động xã hội dân sự, 
                  nhà báo độc lập và blogger có tầm ảnh hưởng lớn khi viết về nhân quyền hoặc đa nguyên chính trị.
                </p>
              </div>
            </ArticlePillarCard>
          </div>

          <ArticleParagraph>
            Mục đích tối thượng của hai điều luật này không phải là tống giam toàn bộ 100 triệu dân. 
            Mục đích của nó là tạo ra một <strong>hiệu ứng gây tê liệt (chilling effect)</strong>: 
            Khi một vài người bị bắt và lãnh án nặng, hàng chục triệu người còn lại sẽ tự động kích hoạt bộ lọc 
            <em> “tự kiểm duyệt” (self-censorship)</em> trong đầu trước khi bấm nút đăng status.
          </ArticleParagraph>

          <ArticleQuote
            quote="Sự kiểm duyệt hoàn hảo nhất không phải là khi công an đứng sau lưng bạn để xóa bài, mà là khi chính bạn tự tay xóa bài trong đầu trước khi kịp nghĩ ra nó."
            context="Cơ chế tâm lý của sự phục tùng"
            onCopy={() => handleCopy("Sự kiểm duyệt hoàn hảo nhất không phải là khi công an đứng sau lưng bạn để xóa bài, mà là khi chính bạn tự tay xóa bài trong đầu trước khi kịp nghĩ ra nó.", "censorship-quote")}
            copied={copiedQuote === "censorship-quote"}
          />
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: ẨN DỤ TRẠI SÚC VẬT                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="ngu-ngon-trai-suc-vat"
        title="Chiếu Rọi Từ 'Trại Súc Vật': Ba Mảnh Ghép Của Cỗ Máy Toàn Trị"
        subtitle="Đối chiếu ngôn ngữ tuyên truyền, thao túng ký ức và bộ máy dư luận với ngụ ngôn chính trị kinh điển của George Orwell."
        badge="Phần 3"
        icon={BookOpenIcon}
      >
        <ArticleCard variant="amber">
          <ArticleParagraph>
            Xuất bản năm 1945, kiệt tác ngụ ngôn chính trị <em>Animal Farm</em> (Trại súc vật) của George Orwell chưa bao giờ mất đi tính thời sự. 
            Khi nhìn vào đời sống mạng xã hội và truyền thông Việt Nam hiện nay, bốn hình tượng trung tâm trong trang trại Manor hiện lên chân thực đến rợn người:
          </ArticleParagraph>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-3">
            {ORWELL_FIGURES.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-border/80 bg-card/60 dark:bg-muted/30 space-y-2 hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-bold text-foreground">{item.character}</h4>
                  <Badge variant="secondary" className="text-[10px] font-mono">
                    {item.role}
                  </Badge>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/40 font-sans italic text-xs text-foreground/90 border-l-2 border-primary">
                  “{item.bookQuote}”
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.realityAnalogy}
                </p>
              </div>
            ))}
          </div>

          <ArticleCallout variant="danger" title="Sự tráo đổi khái niệm (Newspeak)">
            Trong <em>Trại súc vật</em>, bảy điều răn ban đầu được rút gọn thành một câu khẩu hiệu duy nhất: 
            <strong> “Mọi con vật đều bình đẳng, nhưng một số con vật bình đẳng hơn những con vật khác.”</strong> 
            Tương tự, điều 25 Hiến pháp Việt Nam quy định: <em>“Công dân có quyền tự do ngôn luận, tự do báo chí...”</em>, 
            nhưng dòng chữ vô hình phía sau luôn là: <em>“...miễn là lời nói đó không đụng chạm đến quyền lực của người cầm quyền”</em>.
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: BẢN SAO HAY LỐI ĐI RIÊNG?                           */}
      {/* ============================================================ */}
      <ArticleSection
        id="goc-nhin-da-chieu"
        title="Việt Nam Có Thực Sự Là 'Bản Sao Hoàn Chỉnh' Của Trung Quốc?"
        subtitle="Những điểm khác biệt về quy mô thị trường, mức độ mở với nền tảng phương Tây và giới hạn tài chính của bộ máy kiểm soát."
        badge="Phần 4"
        icon={GlobeIcon}
      >
        <ArticleCard variant="default">
          <ArticleParagraph>
            Để có cái nhìn công bằng và khách quan, chúng ta phải thừa nhận: 
            <strong> Việt Nam không thể và sẽ không bao giờ trở thành một bản sao 100% của Trung Quốc</strong>, bởi ba rào cản mang tính bản chất:
          </ArticleParagraph>

          <div className="space-y-3 my-2">
            <div className="p-3.5 rounded-xl border border-border bg-card/40 space-y-1">
              <div className="text-xs font-bold text-foreground flex items-center gap-2">
                <GlobeIcon className="size-4 text-emerald-500" />
                1. Nền kinh tế phụ thuộc sâu vào phương Tây
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Việt Nam đã ký kết hàng loạt hiệp định thương mại tự do thế hệ mới (EVFTA, CPTPP) có các điều khoản bắt buộc về quyền người lao động và minh bạch thể chế. 
                Một cú siết tay cực đoan kiểu Trung Quốc sẽ khiến làn sóng dịch chuyển chuỗi cung ứng (Apple, Intel, Samsung) tháo chạy ngay sang Ấn Độ hay Indonesia.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-card/40 space-y-1">
              <div className="text-xs font-bold text-foreground flex items-center gap-2">
                <UsersIcon className="size-4 text-blue-500" />
                2. Tâm lý xã hội và văn hóa 'bất tuân dân sự ngầm'
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Người Việt Nam có truyền thống "phép vua thua lệ làng" và tính kết nối cộng đồng phi chính thống rất mạnh. 
                Dù bị cấm cản, các cuộc thảo luận chính trị vẫn diễn ra sôi nổi dưới các hình thức tiếng lóng, meme châm biếm, ngụ ngôn, hoặc trên các nhóm kín Telegram/Reddit.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-card/40 space-y-1">
              <div className="text-xs font-bold text-foreground flex items-center gap-2">
                <ScaleIcon className="size-4 text-amber-500" />
                3. Chiến lược ngoại giao 'Cây tre' áp dụng vào cả quản trị số
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Chính quyền Việt Nam luôn giữ thế đu dây: học hỏi các kỹ thuật quản lý tư tưởng của Trung Quốc (tập trung dữ liệu VNeID, siết định danh tài khoản), 
                nhưng đồng thời vẫn giữ cửa ngõ cho các Big Tech Mỹ hoạt động để duy trì vị thế đồng minh kinh tế với phương Tây.
              </p>
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 6: KHẢO SÁT & KẾT LUẬN                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="khao-sat-va-suy-ngam"
        title="Khảo Sát Cộng Đồng & Tuyên Ngôn Về Tự Do Ngôn Luận"
        subtitle="Tổng hợp góc nhìn đa chiều và bài học tỉnh thức về quyền lên tiếng trong không gian số."
        badge="Kết luận"
        icon={RadioIcon}
      >
        <div className="p-4 sm:p-6 rounded-2xl border border-primary/30 bg-primary/5 space-y-4">
          <div className="flex items-center gap-2">
            <VoteIcon className="size-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              Khảo sát: Yếu tố nào đang bóp nghẹt tự do ngôn luận trên mạng xã hội Việt Nam nhất?
            </h3>
          </div>

          <div className="space-y-2">
            {[
              "Tâm lý tự kiểm duyệt (Self-censorship) vì sợ hãi Điều 331 & 117",
              "Sự bão hòa thông tin của mạng lưới Lực lượng 47 và Dư luận viên",
              "Quy định bắt buộc định danh số điện thoại/CCCD theo Nghị định 147",
              "Sự thỏa hiệp của các Big Tech (Meta, Google, TikTok) với chính quyền",
            ].map((option, idx) => {
              const totalVotes = pollCounts.reduce((a, b) => a + b, 0);
              const percentage = Math.round((pollCounts[idx] / totalVotes) * 100);
              const isSelected = pollVote === idx;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleVote(idx)}
                  className={cn(
                    "w-full relative overflow-hidden p-3 rounded-xl border text-left text-xs transition-all cursor-pointer",
                    isSelected
                      ? "border-rose-500 bg-rose-500/10 font-bold text-foreground"
                      : "border-border/60 hover:border-rose-500/40 bg-card/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-rose-500/15 pointer-events-none transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                  <div className="relative flex items-center justify-between z-10">
                    <span>{option}</span>
                    <span className="font-mono text-[11px] font-bold text-muted-foreground ml-2">
                      {percentage}% ({pollCounts[idx].toLocaleString()})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <ArticleCard variant="red">
          <div className="space-y-1 mb-2">
            <h3 className="text-sm font-bold text-foreground">Lời kết: Khi nào bóng tối tan biến?</h3>
          </div>
          <ArticleParagraph>
            Việt Nam không phải là một "Trung Quốc phiên bản mini" theo nghĩa sao chép nguyên mẫu mù quáng, 
            nhưng đang đứng trước một ngã rẽ sinh tử: <strong>Hoặc tiến tới một xã hội cởi mở, nơi tự do ngôn luận là động lực cho sáng tạo và khai phóng; 
            hoặc lún sâu hơn vào mô hình kiểm soát độc quyền, nơi mỗi công dân dần quen với việc tự bịt miệng chính mình</strong>.
          </ArticleParagraph>
          <ArticleParagraph>
            Như George Orwell từng nhắn nhủ: <em>“Nếu tự do có bất kỳ ý nghĩa nào, thì đó chính là quyền được nói cho mọi người những điều họ không muốn nghe.”</em> 
            Một đất nước chỉ thực sự hùng cường khi dám đối diện với những lời phê bình gai góc nhất, thay vì cố gắng biến cả xã hội thành một trang trại của những bầy cừu ngoan ngoãn.
          </ArticleParagraph>
          <div className="text-xs text-muted-foreground italic mt-3 space-y-1 font-mono">
            <div>“Tự do không phải là thứ được ban phát từ trên xuống; nó là thói quen tư duy không chịu khuất phục trước sự sợ hãi.”</div>
            <div className="font-bold text-foreground mt-2">— VietTalk Khảo Cứu (2026)</div>
          </div>
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
