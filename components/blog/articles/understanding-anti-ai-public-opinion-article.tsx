"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  UsersIcon,
  Building2Icon,
  ScaleIcon,
  ZapIcon,
  TrendingDownIcon,
  AlertTriangleIcon,
  SparklesIcon,
  ShieldAlertIcon,
  CompassIcon,
  DollarSignIcon,
  CheckCircle2Icon,
  XCircleIcon,
  HelpCircleIcon,
  FlameIcon,
  ActivityIcon,
  ExternalLinkIcon,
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
  ArticleImage,
  type BlogSectionItem,
} from "../blog-article-shell";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "hien-tuong-phan-cam", label: "Khảo Sát 2026: Khi Công Chúng Ghét AI Hơn Cả ICE", icon: UsersIcon, cat: "Hiện tượng", badge: "01" },
  { id: "trai-nghiem-ca-nhan", label: "Trải Nghiệm Công Sở & Nghịch Lý Đạo Đức Giả", icon: Building2Icon, cat: "Tâm lý học", badge: "02" },
  { id: "cuoc-chien-data-center", label: "Tại Sao Làn Sóng Biểu Tình Nhắm Vào Data Center?", icon: ZapIcon, cat: "Hạ tầng", badge: "03" },
  { id: "so-sanh-danh-doi", label: "Nghịch Lý Đánh Đổi: Vì Sao Ta Chấp Nhận Walmart Nhưng Tẩy Chay AI?", icon: ScaleIcon, cat: "Kinh tế học", badge: "04" },
  { id: "tuong-lai-nganh-ai", label: "Sai Lầm Của Silicon Valley: Dân Chúng Không Hề Ngu Dốt", icon: CompassIcon, cat: "Kết luận", badge: "05" },
];

/* ------------------------------------------------------------------ */
/* Interactive Tradeoff Balance Simulator                             */
/* ------------------------------------------------------------------ */

type InfrastructureType = "highway" | "walmart" | "farming" | "ai-datacenter";

interface InfrastructureItem {
  id: InfrastructureType;
  name: string;
  category: string;
  environmentalCost: string;
  socialCost: string;
  perceivedValue: string;
  publicReaction: "accepted" | "mixed" | "revolting";
  explanation: string;
}

const INFRASTRUCTURE_DATA: Record<InfrastructureType, InfrastructureItem> = {
  highway: {
    id: "highway",
    name: "Đường Cao Tốc Liên Bang",
    category: "Giao thông công cộng",
    environmentalCost: "Chia cắt cảnh quan, khí thải động cơ, bê tông hóa diện rộng.",
    socialCost: "Tiếng ồn giao thông, nguy cơ giải tỏa mặt bằng khu dân cư.",
    perceivedValue: "Đi lại nhanh chóng, thông thương hàng hóa, ai cũng trực tiếp sử dụng hàng ngày.",
    publicReaction: "accepted",
    explanation: "Chi phí vật chất lớn nhưng giá trị hiện hữu tức thì cho toàn xã hội. Sự đánh đổi được chấp nhận.",
  },
  walmart: {
    id: "walmart",
    name: "Đại Siêu Thị (Walmart)",
    category: "Thương mại bán lẻ",
    environmentalCost: "Bãi đỗ xe khổng lồ, tiêu thụ năng lượng làm mát, phát sinh rác thải bao bì.",
    socialCost: "Chèn ép các cửa hàng tạp hóa gia đình địa phương.",
    perceivedValue: "Hàng hóa giá rẻ, tiện lợi mua sắm tất cả trong một cho mọi gia đình.",
    publicReaction: "accepted",
    explanation: "Người dân thấy rõ lợi ích tiết kiệm chi phí sinh hoạt hàng tuần, nên không có biểu tình phản đối xây dựng.",
  },
  farming: {
    id: "farming",
    name: "Trang Trại Trồng Hạnh Nhân & Nuôi Bò",
    category: "Nông nghiệp quy mô lớn",
    environmentalCost: "Ngốn hàng tỷ gallon nước ngọt, phát thải khí methane, xói mòn đất.",
    socialCost: "Chiếm dụng tài nguyên nước sinh hoạt trong mùa hạn hán.",
    perceivedValue: "Thực phẩm thiết yếu, nguồn cung dinh dưỡng, sinh kế nông thôn.",
    publicReaction: "mixed",
    explanation: "Có nhiều tranh luận về môi trường nhưng công chúng vẫn thừa nhận đây là nhu cầu sinh tồn cơ bản.",
  },
  "ai-datacenter": {
    id: "ai-datacenter",
    name: "Trung Tâm Dữ Liệu AI (AI Data Center)",
    category: "Hạ tầng tính toán công nghệ",
    environmentalCost: "Ngốn hàng trăm MW điện, hàng triệu gallon nước làm mát, tiếng ồn tần số thấp liên tục 24/7.",
    socialCost: "Đẩy hóa đơn tiền điện sinh hoạt của cư dân địa phương lên cao để bù chi phí nâng cấp lưới điện.",
    perceivedValue: "Chatbot nói nhảm, 'rác AI' ngập mạng xã hội, nguy cơ mất việc làm nơi công sở.",
    publicReaction: "revolting",
    explanation: "Toàn bộ chi phí đổ lên đầu cộng đồng địa phương, trong khi lợi nhuận chảy vào túi giới tài phiệt công nghệ. Cán cân sụp đổ hoàn toàn!",
  },
};

export function UnderstandingAntiAiPublicOpinionArticle() {
  const [selectedInfra, setSelectedInfra] = useState<InfrastructureType>("ai-datacenter");
  const currentItem = INFRASTRUCTURE_DATA[selectedInfra];

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="amber"
      topicLabel="Xã hội học Công nghệ & Phân tích Dư luận"
    >
      {/* ============================================================ */}
      {/* HERO INTRODUCTION                                           */}
      {/* ============================================================ */}
      <div className="space-y-6">
        <ArticleParagraph>
          Con người hoàn toàn có khả năng chấp nhận những sự <strong>đánh đổi cay đắng (tradeoffs)</strong> một khi họ nhìn thấy giá trị thực sự mang lại. Nhưng nếu họ không thấy chút giá trị nào — mà chỉ thấy gánh nặng đổ dồn lên vai — điều gì sẽ xảy ra?
        </ArticleParagraph>

        {/* Cover Image with caption */}
        <ArticleImage
          src="/images/blog/understanding-anti-ai-public-opinion/cover.jpeg"
          alt="Understanding Anti-AI Public Opinion - Elena Mozhvilo Unsplash"
          caption="Cán cân công lý và lợi ích bị lệch: Khi chi phí tài nguyên đè nặng lên cộng đồng nhưng giá trị thực tế của AI lại trở nên vô hình. Ảnh: Elena Mozhvilo trên Unsplash."
        />

        <ArticleParagraph>
          Trong vài tuần qua, truyền thông quốc tế rộ lên những cuộc thảo luận gay gắt xung quanh một hiện tượng đáng kinh ngạc: <strong>Tại sao nhận thức của công chúng về trí tuệ nhân tạo lại ngày càng trở nên tiêu cực và căm phẫn đến vậy?</strong>
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
          <Card className="p-4 bg-muted/40 border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
              <ShieldAlertIcon className="size-4" /> Khảo Sát NBC News (2026)
            </div>
            <p className="text-sm text-foreground/90 leading-relaxed">
              Tỷ lệ người dân bày tỏ thái độ thù ghét AI vượt qua cả cơ quan thực thi di trú ICE — một trong những cơ quan gây tranh cãi gay gắt nhất nước Mỹ.
            </p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <UsersIcon className="size-4" /> Khảo Sát Gallup (2026)
            </div>
            <p className="text-sm text-foreground/90 leading-relaxed">
              <strong>Thế hệ Gen Z</strong> — dù là nhóm người sử dụng công cụ AI nhiều nhất trong đời sống thường nhật — lại là thế hệ có quan điểm tiêu cực và hoài nghi dữ dội nhất về công nghệ này.
            </p>
          </Card>
        </div>

        <ArticleParagraph>
          Nhiều nhà báo và chính trị gia đang cố gắng tìm kiếm <em>một nguyên nhân duy nhất</em> để giải thích cho sự phản kháng này: Có phải do hóa đơn tiền điện tăng vọt? Do rác AI (AI slop) tràn ngập mạng xã hội? Do tiếng ồn ầm ĩ từ các trung tâm dữ liệu? Do các chatbot phát biểu những điều ngớ ngẩn với giọng điệu tự tin? Hay do hình ảnh các tỷ phú AI bay chuyên cơ vòng quanh thế giới trong khi giá trứng và nhu yếu phẩm leo thang từng ngày?
        </ArticleParagraph>

        <ArticleCallout variant="warning" title="Sai lầm của sự giản lược" icon={AlertTriangleIcon}>
          <p className="text-sm">
            Cố gắng đơn giản hóa những quan điểm phức tạp của con người thành một nguyên nhân đơn lẻ là một cách tiếp cận phản tác dụng. Dư luận không phải là một công thức toán học một chiều; nó là sự tích tụ của vô số trải nghiệm sống thực tế, các gánh nặng vật chất cụ thể, và quan trọng nhất: <strong>Sự vắng bóng hoàn toàn của những giá trị thiết thực đối với cuộc sống người bình thường.</strong>
          </p>
        </ArticleCallout>
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: PUBLIC PERCEPTION                                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="hien-tuong-phan-cam"
        sectionBadge="01"
        title="Khảo Sát 2026: Khi Công Chúng Ghét AI Hơn Cả ICE"
        subtitle="Sự trỗi dậy của phong trào phản kháng: Khi những số liệu vĩ mô hào nhoáng hoàn toàn bất lực trước trải nghiệm sống thực tế."
        icon={UsersIcon}
        themeColor="red"
      >
        <ArticleParagraph>
          Câu hỏi về sự căm phẫn của công chúng trở nên cấp bách ngay lúc này bởi vì ngành công nghệ đang ráo riết xây dựng các <strong>trung tâm dữ liệu (data centers)</strong> trên khắp các vùng quê và ngoại ô nhằm mở rộng năng lực tính toán cho AI — và người dân địa phương đang <strong>xuống đường biểu tình phản đối một cách dữ dội</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Luận điểm cốt lõi của tác giả Stephanie Kirmer rất rõ ràng: <strong>Thái độ tiêu cực của công chúng trước hết được thúc đẩy bởi chính những trải nghiệm cá nhân tồi tệ với AI.</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Chỉ riêng trải nghiệm tồi tệ cá nhân thì chưa đủ để châm ngòi cho một phong trào biểu tình rộng khắp. Nhưng khi kết hợp trải nghiệm đó với <strong>những chi phí vật chất thực tế mà AI đang trút xuống cộng đồng địa phương</strong>, đi cùng với <strong>sự thiếu vắng trắng trợn các giá trị thực tiễn</strong> mà công nghệ này tạo ra cho họ, ta sẽ hiểu ngay tại sao các cuộc biểu tình bùng nổ:
        </ArticleParagraph>

        <ArticleQuote
          quote="Tại sao chúng ta phải cho phép một hạ tầng công nghiệp khổng lồ tràn vào khu dân cư của mình chỉ để tiếp sức cho một thứ công nghệ mà chúng ta thấy là có hại?"
          context="Stephanie Kirmer — Towards Data Science (19/08/2026)"
        />

        <ArticleParagraph>
          Hiện tượng này phản ánh chính xác lý do tại sao các chuyên gia kinh tế từng vò đầu bứt tai trước hiện tượng <em>&quot;Vibecession&quot;</em>: Tại sao tâm lý người tiêu dùng Mỹ lại bi quan nhất lịch sử, ngay cả khi các chỉ số kinh tế vĩ mô khẳng định không có suy thoái?
        </ArticleParagraph>

        <ArticleCallout variant="info" title="Cơ chế hình thành niềm tin của con người" icon={ScaleIcon}>
          <p className="text-sm">
            Bộ não con người không vận hành bằng cách tổng hợp các bảng thống kê GDP vĩ mô. Chúng ta cảm nhận đời sống qua những gì diễn ra với bản thân, gia đình và bạn bè: Ta tận mắt thấy giá xăng và giá thực phẩm leo thang; ta nghe tin năm nay công ty đóng băng lương thưởng; ta chứng kiến đồng nghiệp bị sa thải không thương tiếc.
          </p>
          <p className="text-sm mt-2 font-medium">
            Chúng ta liên kết các hiện tượng lại với nhau để tạo ra một bức tranh thế giới nhất quán giúp ta sinh tồn. Và trong bức tranh hiện tại, AI đang bị đặt vào vị trí đối nghịch trực tiếp với sự an toàn của người lao động.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: WORKPLACE EXPERIENCES & HYPOCRISY                 */}
      {/* ============================================================ */}
      <ArticleSection
        id="trai-nghiem-ca-nhan"
        sectionBadge="02"
        title="Trải Nghiệm Công Sở & Nghịch Lý Đạo Đức Giả"
        subtitle="Bị ép dùng AI nhưng bị dọa sa thải vì hóa đơn token: Khi sự hiệu quả của doanh nghiệp đồng nghĩa với thảm họa của người lao động."
        icon={Building2Icon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Người dân đang tích lũy những trải nghiệm trực tiếp với AI mỗi ngày — qua chatbot, qua các luồng feed ngập tràn nội dung rác vô nghĩa (AI slop) trên mạng xã hội, trong trường học của con cái, và đặc biệt là <strong>nơi công sở</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Tại nơi làm việc, câu chuyện thống trị mọi cuộc họp là: <em>&quot;AI sẽ cướp việc làm của bạn.&quot;</em> Giới lao động cổ cồn trắng đang hứng chịu những đợt cắt giảm nhân sự quy mô lớn mà các ông chủ đổ thừa cho AI (dù trên thực tế, nhiều đợt sa thải chỉ là chiêu trò cắt giảm chi phí để thổi giá cổ phiếu của tập đoàn). Nhưng vì ban lãnh đạo đổ lỗi cho AI, công nghệ này lập tức trở thành kẻ thù trong mắt nhân viên.
        </ArticleParagraph>

        {/* The Corporate Double Bind */}
        <div className="my-6 p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 via-card to-background border-2 border-amber-500/30 space-y-4 shadow-md">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <ShieldAlertIcon className="size-4" /> Song Đề Kẹp Chặt (Double Bind) Tại Nơi Làm Việc
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed font-medium">
            Nhân viên văn phòng đang phải chịu đựng một thông điệp đạo đức giả đến mức lố bịch từ các cấp quản lý:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-card/80 border border-amber-500/20 space-y-1">
              <div className="text-xs font-mono font-bold text-rose-400">THÔNG ĐIỆP SỐ 1</div>
              <p className="text-sm font-semibold text-foreground">&quot;Nếu bạn không dùng AI đủ nhiều, bạn sẽ bị sa thải.&quot;</p>
              <p className="text-xs text-muted-foreground">Ép buộc nhân viên phải tích hợp AI vào mọi khâu xử lý công việc.</p>
            </div>
            <div className="p-4 rounded-xl bg-card/80 border border-amber-500/20 space-y-1">
              <div className="text-xs font-mono font-bold text-amber-400">THÔNG ĐIỆP SỐ 2 (GẦN NHƯ ĐỒNG THỜI)</div>
              <p className="text-sm font-semibold text-foreground">&quot;Nếu các bạn dùng AI quá nhiều, công ty sẽ phá sản vì tiền token!&quot;</p>
              <p className="text-xs text-muted-foreground">Hoảng hốt khi thấy hóa đơn API của Anthropic và OpenAI tăng phi mã.</p>
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Khẩu hiệu <em>&quot;AI giúp bạn làm việc năng suất hơn&quot;</em> trở nên rỗng tuếch đến cay đắng đối với những người đang nơm nớp lo sợ mất việc, hoặc lo sợ rằng khối lượng công việc ép lên những người ở lại sẽ tăng gấp bội. Trong khi đó, giới nghệ sĩ, nhà thiết kế, nhạc sĩ và biên kịch đang chứng kiến kế sinh nhai của mình bị tàn phá không thương tiếc.
        </ArticleParagraph>

        <ArticleParagraph>
          Mọi sự &quot;tối ưu hóa hiệu quả&quot; của doanh nghiệp bị người lao động nhìn nhận là <strong>cuộc chơi có tổng bằng không (zero-sum game)</strong>: Doanh nghiệp đạt lợi nhuận kỷ lục, cổ đông và các tỷ phú bỏ túi hàng chục tỷ USD, còn người lao động trực tiếp chỉ nhận về sự bấp bênh và kiệt quệ.
        </ArticleParagraph>

        <ArticleCallout variant="danger" title="Mối liên hệ trực tiếp với giới tài phiệt" icon={FlameIcon}>
          <p className="text-sm leading-relaxed">
            Khi bạn gặp một trải nghiệm tồi tệ với AI, bạn sẽ tự hỏi: <em>&quot;Ai là kẻ được hưởng lợi từ việc nhồi nhét AI vào nơi làm việc của tôi, vào phòng khám của bác sĩ tôi, hay xây một trung tâm dữ liệu ồn ào ngay cạnh nhà tôi?&quot;</em>
          </p>
          <p className="text-sm mt-2 leading-relaxed">
            Câu trả lời dẫn thẳng tới cửa nhà của <strong>các tỷ phú công nghệ</strong> — những người đang ráo riết ép buộc toàn bộ nền kinh tế phải ứng dụng AI, trong khi bản thân họ dường như hoàn toàn xa lạ, thờ ơ và không hề quan tâm đến đời sống thực của những người dân bình thường. Sự phẫn nộ từ đó tìm thấy một mục tiêu hữu hình.
          </p>
        </ArticleCallout>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: THE BATTLE OVER DATA CENTERS                      */}
      {/* ============================================================ */}
      <ArticleSection
        id="cu-lua-the-he-moi"
        sectionBadge="03"
        title="Tâm Điểm Bùng Nổ: Tại Sao Làn Sóng Biểu Tình Nhắm Vào Data Center?"
        subtitle="Khi chính phủ buông lỏng quản lý, chính quyền địa phương trở thành pháo đài duy nhất để người dân lên tiếng."
        icon={ZapIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Tại sao sự phẫn nộ chống AI lại chuyển hóa thành <strong>các cuộc biểu tình ngăn chặn trung tâm dữ liệu</strong> tại các thị trấn trên khắp nước Mỹ?
        </ArticleParagraph>

        <ArticleParagraph>
          Lý do rất thực tế: <strong>Chính phủ liên bang gần như đã thoái thác trách nhiệm quản lý và kiểm soát AI.</strong> Đa số người dân cảm thấy các dân biểu đắc cử bất lực hoặc không hề có ý định bảo vệ họ trước những tác động tiêu cực của các tập đoàn công nghệ lớn.
        </ArticleParagraph>

        <div className="my-6 p-5 rounded-xl bg-card border border-border space-y-3">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
            <CompassIcon className="size-4" /> Quyền Lực Tại Cấp Cơ Sở (Local Permitting)
          </div>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Khác với việc ban hành một đạo luật liên bang về AI (vốn bị trì hoãn vô tận bởi các nhóm vận động hành lang), việc xây dựng một trung tâm dữ liệu <strong>bắt buộc phải có giấy phép quy hoạch và xây dựng từ chính quyền quận hoặc thành phố</strong>. Tiếng nói, lá phiếu và sự biểu tình của người dân địa phương có sức nặng trực tiếp lên các quan chức hội đồng thành phố theo cách mà các vụ kiện cấp liên bang không bao giờ làm được.
          </p>
        </div>

        <ArticleParagraph>
          Các tác động tiêu cực của Data Center là vô cùng cụ thể và đè nặng lên đời sống thường nhật:
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6">
          <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold text-amber-400">1. HÓA ĐƠN TIỀN ĐIỆN</div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Dù người dân không trực tiếp trả tiền cho số kWh mà Data Center dùng, nhưng theo cơ chế quản lý lưới điện Mỹ, <strong>chi phí xây mới các nhà máy điện và đường dây tải điện cao thế sẽ được phân bổ thẳng vào hóa đơn tiền điện hàng tháng của toàn bộ cư dân trong vùng</strong>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold text-blue-400">2. HÚT CẠN NƯỚC NGỌT</div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Các hệ thống làm mát trung tâm dữ liệu ngốn hàng triệu gallon nước sạch mỗi ngày, cạnh tranh trực tiếp với nguồn nước sinh hoạt và tưới tiêu của cộng đồng trong bối cảnh biến đổi khí hậu.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card border border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold text-rose-400">3. Ô NHIỄM TIẾNG ỒN 24/7</div>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Hệ thống quạt làm mát công nghiệp khổng lồ phát ra tiếng ù trầm tần số thấp liên tục ngày đêm, tàn phá giấc ngủ, sức khỏe tinh thần và xua đuổi động vật hoang dã bản địa.
            </p>
          </div>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: THE TRADEOFF PARADOX                              */}
      {/* ============================================================ */}
      <ArticleSection
        id="so-sanh-danh-doi"
        sectionBadge="04"
        title="Nghịch Lý Đánh Đổi: Vì Sao Ta Chấp Nhận Walmart Nhưng Tẩy Chay AI?"
        subtitle="So sánh cán cân nhận thức: Khi chi phí tài nguyên tương đương nhưng giá trị nhận lại là một con số không tròn trĩnh."
        icon={ScaleIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Có người lập luận rằng: Trong xã hội hiện đại, chúng ta có vô vàn công trình cơ sở hạ tầng ngốn tài nguyên và gây hại cho môi trường. Vậy tại sao công chúng lại phản đối Data Center dữ dội đến thế?
        </ArticleParagraph>

        <ArticleParagraph>
          Hãy thử nhìn vào các ví dụ thực tế:
        </ArticleParagraph>

        <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-foreground/90 my-4">
          <li>Chúng ta <strong>không có phong trào biểu tình rộng khắp để ngăn các thị trấn xây dựng siêu thị Walmart mới</strong> — dù Walmart chèn ép cửa hàng nhỏ và ngốn bãi đất khổng lồ.</li>
          <li>Công chúng <strong>không biểu tình đòi cấm trồng hạnh nhân</strong> (vốn ngốn lượng nước ngọt khủng khiếp ở California) hay xóa bỏ ngành chăn nuôi bò thịt (gây ô nhiễm môi trường địa phương nặng nề).</li>
          <li>Chúng ta từng <strong>xây đường cao tốc xuyên qua các khu phố</strong>, xây các nhà máy điện than, xây dựng sân bay với đường bay gầm rú trên đầu các mái nhà.</li>
        </ul>

        <ArticleParagraph>
          Tất cả những cơ sở hạ tầng trên đều gây ra chi phí xã hội và môi trường rất lớn. Nhưng xã hội chấp nhận chúng vì <strong>những lợi ích mà cộng đồng và từng cá nhân nhận lại là quá rõ ràng và thiết thực</strong>: Giá hàng hóa rẻ hơn, đồ ăn trên bàn ăn mỗi ngày, hay khả năng di chuyển liên tỉnh trong vài giờ.
        </ArticleParagraph>

        <div className="my-6 p-6 rounded-2xl bg-muted/40 border border-border text-center space-y-3">
          <div className="text-xs font-mono font-black uppercase tracking-widest text-primary">
            CÂU HỎI MẤU CHỐT CỦA CÔNG CHÚNG NĂM 2026
          </div>
          <div className="text-lg sm:text-2xl font-bold text-foreground max-w-2xl mx-auto">
            &quot;Lợi ích thực sự của AI dành cho tôi ở đâu để tôi phải chấp nhận hóa đơn tiền điện tăng gấp rưỡi và một nhà máy ồn ào đầu ngõ?&quot;
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground italic font-serif">
            Đối với AI, người dân hoàn toàn không nhìn thấy một sự đánh đổi tích cực nào đủ sức bù đắp cho những chi phí hữu hình mà họ phải è cổ gánh chịu.
          </p>
        </div>

        {/* ============================================================ */}
        {/* INTERACTIVE TRADEOFF SIMULATOR                               */}
        {/* ============================================================ */}
        <div className="my-8 p-6 sm:p-8 rounded-2xl bg-card border-2 border-primary/30 shadow-xl space-y-6">
          <div className="border-b border-border/60 pb-4">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <SparklesIcon className="size-4" /> Công Cụ Phân Tích Đánh Đổi Xã Hội
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
              So Sánh Cán Cân Chi Phí vs Giá Trị Của Các Hạ Tầng
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Chọn từng loại công trình hạ tầng để hiểu tại sao công chúng chấp nhận một số chi phí môi trường nhưng lại kiên quyết từ chối Data Center AI.
            </p>
          </div>

          {/* Infrastructure selector buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(INFRASTRUCTURE_DATA) as InfrastructureType[]).map((key) => {
              const item = INFRASTRUCTURE_DATA[key];
              const isSelected = selectedInfra === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedInfra(key)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-all cursor-pointer select-none space-y-1",
                    isSelected
                      ? "bg-primary/10 border-primary shadow-sm text-foreground"
                      : "bg-muted/20 border-border hover:bg-muted/40 text-muted-foreground"
                  )}
                >
                  <div className="text-xs font-mono font-bold">{item.name}</div>
                  <div className="text-[11px] opacity-80 truncate">{item.category}</div>
                </button>
              );
            })}
          </div>

          {/* Detailed analysis card */}
          <div className="p-5 rounded-xl bg-muted/30 border border-border/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
              <h4 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                {currentItem.name}
              </h4>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-xs uppercase font-bold",
                  currentItem.publicReaction === "accepted" && "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
                  currentItem.publicReaction === "mixed" && "text-amber-400 border-amber-500/30 bg-amber-500/10",
                  currentItem.publicReaction === "revolting" && "text-rose-400 border-rose-500/30 bg-rose-500/10"
                )}
              >
                {currentItem.publicReaction === "accepted" && "Công chúng chấp nhận"}
                {currentItem.publicReaction === "mixed" && "Tranh cãi nhưng chấp nhận"}
                {currentItem.publicReaction === "revolting" && "Phản đối & Biểu tình dữ dội"}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="space-y-1 p-3 rounded-lg bg-card/60 border border-border/50">
                <span className="font-mono font-bold text-rose-400 uppercase">Tổn thất môi trường & xã hội:</span>
                <p className="text-foreground/90">{currentItem.environmentalCost}</p>
                <p className="text-muted-foreground pt-1">{currentItem.socialCost}</p>
              </div>

              <div className="space-y-1 p-3 rounded-lg bg-card/60 border border-border/50">
                <span className="font-mono font-bold text-emerald-400 uppercase">Giá trị cảm nhận của người dân:</span>
                <p className="text-foreground/90 font-medium">{currentItem.perceivedValue}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-primary/5 border border-primary/20 text-xs sm:text-sm text-foreground/90 font-serif italic">
              <strong>Kết luận xã hội học:</strong> {currentItem.explanation}
            </div>
          </div>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: WHAT HAPPENS NEXT & LESSONS                       */}
      {/* ============================================================ */}
      <ArticleSection
        id="tuong-lai-nganh-ai"
        sectionBadge="05"
        title="Sai Lầm Của Silicon Valley: Dân Chúng Không Hề Ngu Dốt"
        subtitle="Cảnh báo thẳng thắn tới các nhà sáng lập và nhà hoạch định chính sách: Bài toán không thể giải quyết bằng PR."
        icon={CompassIcon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Vậy điều gì sẽ xảy ra tiếp theo? Thực trạng hiện nay là: <strong>AI đơn giản là không chứng minh được những giá trị tương xứng với chi phí mà công chúng phải gánh chịu.</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Các công ty AI đang tích tụ một khoản nợ tiêu cực khổng lồ trong tâm trí xã hội, vì liên tục thất bại trong việc kiểm soát những tác hại do AI gây ra, đồng thời bất lực trong việc chứng minh những lợi ích thuyết phục dành cho những con người bình thường.
        </ArticleParagraph>

        <div className="space-y-4 my-6">
          <ArticlePillarCard
            pillarNumber="01"
            title="Đừng Đổ Lỗi Cho 'Sự Thiếu Hiểu Biết' Của Người Dân"
            badgeColor="amber"
          >
            <p className="text-sm text-foreground/90 leading-relaxed font-medium">
              Thật là một sai lầm chết người khi các nhà lãnh đạo công nghệ tự huyễn hoặc rằng: <em>&quot;Người dân phản đối chỉ vì họ chưa hiểu về AI.&quot;</em>
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-2">
              Các khảo sát đã chứng minh phần lớn dân chúng đều đã tự mình trải nghiệm các công cụ AI. Và ngay cả những người chưa trực tiếp gõ prompt, họ cũng bị bủa vây bởi các đoạn video giả mạo, nội dung rác do bot tạo ra trên mạng mỗi ngày. Họ không hề ngu dốt; họ đang đánh giá công nghệ dựa trên những gì họ tận mắt chứng kiến.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="02"
            title="Tác Động Môi Trường Không Thể Đứng Độc Lập Khỏi Giá Trị"
            badgeColor="indigo"
          >
            <p className="text-sm text-foreground/90 leading-relaxed font-medium">
              Môi trường chỉ là ngòi nổ; giá trị ròng mới là nguyên nhân gốc rễ.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-2">
              Chúng ta từng chấp nhận những nhà máy điện than hay những xa lộ khổng lồ vì lợi ích của chúng là không thể chối cãi. Với Data Center, công chúng không tin rằng những lợi ích thực tế hay lý thuyết của AI đủ sức bù đắp cho cái giá mà họ phải trả. Chừng nào ngành AI chưa thay đổi được thực tế đó, <strong>dư luận sẽ không bao giờ thay đổi</strong>.
            </p>
          </ArticlePillarCard>
        </div>

        {/* Author Note and Wrap */}
        <div className="my-8 p-6 rounded-2xl bg-muted/30 border border-border/80 space-y-3">
          <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
            LỜI KẾT
          </div>
          <p className="text-sm sm:text-base text-foreground font-serif italic leading-relaxed">
            &quot;Người dân có thể chấp nhận sự đánh đổi một khi họ nhìn thấy giá trị. Nhưng chừng nào các tập đoàn công nghệ vẫn tiếp tục tư nhân hóa mọi khoản lợi nhuận khổng lồ trong khi xã hội hóa toàn bộ rủi ro và chi phí tài nguyên xuống cộng đồng, thì làn sóng phản đối AI sẽ không chỉ dừng lại ở các cuộc biểu tình cục bộ — nó sẽ định hình lại toàn bộ tương lai của nền chính trị và kinh tế công nghệ trong thập kỷ tới.&quot;
          </p>
          <div className="pt-2 text-xs text-muted-foreground flex items-center justify-between border-t border-border/60">
            <span>Tác giả: <strong>Stephanie Kirmer</strong></span>
            <Link
              href="https://towardsdatascience.com/understanding-anti-ai-public-opinion/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline flex items-center gap-1 font-mono"
            >
              Bài viết gốc trên Towards Data Science <ExternalLinkIcon className="size-3" />
            </Link>
          </div>
        </div>
      </ArticleSection>
    </BlogArticleShell>
  );
}
