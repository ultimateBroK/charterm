"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  BuildingIcon,
  ExternalLinkIcon,
  FileTextIcon,
  FlameIcon,
  GlobeIcon,
  HistoryIcon,
  LandmarkIcon,
  LayersIcon,
  ScrollTextIcon,
  SearchIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import { ArticleCard } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { cn } from "@/lib/utils";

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
    motto: "Cai trị bằng Tự do Không giới hạn & Hỗn loạn",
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

export function KhiBaoChuaJargonDecoder() {
  const [activeJargon, setActiveJargon] = useState<number>(0);

  return (
    <div className="my-6 rounded-2xl border border-border bg-card/80 p-4 sm:p-6 shadow-sm space-y-4 backdrop-blur-sm">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 text-xs font-mono font-bold text-primary uppercase">
          <SearchIcon className="size-4" /> Ma Trận Đối Chiếu: Ngôn Ngữ Elite vs Tiếng Lòng Dân Nghèo
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">Bấm từng chủ đề để khám phá sự đối lập</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {JARGON_VS_REALITY.map((item, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveJargon(idx)}
            className={cn(
              "px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left border cursor-pointer",
              activeJargon === idx
                ? "border-blue-500 bg-blue-500/20 text-blue-300 shadow-2xs"
                : "border-border/70 bg-background/50 hover:bg-accent text-muted-foreground",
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
          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2">
            <div className="text-[11px] font-mono font-bold text-primary flex items-center gap-1.5">
              <FileTextIcon className="size-3.5" /> Giới Tinh Hoa (Ivy League / Think Tank) Nói:
            </div>
            <p className="text-xs sm:text-sm text-foreground/90 font-sans italic leading-relaxed">
              &ldquo;{JARGON_VS_REALITY[activeJargon].eliteJargon}&rdquo;
            </p>
            <div className="text-micro font-mono text-muted-foreground pt-1 border-t border-border/40">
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
            <div className="text-micro font-mono text-rose-300/70 pt-1 border-t border-rose-500/20">
              Hậu quả thực tế: Phẫn uất âm ỉ &amp; Niềm tin bị phản bội
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function KhiBaoChuaPlatoExplorer() {
  const [activeRegime, setActiveRegime] = useState<string>("tyranny");
  const current = PLATO_REGIMES.find((r) => r.id === activeRegime) || PLATO_REGIMES[4];

  return (
    <div className="my-6 rounded-2xl border border-border/80 bg-card p-4 sm:p-6 space-y-4 shadow-sm">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs font-mono font-bold text-foreground flex items-center gap-2">
          <LayersIcon className="size-4 text-primary" /> Chu Kỳ 5 Hình Thái Nhà Nước Theo Plato (Book VIII)
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">Bấm từng nấc thang để xem tiến trình thoái hóa</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
        {PLATO_REGIMES.map((regime) => (
          <button
            key={regime.id}
            type="button"
            onClick={() => setActiveRegime(regime.id)}
            className={cn(
              "p-3 rounded-xl border text-center transition-all cursor-pointer space-y-1",
              activeRegime === regime.id
                ? regime.theme + " ring-2 ring-blue-500/40 shadow-sm"
                : "border-border/70 bg-background/60 hover:bg-accent text-foreground/80",
            )}
          >
            <div className="text-[11px] font-mono font-black">{regime.num}. {regime.name}</div>
            <div className="text-xs font-bold truncate">{regime.vnName}</div>
          </button>
        ))}
      </div>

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
          <Badge variant="outline" className="font-mono text-micro">
            Người lãnh đạo: {current.ruler}
          </Badge>
        </div>
        <div className="text-xs font-medium text-foreground/90 font-sans italic">
          Phương châm: “{current.motto}”
        </div>
        <div className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border/40">
          Cách tự sụp đổ: {current.flaw}
        </div>
      </motion.div>
    </div>
  );
}

export function KhiBaoChuaCrisisTimeline() {
  return (
    <div className="my-6 rounded-2xl border border-border bg-card/80 p-4 sm:p-6 space-y-4 shadow-sm">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs font-mono font-bold text-primary uppercase flex items-center gap-2">
          <HistoryIcon className="size-4" /> Biên Niên Sử 9 Vết Nứt Lòng Tin Nước Mỹ
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">1961 → 2024</span>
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
            <div className="text-[11px] font-mono text-amber-900 dark:text-amber-400/90 pt-1 border-t border-border/40 flex items-start gap-1.5">
              <ZapIcon className="size-3.5 shrink-0 mt-0.5" />
              <span>Di chứng: {item.impact}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function KhiBaoChuaEmpireDecayGrid() {
  return (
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
              <span className="font-mono text-micro font-bold text-amber-900 dark:text-amber-400 inline-flex items-center gap-1 mr-1">
                <LandmarkIcon className="size-3 shrink-0" />
                <span>La Mã / Lịch sử:</span>
              </span>
              {item.rome}
            </div>
            <div className="text-muted-foreground">
              <span className="font-mono text-micro font-bold text-purple-900 dark:text-purple-400 inline-flex items-center gap-1 mr-1">
                <ScrollTextIcon className="size-3 shrink-0" />
                <span>Đại Thanh / Ottoman:</span>
              </span>
              {item.qing}
            </div>
            <div className="text-foreground font-medium bg-blue-50 dark:bg-blue-500/10 p-2 rounded-lg border border-blue-200 dark:border-blue-500/20">
              <span className="font-mono text-micro font-bold text-blue-900 dark:text-blue-400 mr-1">US (Nước Mỹ hôm nay):</span>
              {item.us}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function KhiBaoChuaVoterBlocsGrid() {
  return (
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
          <UsersIcon className="size-4" /> 2. Cử Tri Nam Giới Da Màu &amp; Dân Nghèo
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
          Tại Pennsylvania, Michigan, Ohio, cử tri lao động da trắng không bằng đại học đã &ldquo;ly dị vĩnh viễn&rdquo; với phe Dân chủ. Đối với họ, Dân chủ là đảng của giới tinh hoa Ivy League, những kẻ đã bán đứng sinh kế của họ cho toàn cầu hóa rồi quay lại lên lớp đạo đức.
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
  );
}

export function KhiBaoChuaSourceFooter() {
  return (
    <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-8">
      <div className="space-y-0.5">
        <div className="font-bold text-foreground text-sm">Bài luận của tác giả Bocchi981</div>
        <div>Đăng tải lần đầu trên diễn đàn r/VietTalk &amp; Substack (02/07/2025)</div>
        <div className="text-[11px] text-muted-foreground font-mono">Dữ liệu &amp; Hình ảnh độ phân giải cao được lưu trữ cục bộ</div>
      </div>
      <a
        href="https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors shadow-2xs shrink-0"
      >
        <ExternalLinkIcon className="size-3.5" />
        Đọc bài gốc trên Substack
      </a>
    </div>
  );
}
