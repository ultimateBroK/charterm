"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ActivityIcon,
  CheckIcon,
  CrosshairIcon,
  ExternalLinkIcon,
  EyeOffIcon,
  FileTextIcon,
  FlameIcon,
  ShieldCheckIcon,
  SlidersIcon,
  UsersIcon,
} from "lucide-react";
import { ArticleCard } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";

const JARGON_DECODERS = [
  {
    jargon: "Sự già dơ về mặt pháp lý / Vùng xám / Bypass rào cản",
    field: "Công pháp Quốc tế (R2P & ICJ)",
    academicText: "Hoa Kỳ khai thác khoảng trống định chế giữa Law of Recognition và Law on Use of Force nhằm tạo ra fait accompli mà không chịu trách nhiệm pháp lý kéo dài.",
    rawReality: "Cường quốc điều chiến đấu cơ, thả lính dù xuống bắt cóc nguyên thủ quốc gia khác và kiểm soát mỏ dầu lớn nhất thế giới. Kẻ mạnh tạo ra luật.",
    impactColor: "border-sky-500/30 text-sky-700 dark:text-sky-400 bg-sky-500/10",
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

const PERSONAS = [
  {
    id: "sheep",
    title: "1. Cừu Ngoan (99% Đám đông)",
    tag: "Tuân thủ Mù quáng",
    subtitle: "Hành động vì 'SỢ và TIN'",
    Icon: UsersIcon,
    behavior: "Dừng đèn đỏ vì tin đèn đỏ là 'đạo đức'. Đóng đủ các loại phí vì tin vào lòng yêu nước trên TV. Tin vào 'bánh vẽ' vĩ mô 10 năm nữa sẽ đến đồng cỏ xanh.",
    fatalFlaw: "Tự động tắt chế độ phản biện khi thấy bằng cấp hay sắc phục; khi sói đến thì chờ 'Nhà nước giải cứu' và xếp hàng vào lò mổ mà vẫn tưởng đi tắm.",
    quote: "“Nó nói cái gì mình không hiểu, chắc là nó thông minh hơn mình, nó có bằng Tiến sĩ Mỹ mà!”",
  },
  {
    id: "outlaw",
    title: "2. Phá luật Ngu dốt (Tội phạm vặt / Trẻ trâu)",
    tag: "Bản năng & Hỗn loạn",
    subtitle: "Phá luật để 'Chứng tỏ bản thân'",
    Icon: CrosshairIcon,
    behavior: "Vượt đèn đỏ để ra vẻ ngầu, trốn thuế lộ liễu, thách thức bộ máy cưỡng chế bằng sự manh động thiếu tính toán.",
    fatalFlaw: "Thiếu hiểu biết về cán cân lực lượng, làm mồi ngon cho bộ máy bạo lực hợp pháp trừng phạt thích đáng.",
    quote: "“Giỏi thì bắt tao đi! Luật pháp là rác rưởi!”",
  },
  {
    id: "predator",
    title: "3. Kẻ Săn mồi Thận trọng (Sói mặc Vest)",
    tag: "Hòa nhập nhưng Không hòa tan",
    subtitle: "Hành động vì tính toán lợi ích & sinh tồn",
    Icon: EyeOffIcon,
    behavior: "Dừng đèn đỏ vì tính toán: 'Vượt đèn tiết kiệm 30s nhưng rủi ro tai nạn/phạt là quá cao'. Đóng thuế như 'chi phí kinh doanh' trả cho băng mafia lớn nhất để yên ổn làm ăn. Luôn tích lũy Vàng, Tiền mặt, Tri thức thực chiến, Phương án B & C.",
    fatalFlaw: "Bị đám đông gọi là 'thực dụng' hoặc 'hèn nhát', nhưng chính là kẻ duy nhất sống sót nguyên vẹn khi biến cố lớn ập đến.",
    quote: "“Con sói khôn ngoan không bao giờ hú hét vô cớ để thợ săn biết vị trí. Nó đi nhẹ, nói khẽ, quan sát kỹ và chỉ nhe răng khi cần thiết.”",
  },
];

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

export function ChuHeoJargonDecoder() {
  const [selectedJargon, setSelectedJargon] = useState(0);

  return (
    <div className="my-6 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold text-emerald-500 flex items-center gap-1.5">
          <SlidersIcon className="size-4" /> Bảng đối chiếu: Ngôn từ Hàn lâm vs. Thực tế Trần trụi
        </div>
        <span className="text-xs text-muted-foreground">Nhấn để bóc trần</span>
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
                : "border-border/60 bg-card/40 hover:bg-accent/40",
            )}
          >
            <div className="flex items-center justify-between mb-1.5">
              <Badge variant="outline" className={cn("text-micro font-mono", item.impactColor)}>
                {item.field}
              </Badge>
              {selectedJargon === idx && <CheckIcon className="size-3.5 text-emerald-400" />}
            </div>
            <div className="font-bold text-sm text-foreground">{item.jargon}</div>
          </button>
        ))}
      </div>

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
  );
}

export function ChuHeoPowerCompareCard() {
  return (
    <ArticleCard variant="emerald" className="space-y-3">
      <div className="text-base font-bold text-emerald-500">So sánh sức sát thương thực tế:</div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
        <div className="p-3 rounded-xl bg-card border border-border/60 space-y-1">
          <div className="font-bold text-foreground flex items-center gap-1.5">
            <FileTextIcon className="size-4 text-primary" /> Nghị quyết của Liên Hợp Quốc
          </div>
          <p className="text-muted-foreground">
            In trên giấy bóng loáng, đóng dấu mộc đỏ chót, từ ngữ hoa mỹ. Nhưng khi xung đột nổ ra, nó không chặn nổi một viên đạn 9mm và không mua nổi một ổ bánh mì cho đứa trẻ tị nạn.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-card border border-border/60 space-y-1">
          <div className="font-bold text-foreground flex items-center gap-1.5">
            <FlameIcon className="size-4 text-rose-400" /> Tàu sân bay &amp; Hệ thống SWIFT
          </div>
          <p className="text-muted-foreground">
            Một nút bấm đóng băng tài khoản ngoại tệ từ Washington có thể đánh sụp một chính phủ trong 48 giờ. Một hạm đội áp sát bờ biển lập tức buộc kẻ cầm quyền phải ngồi vào bàn đàm phán.
          </p>
        </div>
      </div>
      <div className="text-xs text-muted-foreground italic border-t border-border/40 pt-2">
        Sự khác biệt nằm ở đâu? Không nằm ở cuốn sách luật dày cộp nó cầm, mà ở khả năng gây sát thương của nó.
      </div>
    </ArticleCard>
  );
}

export function ChuHeoCuiBonoSimulator() {
  const [selectedCuiBono, setSelectedCuiBono] = useState(0);

  return (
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
              selectedCuiBono === idx && "bg-primary hover:bg-primary/90 text-primary-foreground",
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
            <div className="p-3 rounded-xl border border-border bg-muted/40 space-y-1">
              <div className="text-xs font-bold text-primary">2. Dòng tiền về đâu?</div>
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
  );
}

export function ChuHeoPersonasExplorer() {
  const [selectedPersona, setSelectedPersona] = useState(2);
  const ActiveIcon = PERSONAS[selectedPersona].Icon;

  return (
    <div className="my-6 space-y-3">
      <div className="text-sm font-bold text-emerald-500 flex items-center gap-1.5">
        <UsersIcon className="size-4" /> Khám phá 3 vị thế đối diện với Luật pháp &amp; Quyền lực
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
                : "border-border/60 bg-card/40 hover:bg-accent/40",
            )}
          >
            <p.Icon className="size-5 text-primary mb-1.5" />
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-base font-bold text-foreground flex items-center gap-2">
              <ActiveIcon className="size-4 text-primary shrink-0" />
              <span>{PERSONAS[selectedPersona].title}</span>
            </div>
            <Badge variant="outline" className="text-xs font-mono text-emerald-400 border-emerald-500/30">
              {PERSONAS[selectedPersona].subtitle}
            </Badge>
          </div>
          <p className="text-sm text-foreground/90 leading-relaxed">
            {PERSONAS[selectedPersona].behavior}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Điểm chết người: {PERSONAS[selectedPersona].fatalFlaw}
          </p>
          <p className="rounded-lg border border-border-subtle bg-muted/40 px-3.5 py-2 font-serif italic text-xs sm:text-sm text-foreground/85">
            “{PERSONAS[selectedPersona].quote}”
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function ChuHeoTakeawaysAndFooter() {
  return (
    <>
      <ArticleCard variant="emerald" className="space-y-3 mt-6">
        <div className="flex items-center gap-2 font-bold text-base text-emerald-500">
          <ShieldCheckIcon className="size-5" />
          5 Nguyên Tắc Vàng của Kẻ Săn Mồi Thận Trọng
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-foreground/90">
          <li className="flex items-start gap-2">
            <span className="font-bold text-emerald-500 shrink-0">1.</span>
            <span>Không bao giờ tắt phản biện. Bằng cấp, học hàm, comple cà vạt chỉ chứng minh khả năng thi cử và viết lách trong viện hàn lâm, chưa nói lên đạo đức hay sức chống chọi trước sói.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-emerald-500 shrink-0">2.</span>
            <span>Nhìn thẳng vào súng và tiền. Mọi bộ luật hay khế ước xã hội đều đứng sau năng lực sát thương và cưỡng chế; đừng lẫn giữa lớp phấn son đạo đức và bộ máy bạo lực thật.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-emerald-500 shrink-0">3.</span>
            <span>Luôn hỏi 3 câu Cui Bono: ai hưởng lợi, dòng tiền chảy về đâu, và tại sao lại ban hành vào lúc này?</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-emerald-500 shrink-0">4.</span>
            <span>Hòa nhập nhưng không hòa tan. Tuân thủ luật vì tính toán rủi ro và lợi ích kinh doanh, không vì ngây thơ tin vào lời hoa mỹ, đồng thời giữ mình vô hại trước mắt kẻ cầm quyền.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-emerald-500 shrink-0">5.</span>
            <span>Tích lũy tài sản phòng vệ như vàng, tiền mặt, sức khỏe, kỹ năng thực chiến cùng phương án B &amp; C trước khi biến cố ập tới.</span>
          </li>
        </ul>
      </ArticleCard>

      <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted-foreground mt-6">
        <div>
          <div className="font-bold text-foreground">Bài luận của tác giả Bocchi981</div>
          <div>Đăng tải lần đầu trên diễn đàn r/VietTalk &amp; Substack (12/01/2026)</div>
        </div>
        <a
          href="https://viettalk.substack.com/p/chu-heo-chan-cuu"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors shadow-2xs"
        >
          <ExternalLinkIcon className="size-3.5" />
          Đọc bài gốc trên Substack
        </a>
      </div>
    </>
  );
}
