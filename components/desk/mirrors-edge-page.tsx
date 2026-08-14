"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeftIcon,
  AudioLinesIcon,
  BookIcon,
  BookOpenIcon,
  BookmarkIcon,
  BrainIcon,
  Building2Icon,
  CameraIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
  CompassIcon,
  CpuIcon,
  EyeIcon,
  FilterIcon,
  FingerprintIcon,
  FlagIcon,
  FootprintsIcon,
  Gamepad2Icon,
  HandshakeIcon,
  HeartHandshakeIcon,
  InfoIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LayersIcon,
  LightbulbIcon,
  ListFilterIcon,
  MessageSquareIcon,
  PlayIcon,
  QuoteIcon,
  RadarIcon,
  ScaleIcon,
  ScrollTextIcon,
  SearchIcon,
  Share2Icon,
  ShieldIcon,
  SkullIcon,
  SparklesIcon,
  SwordsIcon,
  UserCheckIcon,
  UsersIcon,
  WindIcon,
  ZapIcon,
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  AnimatePresence,
} from "motion/react";

import { cn } from "@/lib/utils";
import { PageHeader } from "./page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";

/* ------------------------------------------------------------------ */
/* Data Structures                                                     */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "tong-quan", label: "Tổng quan & Hero", icon: FlagIcon, cat: "Intro" },
  { id: "timeline", label: "Dòng thời gian series", icon: ClockIcon, cat: "Milestones" },
  { id: "cot-truyen-me1", label: "Cốt truyện ME1 (2008)", icon: ScrollTextIcon, cat: "Story" },
  { id: "cot-truyen-catalyst", label: "Cốt truyện Catalyst (2016)", icon: ScrollTextIcon, cat: "Story" },
  { id: "chuyen-dong", label: "Kể chuyện bằng chuyển động", icon: FootprintsIcon, cat: "Game Design" },
  { id: "an-du-thi-giac", label: "Ẩn dụ thị giác & Màu sắc", icon: EyeIcon, cat: "Design" },
  { id: "chu-de-lon", label: "Sáu chủ đề lớn", icon: CompassIcon, cat: "Analysis" },
  { id: "chinh-tri-xa-hoi", label: "Ẩn dụ chính trị - xã hội", icon: LandmarkIcon, cat: "Essays" },
  { id: "bai-hoc-cuoc-song", label: "10 Bài học cuộc sống", icon: LightbulbIcon, cat: "Lessons" },
  { id: "ban-do-nhan-vat", label: "Bản đồ nhân vật", icon: UsersIcon, cat: "Lore" },
  { id: "so-sanh-2-phan", label: "So sánh 2 phần game", icon: SwordsIcon, cat: "Matrix" },
  { id: "di-san", label: "Di sản series", icon: LandmarkIcon, cat: "Legacy" },
  { id: "thuat-ngu", label: "Từ điển thuật ngữ", icon: BookIcon, cat: "Glossary" },
  { id: "trich-dan", label: "Trích dẫn ghi nhớ", icon: QuoteIcon, cat: "Quotes" },
] as const;

const INTRO_STATS = [
  { value: "2008", label: "Mirror's Edge ra mắt", sub: "Khởi đầu huyền thoại" },
  { value: "2016", label: "Catalyst reboot", sub: "Thế giới mở Glass" },
  { value: "2", label: "Thành phố Dystopia", sub: "Mặt đất vs Tầng mái" },
  { value: "DICE", label: "EA Studio", sub: "Đột phá game design" },
  { value: "Solar Fields", label: "Nhạc nền series", sub: "Ambient vượt thời gian" },
];

const TIMELINE = [
  {
    year: "2007",
    title: "Trailer đầu tiên gây sốc",
    body: "Đoạn trailer E3 giới thiệu một FPS không bắn súng — chỉ chạy. Câu thoại 'You live in a beautiful world' trở thành tuyên ngôn của series ngay từ trước khi game ra mắt.",
    tag: "Khởi đầu",
    icon: SparklesIcon,
    highlight: "FPS không bắn súng — chỉ parkour & chạy tự do",
  },
  {
    year: "2008",
    title: "Mirror's Edge (Phần gốc)",
    body: "Game gốc ra mắt trên PS3, Xbox 360 (11/2008) và PC (1/2009). Một thí nghiệm táo bạo: kể chuyện kháng chiến bằng parkour góc nhìn thứ nhất, giữa thành phố trắng toát với những vệt đỏ dẫn đường.",
    tag: "Gốc",
    icon: Gamepad2Icon,
    highlight: "Thành phố trắng tinh & Runner Vision tô đỏ",
  },
  {
    year: "2013",
    title: "Catalyst được hé lộ",
    body: "Tại E3 2013, EA trình diễn công nghệ mới với hình ảnh Faith thế hệ mới — mở đường cho một bản reboot toàn phần, chuyển từ tuyến tính sang thế giới mở.",
    tag: "Tái sinh",
    icon: CpuIcon,
    highlight: "Chuyển từ tuyến tính sang thế giới mở Glass",
  },
  {
    year: "2016",
    title: "Mirror's Edge: Catalyst",
    body: "Reboot ra mắt 6/2016: Faith trẻ tuổi, thành phố Glass rộng mở, hệ thống chiến đấu cận chiến, và câu chuyện về Reflection — nanite kiểm soát tâm trí. Đồ họa đẹp, nhưng kịch bản bị chê hời hợt.",
    tag: "Reboot",
    icon: LayersIcon,
    highlight: "Dự án nanite Reflection kiểm soát tâm trí",
  },
  {
    year: "Nay",
    title: "Câu chuyện bỏ ngỏ & Di sản",
    body: "EA chưa công bố phần ba. Series vẫn được nhớ như một trong những thí nghiệm táo bạo nhất về 'kể chuyện bằng chuyển động' — nơi tự do được cảm nhận bằng chính đôi chân, và cộng đồng vẫn chạy time trial sau gần 20 năm.",
    tag: "Di sản",
    icon: FlagIcon,
    highlight: "Cộng đồng time trial vẫn duy trì sau gần 20 năm",
  },
];

const STORY_ME1 = [
  {
    step: "1",
    title: "Chị gái bị gài tội ám sát",
    body: "Faith giao một kiện hàng cho Celeste, runner đồng nghiệp. Cùng đêm đó, ứng viên thị trưởng Robert Pope bị ám sát — và Kate, chị gái Faith đang làm cảnh sát (CPF), bị dàn dựng thành thủ phạm. Kate từ chối bỏ trốn: trốn chạy chỉ làm cô trông có tội hơn. Faith bắt đầu tự điều tra — trái với lời khuyên của Mercury, người thầy muốn cô tránh xa rắc rối.",
    focus: "Mở đầu vụ án noir noir trên tầng mái",
    character: "Faith & Kate Connors",
  },
  {
    step: "2",
    title: "Nút thắt đầu tiên: Ropeburn",
    body: "Từ manh mối của Jacknife — một runner kỳ cựu đã 'đầu quân' cho giới thượng lưu — Faith lần ra Travis 'Ropeburn' Burfield, trưởng an ninh của Pope. Hắn thừa nhận đã gài tội Kate và thuê sát thủ, rồi bị một tay bắn tỉa hạ gục ngay trước mặt Faith. Đầu mối dẫn tới một công ty an ninh tư nhân: Pirandello Kruger.",
    focus: "Manh mối Pirandello Kruger",
    character: "Jacknife & Ropeburn",
  },
  {
    step: "3",
    title: "Sự thật: Dự án Icarus & Sát thủ Celeste",
    body: "Pirandello Kruger đang điều hành Project Icarus — chương trình đào tạo lực lượng đặc biệt để săn lùng runner và nắm quyền kiểm soát thành phố. Kẻ ám sát Pope hóa ra chính là Celeste: cô đã bán mình cho chương trình để đổi lấy một cuộc sống tốt hơn. Faith đối mặt Celeste và hiểu rằng hệ thống không chỉ dùng vũ lực — nó còn mua được người bằng sự an toàn.",
    focus: "Bản chất Project Icarus",
    character: "Celeste (Sát thủ săn Runner)",
  },
  {
    step: "4",
    title: "Cao trào ở Shard: Mất người thầy",
    body: "Faith leo lên tòa tháp Shard, nơi chính quyền ấp ủ kế hoạch 'Sabotage' — chiếm toàn quyền kiểm soát thành phố. Tại đây Jacknife, kẻ đã phản bội, giết Mercury — người thầy đã dạy Faith mọi thứ về nghề runner. Faith hạ Jacknife, phá hủy kế hoạch và phơi bày âm mưu trước thành phố.",
    focus: "Đỉnh cao tháp Shard & Sự hy sinh",
    character: "Mercury & Jacknife",
  },
  {
    step: "5",
    title: "Kết: Tiếp tục chạy",
    body: "Kate được minh oan, sự thật lộ ra, nhưng không có 'hạnh phúc mãi mãi'. Cảnh cuối: Faith chạy qua những mái nhà lúc bình minh — một mình, tự do. Thành phố vẫn còn đó với bộ máy của nó. Nhưng cô vẫn chạy, vì chạy là cách sống của kẻ không chịu khuất phục.",
    focus: "Tự do trên những mái nhà",
    character: "Faith Connors",
  },
];

const STORY_CATALYST = [
  {
    step: "1",
    title: "Ra tù, trở lại đường chạy",
    body: "Faith — mồ côi từ nhỏ vì cha mẹ bị KrugerSec giết — bị bắt sau một vụ làm ăn thất bại, mang nợ trùm tội phạm Dogen. Hai năm sau cô ra tù, được Noah, người đã nuôi nấng cô, nhận lại vào băng runner. Cô chưa muốn dính vào chính trị — chỉ muốn trả nợ.",
    focus: "Thành phố Glass & Mạng lưới Grid",
    character: "Faith & Noah",
  },
  {
    step: "2",
    title: "Vụ trộm dẫn tới Reflection",
    body: "Trong một vụ đánh cắp dữ liệu, Faith tự ý lấy thêm một ổ cứng chứa bản thiết kế tuyệt mật của dự án 'Reflection' — và bị chính Gabriel Kruger, CEO của KrugerSec, nhìn thấy. Từ đây, toàn bộ runner ở Glass bị săn đuổi. Ổ cứng hé lộ: Reflection là nanite tiêm vào dân chúng, điều khiển từ xa để 'điều chỉnh' cảm xúc và suy nghĩ.",
    focus: "Ổ cứng nanite kiểm soát tâm trí",
    character: "Gabriel Kruger",
  },
  {
    step: "3",
    title: "Cái giá của những lựa chọn",
    body: "Noah bị KrugerSec bắt, bị thí nghiệm bằng nanite nguyên mẫu và chết ngay trước mặt Faith — cú sốc đẩy cô vào khủng hoảng niềm tin. Trong khi đó, tổ chức kháng chiến bạo lực Black November bị phục kích; Icarus và các runner khác bị tiêm nanite. Faith nhận ra cô không thể đứng ngoài: hệ thống sẽ không tha cho bất kỳ ai chọn tự do.",
    focus: "Sự hy sinh của Noah & Kháng chiến",
    character: "Noah & Rebecca Thane",
  },
  {
    step: "4",
    title: "Sự thật về gia đình",
    body: "Isabel Kruger — con gái Gabriel — hóa ra chính là Caitlyn, em gái thất lạc của Faith, bị tách ra trong vụ bạo loạn năm xưa và được Kruger nhận nuôi. Hai chị em đứng hai phía chiến tuyến: một người chạy, một người kế nghiệp đế chế. Kruger tiết lộ Reflection thực chất là 'phương thuốc' chữa bệnh phổi mãn tính cho Isabel — lý do hắn tự biện minh cho việc kiểm soát cả thành phố.",
    focus: "Trái tim hai phía chiến tuyến",
    character: "Isabel Kruger (Caitlyn Connors)",
  },
  {
    step: "5",
    title: "Đỉnh Shard và kết thúc mở",
    body: "Plastic và nhà khoa học Aline Maera chế ra virus vô hiệu hóa Reflection. Faith leo lên đỉnh Shard, kích hoạt virus, chứng kiến tòa tháp nổ tung và Gabriel tử nạn. Isabel lên thay, tiếp tục điều hành KrugerSec. Không có cuộc cách mạng nào trọn vẹn — nhưng ở phần cuối, Faith trở thành biểu tượng: hình xăm runner của cô được cả một thế hệ trẻ Glass sao chép.",
    focus: "Biểu tượng tự do truyền cảm hứng",
    character: "Faith & Isabel",
  },
];

const MOVEMENT_POINTS = [
  {
    icon: Gamepad2Icon,
    title: "Bạn không điều khiển Faith — bạn là Faith",
    body: "Góc nhìn thứ nhất không có cảnh quay 'nhìn từ xa'. Khi Faith lao xuống vực, bạn cảm nhận cú rơi. Khi cô trượt chân, chính tay bạn giữ phím. Game không kể cho bạn nghe về sự nguy hiểm của tự do — nó bắt bạn tự chịu nó.",
    badge: "First-Person Immersion",
  },
  {
    icon: ZapIcon,
    title: "Momentum là ngôn ngữ chính",
    body: "Trong Mirror's Edge, đứng im là thua. Mỗi màn chơi là một chuỗi động tác liền mạch: chạy đà, nhảy, bám, lăn tiếp đất — vỡ nhịp là rơi. Game dùng chính cảm giác vật lý để dạy triết lý: tự do không phải trạng thái, mà là dòng chảy không được phép ngừng.",
    badge: "Flow & Physics",
  },
  {
    icon: EyeIcon,
    title: "Runner vision: dạy bạn cách nhìn",
    body: "Ban đầu bạn chạy theo vệt đỏ. Càng chơi, bạn càng nhận ra mình đã học cách tự đọc không gian — vệt đỏ chỉ còn là gợi ý. Đó là vòng lặp hoàn hảo của việc học: hệ thống dạy bạn quy tắc, rồi bạn vượt qua quy tắc.",
    badge: "Visual Learning Loop",
  },
  {
    icon: FootprintsIcon,
    title: "Chết = ngã, không phải thất bại",
    body: "Không có màn hình 'Game Over' trừu tượng — Faith chỉ rơi. Cú ngã không phải hình phạt mà là dữ liệu: sai ở đâu, sửa ở đó, chạy lại. Cách game xử lý thất bại cũng là một bài học: người chạy giỏi không phải người không ngã.",
    badge: "Trial & Iteration",
  },
  {
    icon: FlagIcon,
    title: "Time trial: tự do có thước đo",
    body: "Các màn chạy tính giờ biến sự tự do thành kỹ năng đo đếm được: cùng một mái nhà, bạn có thể chạy nhanh hơn chính mình. Thông điệp ngầm: tự do không phải sự buông thả — nó là trình độ, là sự tinh tế, là việc bạn hiểu không gian đến mức nào.",
    badge: "Mastery Metrics",
  },
  {
    icon: MessageSquareIcon,
    title: "Chạy là lời nói",
    body: "Runner chuyển thư vì hệ thống kiểm soát mọi kênh liên lạc. Trong thế giới đó, việc di chuyển qua nóc nhà là một hành động chính trị — và là cách duy nhất để một lời nói thật đến được tay người cần nghe. Tự do ngôn luận, khi bị bịt kín, sẽ tìm đường qua đôi chân.",
    badge: "Physical Free Speech",
  },
];

const METAPHORS = [
  {
    icon: Building2Icon,
    title: "Glass — lồng kính trong suốt",
    body: "Thành phố của Catalyst tên là Glass vì ba lý do: đẹp và bóng bẩy như kính, trong suốt đến mức không có nơi nào để trốn (mọi thứ đều bị nhìn thấy), và dễ vỡ như kính — một chạm nhẹ cũng đủ nứt. Đó chính xác là cách các đế chế kiểm soát hoạt động: họ không cần tường cao, chỉ cần khiến bạn tin rằng ở trong lồng là an toàn nhất.",
  },
  {
    icon: SparklesIcon,
    title: "Reflection — tấm gương của thời đại số",
    body: "Chương trình nanite kiểm soát tâm trí của Catalyst có tên Reflection — sự phản chiếu. Năm 2016, nó nghe như khoa học viễn tưởng; ngày nay nó là thuật toán feed biết bạn sợ gì, hệ thống chấm điểm xã hội, quảng cáo điều khiển cảm xúc. Phê bình của game nhắm thẳng vào nỗi sợ big tech: khi suy nghĩ của bạn bị 'điều chỉnh' mà bạn không hay, tự do đã chết từ lâu.",
  },
  {
    icon: CameraIcon,
    title: "City Eyes — con mắt không chớp",
    body: "Cả hai phần đều được xây quanh giám sát: camera, máy bay theo dõi, cuộc gọi bị nghe lén. Điểm tinh tế là game không bao giờ vẽ ra những tên cảnh sát độc ác — chỉ vẽ ra một hệ thống mà ai cũng là mắt xích. Điều khiến nó đáng sợ không phải sự tàn bạo, mà là sự vô danh: không ai cần ghét bạn để theo dõi bạn.",
  },
  {
    icon: EyeIcon,
    title: "Mirror's Edge — sống ở bờ vực của tấm gương",
    body: "Tựa game — 'bờ vực của tấm gương' — gói trọn tư thế tồn tại của Faith: cô không ở trong hệ thống, cũng không hoàn toàn ngoài nó. Cô sống ngay trên rìa, nơi bề mặt phản chiếu kết thúc và thực tại bắt đầu — đủ gần để nhìn rõ bộ mặt thật của thành phố, đủ xa để không bị nuốt chửng. Mỗi bước nhảy giữa hai mái nhà là một cú bước qua rìa đó: khoảnh khắc duy nhất bạn hoàn toàn tự do, vì không có gì — không luật lệ, không camera, không nợ nần — chạm được vào bạn giữa trời.",
  },
];

const THEMES = [
  {
    icon: ScaleIcon,
    title: "Tự do vs. An toàn",
    body: "Thành phố trong Mirror's Edge sạch đẹp, không tội phạm — nhưng đổi lại mọi thông tin liên lạc bị giám sát, truyền thông bị kiểm soát, dân chủ chỉ là hình thức. Câu hỏi trung tâm của cả series: bạn sẵn sàng từ bỏ bao nhiêu tự do để có một cuộc sống thoải mái? Mỗi nhân vật phản diện đều là một câu trả lời khác nhau cho câu hỏi này — và Faith là câu trả lời duy nhất nói 'không'.",
  },
  {
    icon: RadarIcon,
    title: "Giám sát & kiểm soát",
    body: "Ở phần một, mọi cuộc gọi đều bị nghe lén; đến Catalyst, Reflection nâng nó lên tột cùng — nanite tiêm vào cơ thể để điều chỉnh cảm xúc và suy nghĩ của dân chúng qua mạng lưới gridLink. Kiểm soát không còn cần súng: chỉ cần thuật toán biết bạn sợ gì. Series tiên đoán một thế giới nơi quyền lực không cưỡng bức bạn — nó chỉ cần khiến bạn muốn điều nó muốn.",
  },
  {
    icon: HeartHandshakeIcon,
    title: "Niềm tin & phản bội",
    body: "Celeste — runner đồng nghiệp — hóa ra là sát thủ đã bán mình để có cuộc sống tốt hơn. Jacknife giết Mercury, người thầy của Faith. Nhưng bên cạnh đó là Miller, Noah, Plastic — những người sẵn sàng đứng về phía cô. Series dạy rằng tin người là cần thiết, nhưng phải tin có chọn lọc: kẻ phản bội thường không phải kẻ mạnh nhất, mà là kẻ mệt mỏi nhất với cuộc chơi.",
  },
  {
    icon: ZapIcon,
    title: "Chuyển động = Tự do",
    body: "Runner không có súng — chỉ có đôi chân và khả năng đọc không gian. Họ chạy qua những 'khoảng trống' hệ thống bỏ sót: nóc nhà, ống thông gió, ngõ hẻm. Khi quyền lực kiểm soát mọi con đường, tự do nằm ở việc tìm ra con đường họ chưa từng nghĩ tới. Đây là điểm khác biệt lớn nhất của series so với các game phản kháng khác: vũ khí của bạn không phải súng, mà là sự hiểu biết về không gian.",
  },
  {
    icon: LandmarkIcon,
    title: "Gia đình & hai con đường",
    body: "Kate (ME1) chọn vào CPF để thay đổi hệ thống từ bên trong; Caitlyn (Catalyst) bị hệ thống nhận nuôi và trở thành người kế nghiệp nó. Cả hai đều là 'tấm gương' của Faith: cùng một máu, cùng một nỗi đau mất cha mẹ — nhưng đứng hai phía. Series đặt câu hỏi khó: ranh giới giữa 'đổi hệ thống từ trong' và 'bị hệ thống đổi' mong manh đến mức nào?",
  },
  {
    icon: WindIcon,
    title: "Chủ nghĩa tiêu dùng như thuốc an thần",
    body: "Glass tràn ngập biển quảng cáo, trung tâm mua sắm và lời hứa về sự thoải mái. Employs không bị đe dọa — họ bị ru ngủ. Series vẽ ra một xã hội nơi người ta bán tự do lấy tiện nghi mà không hề nhận ra mình đang giao dịch: không cần kiểm duyệt bạo lực, chỉ cần khiến cuộc sống đủ dễ chịu để không ai muốn đặt câu hỏi.",
  },
];

const LESSONS = [
  {
    icon: KeyRoundIcon,
    title: "Tự do là một lựa chọn mỗi ngày",
    body: "Câu mở đầu nổi tiếng của series: bạn sống trong một thế giới đẹp — không phải vì bị ép, mà vì bạn chọn như vậy. Hạnh phúc và tự do không phải món quà hệ thống ban phát; chúng là quyết định bạn lặp lại mỗi sáng. Faith không có siêu năng lực — cô chỉ có một lựa chọn không chịu nhượng bộ.",
    quote: "You live in a beautiful world. Not because you have to — but because you choose to.",
  },
  {
    icon: ZapIcon,
    title: "Giữ đà — đứng im là ngã",
    body: "Cơ chế chơi của Mirror's Edge cũng là triết lý của nó: dừng lại giữa chừng là rơi. Trong đời, khi sợ hãi, người ta thường đứng im chờ 'đủ can đảm' — nhưng can đảm chỉ đến khi bạn bắt đầu chạy. Tiến về phía trước dù chưa thấy hết đường: bước nhảy đầu tiên bao giờ cũng là bước khó nhất, nhưng nó là bước duy nhất đưa bạn sang mái nhà bên kia.",
  },
  {
    icon: WindIcon,
    title: "Sống trong khoảng trống của hệ thống",
    body: "Runner tồn tại ở những nơi camera không với tới. Mọi thứ mới mẻ, tự do và sáng tạo đều sinh ra ở rìa — không phải trung tâm của trật tự. Đừng sợ bị xem là 'ngoài lề'; đó thường là nơi duy nhất bạn được là chính mình, và là nơi những ý tưởng mà trung tâm không dám nghĩ tới được sinh ra.",
  },
  {
    icon: FootprintsIcon,
    title: "Ngã là một phần của cuộc chạy",
    body: "Faith ngã hàng trăm lần trong game — và mỗi lần đều đứng dậy chạy tiếp. Thất bại không phải điểm kết thúc hành trình; nó là một nhịp trong chuỗi chuyển động. Người chạy giỏi không phải người không ngã, mà là người ngã xong đứng dậy nhanh nhất — và quan trọng hơn, nhớ được mình đã ngã ở đâu để không ngã lần hai.",
  },
  {
    icon: EyeIcon,
    title: "Đọc không gian — nhìn trước khi nhảy",
    body: "Runner giỏi không chạy nhanh hơn — họ nhìn xa hơn. Trước mỗi cú nhảy, Faith đã đọc trước ba bước tiếp theo. Trong đời cũng vậy: người thành công thường không phải người phản ứng nhanh nhất, mà là người nhìn thấy cấu trúc của vấn đề trước khi lao vào. Quan sát là nửa đầu của mọi hành động.",
  },
  {
    icon: HeartHandshakeIcon,
    title: "Tin người, nhưng phải kiểm chứng",
    body: "Celeste bán mình để đổi lấy cuộc sống tốt hơn; Jacknife phản bội vì danh vọng. Còn Mercury, Miller, Noah thì sẵn sàng hy sinh. Bài học không phải 'đừng tin ai' mà là: quan sát hành động dài hạn, không lời hứa ngắn hạn — và luôn giữ cho mình một con đường thoát. Lòng tin đúng chỗ là sức mạnh; lòng tin mù quáng là cái bẫy.",
  },
  {
    icon: CompassIcon,
    title: "Chọn đường đi của riêng mình",
    body: "ME1 cho phép nhiều con đường lên cùng một đích: không có 'đường đúng', chỉ có đường của bạn. Hệ thống vẽ sẵn một lộ trình cho mọi người — công việc, nhà ở, lối sống. Nhưng giữa các điểm mà hệ thống nối với nhau, luôn có những mái nhà, những lối tắt, những con đường chỉ bạn thấy. Hãy tìm lấy con đường của mình.",
  },
  {
    icon: UsersIcon,
    title: "Tự do không bao giờ chỉ của một người",
    body: "Faith một mình thì chỉ là kẻ chạy trốn; Faith cùng Mercury, Kate, Noah, Plastic, Icarus mới là cuộc kháng chiến. Mọi cuộc trốn thoát trong game đều cần ai đó mở cửa, chặn lính, đánh lạc hướng. Bài học: đừng cô độc hóa cuộc chiến của mình — cộng đồng là thứ duy nhất hệ thống không thể theo dõi hết.",
  },
  {
    icon: FingerprintIcon,
    title: "Đừng để hệ thống định nghĩa bạn",
    body: "Faith bị xếp loại là mồ côi, là phạm nhân, là 'con nợ' — nhưng cô tự định nghĩa mình là runner, rồi thành biểu tượng của giới trẻ Glass. Reflection của thời hiện đại là điểm tín dụng xã hội, hồ sơ số, thuật toán xếp hạng bạn. Nhãn dán không phải con người: hệ thống có thể ghi bạn vào hồ sơ của nó, nhưng không ai có thể ghi bạn vào cuộc đời của bạn trừ chính bạn.",
  },
  {
    icon: FlagIcon,
    title: "Đích đến không phải nơi ngừng chạy",
    body: "Cả hai phần game đều kết thúc khi thành phố vẫn còn đó, hệ thống chưa sụp đổ — nhưng Faith vẫn chạy. Tự do không phải một trạng thái hoàn hảo ở cuối con đường — nó chính là việc bạn vẫn đang chạy. Đừng chờ đến khi mọi thứ hoàn hảo mới sống: hãy sống tự do ngay trên con đường bạn đang đi.",
  },
];

const CHARACTER_GROUPS = [
  {
    key: "me1",
    title: "Mirror's Edge (2008)",
    subtitle: "Xung đột phe phái white city",
    allies: [
      { name: "Faith Connors", role: "Runner chính" },
      { name: "Mercury (Merc)", role: "Điều hành & Người thầy" },
      { name: "Kate Connors", role: "Cảnh sát CPF (Chị gái)" },
      { name: "Lieutenant Miller", role: "Cảnh sát liêm chính" },
    ],
    betrayers: [
      { name: "Celeste", role: "Runner phản bội (Sát thủ Icarus)" },
      { name: "Jacknife", role: "Runner cũ bán mình" },
      { name: "Travis Ropeburn", role: "Trưởng an ninh Pope" },
    ],
    system: [
      { name: "Pirandello Kruger", role: "Công ty an ninh tư nhân" },
      { name: "Project Icarus", role: "Đặc nhiệm săn Runner" },
      { name: "CPF High Command", role: "Cảnh sát thành phố" },
    ],
  },
  {
    key: "catalyst",
    title: "Catalyst (2016)",
    subtitle: "Đế chế KrugerSec vs Resistance",
    allies: [
      { name: "Faith Connors", role: "Runner huyền thoại" },
      { name: "Noah Roisin", role: "Thủ lĩnh Cabal Runners" },
      { name: "Plastic", role: "Hacker thiên tài" },
      { name: "Icarus", role: "Runner đối thủ / Đồng minh" },
    ],
    betrayers: [
      { name: "Gabriel Kruger", role: "CEO KrugerSec (Kẻ phản diện)" },
      { name: "Isabel Kruger", role: "Caitlyn Connors (Em gái)" },
      { name: "Rebecca Thane", role: "Thủ lĩnh Black November (Bạo lực)" },
    ],
    system: [
      { name: "Conglomerate", role: "Liên minh 13 tập đoàn" },
      { name: "KrugerSec (K-Sec)", role: "Quân đội & Cảnh sát tư" },
      { name: "GridLink & Reflection", role: "Mạng lưới nanite giám sát" },
    ],
  },
];

const DEEP_DIVES = [
  {
    game: "Mirror's Edge (2008)",
    characters: [
      {
        name: "Faith Connors",
        role: "Nhân vật chính",
        body: "Mất mẹ từ năm 16 tuổi trong vụ bạo loạn November Riots. Nhờ Mercury nhận nuôi và huấn luyện, Faith trở thành runner giỏi nhất. Động lực của cô ở ME1 thuần túy là tình chị em: giải cứu Kate khỏi án tù oan.",
      },
      {
        name: "Mercury (Merc)",
        role: "Người thầy",
        body: "Cựu runner, giờ ngồi trước màn hình chỉ đường cho Faith. Merc là la bàn đạo đức của series: dạy Faith không dùng súng, không giết người unnecessarily. Cái chết của ông ở cuối ME1 là mất mát lớn nhất của Faith.",
      },
      {
        name: "Celeste",
        role: "Runner đồng nghiệp -> Phản bội",
        body: "Chạy cùng Faith nhưng mệt mỏi với cuộc sống ngoài vòng pháp luật. Cô tham gia Project Icarus vì muốn sự an toàn và tiền bạc — một minh chứng rằng hệ thống không chỉ dùng bạo lực mà còn mua được người bằng tiện nghi.",
      },
      {
        name: "Jacknife",
        role: "Kẻ môi giới ngầm -> Phản bội",
        body: "Cựu runner bán thông tin cho cả hai bên. Jacknife đại diện cho những kẻ sống chủ nghĩa cơ hội: không tin vào hệ thống, nhưng cũng không tin vào tự do — chỉ tin vào tiền. Hắn giết Merc và chết khi rơi khỏi máy bay.",
      },
    ],
  },
  {
    game: "Catalyst (2016)",
    characters: [
      {
        name: "Faith Connors",
        role: "Reboot version",
        body: "Trẻ hơn, bồng bột hơn. Vừa ra tù hai năm, mang nợ Dogen. Hành trình của Faith ở Catalyst là từ một kẻ chạy để trả nợ cá nhân thành một người nhận ra trách nhiệm với cả thành phố Glass.",
      },
      {
        name: "Gabriel Kruger",
        role: "Phản diện chính",
        body: "CEO của KrugerSec. Kruger không phải tên độc ác tầm thường — hắn tin thật sự rằng con người cần bị kiểm soát để có trật tự. Hắn nhận nuôi Caitlyn (em Faith) sau vụ bạo loạn và tạo ra Reflection để 'bảo vệ' con gái nuôi.",
      },
      {
        name: "Isabel Kruger (Caitlyn Connors)",
        role: "Em gái Faith -> Kế nghiệp Kruger",
        body: "Bị tẩy não và nuôi dưỡng bởi kẻ đã giết cha mẹ mình. Caitlyn đứng ở thế giằng xé: một nửa muốn tin Faith, một nửa tin vào trật tự của KrugerSec. Cuối game cô tiếp tục điều hành KrugerSec — một kết thúc đầy bi kịch.",
      },
      {
        name: "Rebecca Thane",
        role: "Thủ lĩnh Black November",
        body: "Cùng lứa bạo loạn với cha mẹ Faith, nhưng chọn con đường bạo lực cực đoan. Rebecca đại diện cho bẫy của sự phản kháng: khi bạn dùng bạo lực mù quáng để chống lại kẻ ác, bạn trở thành kẻ ác thứ hai.",
      },
    ],
  },
];

const COMPARISON = [
  {
    aspect: "Cấu trúc thế giới",
    me1: "Tuyến tính (linear level design): màn chơi thiết kế tinh xảo như một câu đố tốc độ.",
    catalyst: "Thế giới mở (open world Glass): tự do chọn đường, nhưng nhiều đoạn lặp lại.",
  },
  {
    aspect: "Tông giọng & Không khí",
    me1: "Thời lượng ngắn, súc tích như phim noir; màu sắc rực rỡ nhưng lạnh lẽo, vô trùng.",
    catalyst: "Đồ họa hào nhoáng phong cách sci-fi hiện đại; lore đồ sộ hơn nhưng kịch bản loãng hơn.",
  },
  {
    aspect: "Hệ thống chiến đấu",
    me1: "Tập trung tuyệt đối vào chạy; có thể tước súng nhưng dùng súng làm chậm nhịp chạy.",
    catalyst: "Loại bỏ hoàn toàn súng; thay bằng hệ thống võ thuật cận chiến dựa trên đà di chuyển (momentum combat).",
  },
  {
    aspect: "Kẻ thù & Mối đe dọa",
    me1: "Cảnh sát CPF và đặc nhiệm Icarus — những kẻ săn đuổi cụ thể.",
    catalyst: "Lực lượng KrugerSec và hệ thống giám sát Reflection — một bộ máy vô danh kiểm soát tư tưởng.",
  },
  {
    aspect: "Động lực của Faith",
    me1: "Cá nhân & Gia đình: minh oan cho chị gái Kate Connors.",
    catalyst: "Khám phá quá khứ bản thân, cứu em gái Caitlyn và chống lại âm mưu Reflection.",
  },
  {
    aspect: "Di sản trong cộng đồng",
    me1: "Được coi là kiệt tác cult-classic; chế độ time trial sống động sau gần 20 năm.",
    catalyst: "Nhận phản hồi hỗn hợp từ giới chuyên môn; đồ họa đẹp nhưng lối chơi thế giới mở gây chia rẽ.",
  },
];

const LEGACY = [
  {
    title: "Tiên phong cho genre FPS Parkour",
    body: "Trước Mirror's Edge, góc nhìn thứ nhất chỉ dành cho việc cầm súng ngắm. DICE đã chứng minh góc nhìn thứ nhất có thể tạo ra cảm giác chuyển động cơ thể chân thật nhất. Các game sau này như Dying Light, Titanfall, Cyberpunk 2077 hay Ghostrunner đều mang dấu ấn của ME.",
    icon: Gamepad2Icon,
  },
  {
    title: "Âm nhạc vượt thời gian của Solar Fields",
    body: "Magnus Birgersson (Solar Fields) đã tạo ra một album ambient/downtempo biểu tượng: âm nhạc thay đổi theo nhịp chạy của người chơi, vừa thư thái vừa hồi hộp. Bài hát chủ đề 'Still Alive' do Lisa Miskovsky thể hiện trở thành bản anthem bất tử của series.",
    icon: AudioLinesIcon,
  },
  {
    title: "Bài học nhập môn cho Game Design",
    body: "Runner vision (tô đỏ vật thể tương tác) trở thành case-study giáo khoa về 'guiding the player without HUD' — dạy người chơi bằng màu sắc thay vì bản đồ nhỏ hay mũi tên chỉ đường. Nó cho thấy thiết kế thị giác thông minh có thể thay thế mọi chỉ dẫn khô khan.",
    icon: EyeIcon,
  },
  {
    title: "Cộng đồng Speedrun & Time Trial",
    body: "Mirror's Edge sở hữu một trong những cộng đồng speedrun bền bỉ nhất thế giới. Sau gần 20 năm, các runner thực thụ vẫn tìm ra những đường cắt góc (skips), kỹ thuật nhảy tối ưu hóa thời gian tính bằng miligiây — biến tự do trong game thành một nghệ thuật thể thao điện tử.",
    icon: FlagIcon,
  },
];

const GLOSSARY = [
  { term: "Runner", cat: "Roles", def: "Người chuyển phát bất hợp pháp chạy trên nóc nhà — nghề duy nhất trong thế giới ME dùng chính cơ thể làm phương tiện vượt qua sự kiểm soát." },
  { term: "CPF", cat: "Factions", def: "City Protection Force — lực lượng cảnh sát của ME1. Kate là một thành viên; cái tên nói lên tất cả: họ không bảo vệ người dân, họ bảo vệ thành phố khỏi người dân." },
  { term: "Project Icarus", cat: "Projects", def: "Chương trình của Pirandello Kruger trong ME1 — đào tạo lực lượng đặc biệt để săn lùng runner. Cái tên trớ trêu: Icarus là kẻ bay quá gần mặt trời." },
  { term: "Sabotage", cat: "Projects", def: "Kế hoạch bí mật của chính quyền ME1 — chiếm toàn quyền kiểm soát thành phố và đổ tội cho runner. Một 'vụ phá hoại' do chính kẻ nắm quyền dàn dựng." },
  { term: "Pirandello Kruger", cat: "Factions", def: "Tập đoàn an ninh tư nhân trong ME1 — tiền thân tư tưởng của KrugerSec: quyền lực nhà nước bán cho tư nhân." },
  { term: "Shard", cat: "Locations", def: "Tòa tháp cao nhất — trong ME1 là nơi chứa kế hoạch Sabotage; trong Catalyst là trụ sở KrugerSec. Hai lần Faith phải leo lên đỉnh cao nhất của quyền lực để phá nó." },
  { term: "Glass", cat: "Locations", def: "Thành phố của Catalyst — trắng, kính, 'hoàn hảo'. Tên gọi mang ba nghĩa: đẹp, trong suốt (giám sát), dễ vỡ." },
  { term: "Conglomerate", cat: "Factions", def: "Liên minh 13 tập đoàn cai trị Cascadia — chính phủ thay bằng hội đồng quản trị." },
  { term: "KrugerSec (K-Sec)", cat: "Factions", def: "Lực lượng an ninh của Kruger Holding — quân đội, cảnh sát và tòa án gộp làm một, phục vụ một gia đình." },
  { term: "Employs & Caste", cat: "Concepts", def: "Người dân Glass gọi là 'employs' (nhân viên), xếp theo đẳng cấp: midCaste ở trung tâm, loCaste bị đẩy ra ngoài. Công dân trong thế giới này không phải người dân — họ là nhân sự." },
  { term: "GridLink", cat: "Tech", def: "Mạng lưới kết nối của Glass — tương đương internet + mạng xã hội + hộ chiếu số. Kết nối là tiện nghi, cũng là dây xích." },
  { term: "City Eyes", cat: "Tech", def: "Hệ thống camera và máy bay giám sát của Glass — 'đôi mắt' không bao giờ chớp của KrugerSec." },
  { term: "Reflection", cat: "Tech", def: "Chương trình nanite tiêm vào dân chúng để điều chỉnh cảm xúc và suy nghĩ qua gridLink — kiểm soát tâm trí phiên bản 'nhân đạo': không cần xiềng xích, chỉ cần điều chỉnh ham muốn." },
  { term: "Black November", cat: "Factions", def: "Tổ chức kháng chiến bạo lực chống KrugerSec — câu trả lời cực đoan cho một hệ thống cực đoan." },
  { term: "Greylands", cat: "Locations", def: "Vùng đất bên ngoài Glass — nơi những người bị hệ thống loại bỏ sống. Rìa của bản đồ cũng là rìa của xã hội." },
  { term: "MAG Rope", cat: "Tech", def: "Dây kéo nam châm của Faith trong Catalyst — công cụ di chuyển duy nhất, tượng trưng: người runner dùng một sợi dây, không dùng súng." },
  { term: "Runner Vision", cat: "Concepts", def: "Cơ chế tô đỏ vật thể tương tác — ẩn dụ trung tâm của series: con đường thoát khỏi hệ thống luôn hiện hữu, chỉ cần học cách nhìn." },
  { term: "Time Trial", cat: "Concepts", def: "Chế độ chạy tính giờ — biến tự do thành kỹ năng đo đếm được, và trở thành trái tim của cộng đồng game." },
];

const QUOTES = [
  {
    text: "You live in a beautiful world. Not because you have to — but because you choose to.",
    source: "Trailer giới thiệu Mirror's Edge (2007)",
    game: "Mirror's Edge",
  },
  {
    text: "How much of your personal freedom are you willing to give up for a comfortable life? It's not one girl against this police-state dictatorship. It's more subtle than that.",
    source: "Jump Dash Roll — Phân tích ME1",
    game: "Mirror's Edge",
  },
  {
    text: "The whole world seems to be set in bright primary colours that make everything seem clean and appealing to the eye.",
    source: "Chronic Chronicler — 'On the Brink of Something'",
    game: "Mirror's Edge",
  },
  {
    text: "Follow the red line, or else.",
    source: "Ars Technica — Review Catalyst",
    game: "Catalyst",
  },
  {
    text: "An illusion of grandness: a glossy city covering up cardboard characters and an uninspired narrative.",
    source: "ThatFilmAndGameBlog — Review Catalyst",
    game: "Catalyst",
  },
  {
    text: "The idea of freedom is the overarching theme with the characters and setting. The conglomerate wishes to limit freedom of the employs in order to keep the current power structure.",
    source: "What Rots Your Brain — Phân tích Catalyst",
    game: "Catalyst",
  },
  {
    text: "Mirror's Edge showed us how movement could feel like freedom.",
    source: "Solar Fields — Nhạc sĩ của series",
    game: "Di sản",
  },
  {
    text: "Gabriel Kruger believes man needs to be controlled — a zealot of the 'Hobbes was right' school: without a strong state, humans destroy each other.",
    source: "TV Tropes — Phân tích nhân vật Catalyst",
    game: "Catalyst",
  },
];

/* ------------------------------------------------------------------ */
/* Motion Helpers                                                      */
/* ------------------------------------------------------------------ */

const EASE = [0.22, 1, 0.36, 1] as const;

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Stagger({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.05 } },
      }}
    >
      {children}
    </motion.div>
  );
}

function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: EASE },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Visualizers & Components                                           */
/* ------------------------------------------------------------------ */

function SectionHeader({
  id,
  icon: Icon,
  kicker,
  title,
  lead,
}: {
  id: string;
  icon: typeof ScrollTextIcon;
  kicker: string;
  title: string;
  lead?: string;
}) {
  return (
    <div id={id} className="scroll-mt-24 pt-3 pb-1">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-xl bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
          <Icon className="size-4" />
        </span>
        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-red-600 dark:text-red-400">
          {kicker}
        </span>
      </div>
      <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
        {title}
      </h2>
      {lead && (
        <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 text-pretty font-medium">
          {lead}
        </p>
      )}
    </div>
  );
}

/* Interactive Timeline Visualizer */
function TimelineVisualizer() {
  const [selectedIdx, setSelectedIdx] = useState(1);
  const activeItem = TIMELINE[selectedIdx];
  const Icon = activeItem.icon;

  return (
    <div className="rounded-2xl border border-red-500/20 bg-card/60 p-4 sm:p-6 backdrop-blur-md space-y-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/40 pb-4">
        <div>
          <span className="text-xs font-bold text-red-500 uppercase tracking-wider flex items-center gap-1.5">
            <SparklesIcon className="size-3.5" /> Interactive Timeline
          </span>
          <h3 className="text-base font-bold text-foreground mt-0.5">Dòng phát triển của Mirror's Edge</h3>
        </div>
        <div className="flex items-center gap-1.5">
          {TIMELINE.map((t, idx) => (
            <button
              key={t.year}
              onClick={() => setSelectedIdx(idx)}
              className={cn(
                "px-2.5 py-1 rounded-xl text-xs font-bold transition-all",
                selectedIdx === idx
                  ? "bg-red-500 text-white shadow-md shadow-red-500/20"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {t.year}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Node Track */}
      <div className="relative pt-2 pb-4">
        <div className="absolute top-1/2 left-0 right-0 h-1 -translate-y-1/2 bg-muted/60 rounded-full" />
        <div
          className="absolute top-1/2 left-0 h-1 -translate-y-1/2 bg-red-500 rounded-full transition-all duration-500"
          style={{ width: `${(selectedIdx / (TIMELINE.length - 1)) * 100}%` }}
        />
        <div className="relative flex justify-between items-center">
          {TIMELINE.map((t, idx) => {
            const isDone = idx <= selectedIdx;
            const isCurrent = idx === selectedIdx;
            return (
              <button
                key={t.year}
                onClick={() => setSelectedIdx(idx)}
                className="group flex flex-col items-center gap-2 focus:outline-none"
              >
                <div
                  className={cn(
                    "size-8 rounded-full flex items-center justify-center text-xs font-black transition-all duration-300 ring-4 ring-background",
                    isCurrent
                      ? "bg-red-500 text-white scale-125 shadow-lg shadow-red-500/30"
                      : isDone
                      ? "bg-red-500/20 text-red-500 border border-red-500/40"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {t.year.substring(0, 4)}
                </div>
                <span
                  className={cn(
                    "text-[11px] font-semibold hidden sm:inline-block transition-colors",
                    isCurrent ? "text-red-500 font-bold" : "text-muted-foreground"
                  )}
                >
                  {t.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail Card for Active Timeline */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeItem.year}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
          className="rounded-xl border border-border/50 bg-background/60 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                <Icon className="size-4" />
              </span>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">
                  Cột mốc {activeItem.year} · {activeItem.tag}
                </span>
                <h4 className="text-base font-bold text-foreground">{activeItem.title}</h4>
              </div>
            </div>
            <Badge variant="outline" className="border-red-500/30 bg-red-500/5 text-red-500 text-[11px] font-mono">
              {selectedIdx + 1} / {TIMELINE.length}
            </Badge>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            {activeItem.body}
          </p>

          <div className="flex items-center gap-2 pt-2 border-t border-border/30 text-xs font-semibold text-foreground/90">
            <span className="size-2 rounded-full bg-red-500 animate-pulse" />
            <span>Điểm nhấn: {activeItem.highlight}</span>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* Interactive Story Flowchart Component */
function StoryFlowchart({
  title,
  subtitle,
  steps,
  badgeText,
}: {
  title: string;
  subtitle: string;
  steps: typeof STORY_ME1;
  badgeText: string;
}) {
  const [activeStep, setActiveStep] = useState(0);
  const stepData = steps[activeStep];

  return (
    <div className="rounded-2xl border border-border/50 bg-card/50 p-4 sm:p-6 backdrop-blur-md space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-3">
        <div>
          <Badge variant="secondary" className="bg-red-500/10 text-red-500 border-red-500/20 font-bold text-[10px]">
            {badgeText}
          </Badge>
          <h3 className="text-lg font-extrabold text-foreground mt-1">{title}</h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>

        {/* Step Navigation Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={activeStep === 0}
            onClick={() => setActiveStep((prev) => Math.max(0, prev - 1))}
            className="h-8 text-xs rounded-xl"
          >
            Trước
          </Button>
          <span className="text-xs font-mono font-bold px-2 text-muted-foreground">
            {activeStep + 1}/{steps.length}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={activeStep === steps.length - 1}
            onClick={() => setActiveStep((prev) => Math.min(steps.length - 1, prev + 1))}
            className="h-8 text-xs rounded-xl bg-red-500/10 text-red-500 border-red-500/30 hover:bg-red-500/20"
          >
            Tiếp
          </Button>
        </div>
      </div>

      {/* Horizontal Story Nodes */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {steps.map((s, idx) => {
          const isActive = idx === activeStep;
          return (
            <button
              key={s.step}
              onClick={() => setActiveStep(idx)}
              className={cn(
                "flex flex-col items-center p-2.5 rounded-xl border transition-all text-left group",
                isActive
                  ? "border-red-500 bg-red-500/10 shadow-sm"
                  : "border-border/40 bg-background/30 hover:border-border hover:bg-background/60"
              )}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={cn(
                    "size-5 rounded-full flex items-center justify-center text-[10px] font-bold",
                    isActive ? "bg-red-500 text-white" : "bg-muted text-muted-foreground"
                  )}
                >
                  {s.step}
                </span>
                {isActive && <span className="size-1.5 rounded-full bg-red-500 animate-ping" />}
              </div>
              <span
                className={cn(
                  "mt-2 text-[11px] font-bold line-clamp-1 w-full text-left",
                  isActive ? "text-red-500" : "text-foreground/80 group-hover:text-foreground"
                )}
              >
                {s.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Step Reader Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={stepData.step}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.25 }}
          className="rounded-xl border border-red-500/20 bg-background/70 p-4 sm:p-5 space-y-3 relative overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="size-6 rounded-full bg-red-500 text-white flex items-center justify-center text-xs font-bold">
                {stepData.step}
              </span>
              <h4 className="text-sm sm:text-base font-extrabold text-foreground">{stepData.title}</h4>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5">
                <UsersIcon className="size-3 mr-1" />
                {stepData.character}
              </Badge>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {stepData.body}
          </p>

          <div className="flex items-center gap-2 text-xs font-semibold text-red-500 bg-red-500/5 px-3 py-1.5 rounded-lg border border-red-500/15">
            <SparklesIcon className="size-3.5 shrink-0" />
            <span>Trọng tâm cốt truyện: {stepData.focus}</span>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* Glass City Hierarchy Visualizer */
function CityHierarchyDiagram() {
  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 p-4 sm:p-6 backdrop-blur-md space-y-4">
      <div className="flex items-center justify-between border-b border-border/30 pb-3">
        <div>
          <span className="text-xs font-bold text-red-500 uppercase tracking-wider flex items-center gap-1.5">
            <LayersIcon className="size-3.5" /> Social Hierarchy
          </span>
          <h3 className="text-base font-bold text-foreground">Sơ đồ tầng lớp quyền lực Glass</h3>
        </div>
        <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 text-[11px]">
          Phân cấp xã hội
        </Badge>
      </div>

      <div className="space-y-2 max-w-2xl mx-auto pt-2">
        {/* Tier 1 */}
        <div className="rounded-xl border border-red-500/40 bg-gradient-to-r from-red-500/20 via-red-500/10 to-red-500/5 p-3 text-center shadow-sm">
          <div className="flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm text-red-500">
            <LandmarkIcon className="size-4" />
            <span>Tầng 1: Hội đồng Conglomerate (13 Tập đoàn)</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            CEO Gabriel Kruger & giới tài phiệt — Nắm toàn bộ chính quyền, truyền thông & quân đội tư nhân
          </p>
        </div>

        {/* Tier 2 */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-center">
          <div className="flex items-center justify-center gap-2 font-bold text-xs sm:text-sm text-emerald-600 dark:text-emerald-400">
            <ShieldIcon className="size-4" />
            <span>Tầng 2: Lực lượng KrugerSec & Giám sát GridLink</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Quân đội, cảnh sát, hệ thống City Eyes & dự án nanite Reflection kiểm soát tâm trí
          </p>
        </div>

        {/* Tier 3 */}
        <div className="rounded-xl border border-border/40 bg-background/50 p-3 text-center">
          <div className="flex items-center justify-center gap-2 font-bold text-xs sm:text-sm text-foreground/90">
            <UsersIcon className="size-4" />
            <span>Tầng 3: Employs (MidCaste & LoCaste)</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Công dân thành phố Glass — Đổi tự do cá nhân & quyền riêng tư lấy tiện nghi vật chất
          </p>
        </div>

        {/* Tier 4 */}
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-center ring-1 ring-amber-500/20">
          <div className="flex items-center justify-center gap-2 font-extrabold text-xs sm:text-sm text-amber-500">
            <FootprintsIcon className="size-4" />
            <span>Tầng 4 (Ngoài hệ thống): Runners & Greylands Outcasts</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Faith Connors & giới Runner — Tồn tại ở rìa thành phố, di chuyển trên tầng mái & từ chối bị kiểm soát
          </p>
        </div>
      </div>
    </div>
  );
}

/* Regime Comparison & Reality Split Cards */
function RegimeMetaphorVisualizer() {
  return (
    <div className="space-y-4">
      {/* OmniStat vs Conglomerate */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-red-500/20 text-red-500 font-bold text-xs">
              <ShieldIcon className="size-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-foreground">1. OmniStat Regime</h4>
              <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest">
                Toàn trị nhân danh bình đẳng
              </span>
            </div>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li className="flex gap-2">
              <span className="size-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
              <span>Nhà nước toàn trị cổ điển: xóa bỏ tư hữu, tập trung quyền lực tuyệt đối.</span>
            </li>
            <li className="flex gap-2">
              <span className="size-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
              <span>Kiểm soát bằng hệ tư tưởng & khẩu hiệu tuyên truyền bình đẳng xã hội.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold text-xs">
              <Building2Icon className="size-4" />
            </span>
            <div>
              <h4 className="text-sm font-bold text-foreground">2. Conglomerate Regime</h4>
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                Tư bản độc tài (Corporate Authoritarianism)
              </span>
            </div>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            <li className="flex gap-2">
              <span className="size-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
              <span>Tập đoàn thay thế nhà nước: kiểm soát qua nợ nần, tiêu dùng & tiện nghi.</span>
            </li>
            <li className="flex gap-2">
              <span className="size-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
              <span>Người dân biến thành "employs" (nhân sự), tự do bị thương mại hóa.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* Split Card for Game vs Reality */
function SplitCard({
  game,
  reality,
  gameLabel = "Trong game",
  realityLabel = "Thực tế",
}: {
  game: string;
  reality: string;
  gameLabel?: string;
  realityLabel?: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/40 bg-background/50 transition-all duration-300 hover:border-red-500/30 shadow-sm">
      <div className="grid sm:grid-cols-2">
        <div className="border-b border-border/30 p-3.5 sm:border-b-0 sm:border-r bg-red-500/[0.02]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/25 bg-red-500/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-500">
            <Gamepad2Icon className="size-3" /> {gameLabel}
          </span>
          <p className="mt-2.5 text-xs sm:text-[12.5px] leading-relaxed text-muted-foreground">{game}</p>
        </div>
        <div className="p-3.5 bg-emerald-500/[0.02]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <LandmarkIcon className="size-3" /> {realityLabel}
          </span>
          <p className="mt-2.5 text-xs sm:text-[12.5px] leading-relaxed text-muted-foreground">{reality}</p>
        </div>
      </div>
    </div>
  );
}

/* Interactive Character Roster Grid */
function CharacterVisualGrid() {
  const [filter, setFilter] = useState<"all" | "me1" | "catalyst">("all");
  const [activeCharName, setActiveCharName] = useState<string | null>(null);

  const filteredGroups = CHARACTER_GROUPS.filter(
    (g) => filter === "all" || g.key === filter
  );

  return (
    <div className="space-y-4">
      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-border/40 pb-3">
        <span className="text-xs font-bold text-muted-foreground mr-1 flex items-center gap-1">
          <FilterIcon className="size-3.5" /> Lọc nhân vật:
        </span>
        <Button
          variant={filter === "all" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("all")}
          className="h-7 text-xs rounded-xl"
        >
          Tất cả
        </Button>
        <Button
          variant={filter === "me1" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("me1")}
          className="h-7 text-xs rounded-xl"
        >
          Mirror's Edge (2008)
        </Button>
        <Button
          variant={filter === "catalyst" ? "default" : "outline"}
          size="sm"
          onClick={() => setFilter("catalyst")}
          className="h-7 text-xs rounded-xl"
        >
          Catalyst (2016)
        </Button>
      </div>

      {/* Roster Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {filteredGroups.map((group) => (
          <div key={group.key} className="rounded-2xl border border-border/50 bg-card/50 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border/30 pb-2">
              <h4 className="text-sm font-extrabold text-foreground">{group.title}</h4>
              <span className="text-[10px] text-muted-foreground font-mono">{group.subtitle}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                  Đồng minh
                </span>
                {group.allies.map((c) => (
                  <div
                    key={c.name}
                    onClick={() => setActiveCharName(c.name)}
                    className="p-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 hover:bg-emerald-500/15 cursor-pointer transition-colors"
                  >
                    <div className="text-xs font-bold text-foreground leading-tight">{c.name}</div>
                    <div className="text-[10px] text-muted-foreground">{c.role}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider block">
                  Phản bội / Đối lập
                </span>
                {group.betrayers.map((c) => (
                  <div
                    key={c.name}
                    onClick={() => setActiveCharName(c.name)}
                    className="p-2 rounded-xl border border-red-500/25 bg-red-500/5 hover:bg-red-500/15 cursor-pointer transition-colors"
                  >
                    <div className="text-xs font-bold text-foreground leading-tight">{c.name}</div>
                    <div className="text-[10px] text-muted-foreground">{c.role}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Hệ thống
                </span>
                {group.system.map((c) => (
                  <div
                    key={c.name}
                    className="p-2 rounded-xl border border-border/40 bg-background/40"
                  >
                    <div className="text-xs font-bold text-foreground leading-tight">{c.name}</div>
                    <div className="text-[10px] text-muted-foreground">{c.role}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Deep Dives Section */}
      <div className="mt-4 space-y-3">
        <h4 className="text-sm font-extrabold text-foreground flex items-center gap-1.5">
          <BookOpenIcon className="size-4 text-red-500" />
          Hồ sơ chi tiết các nhân vật chính
        </h4>
        <div className="grid gap-3 lg:grid-cols-2">
          {DEEP_DIVES.map((group) => (
            <div key={group.game} className="rounded-xl border border-border/40 bg-background/50 p-3.5 space-y-2">
              <span className="text-xs font-bold text-red-500 block">{group.game}</span>
              <div className="space-y-2">
                {group.characters.map((c) => (
                  <details
                    key={c.name}
                    open={activeCharName === c.name}
                    className="group rounded-xl border border-border/40 bg-background/70 p-2.5 transition-all open:border-red-500/30"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold text-foreground">
                      <span>
                        {c.name}{" "}
                        <span className="text-[11px] font-normal text-muted-foreground">· {c.role}</span>
                      </span>
                      <ChevronDownIcon className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border/30">
                      {c.body}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* Interactive Glossary Component */
function InteractiveGlossary() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const categories = ["All", "Roles", "Factions", "Projects", "Locations", "Tech", "Concepts"];

  const filtered = useMemo(() => {
    return GLOSSARY.filter((g) => {
      const matchesCat = category === "All" || g.cat === category;
      const matchesQuery =
        query === "" ||
        g.term.toLowerCase().includes(query.toLowerCase()) ||
        g.def.toLowerCase().includes(query.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [query, category]);

  return (
    <div className="rounded-2xl border border-border/50 bg-card/50 p-4 sm:p-6 backdrop-blur-md space-y-4">
      {/* Search & Category Filter Header */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between border-b border-border/30 pb-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm kiếm thuật ngữ (Runner, Glass, GridLink...)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-border/50 bg-background/80 focus:outline-none focus:border-red-500 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={cn(
                "px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all",
                category === cat
                  ? "bg-red-500 text-white shadow-sm"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Terms */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
            Không tìm thấy thuật ngữ phù hợp với từ khóa.
          </div>
        ) : (
          filtered.map((g) => (
            <div
              key={g.term}
              className="p-3 rounded-xl border border-border/40 bg-background/50 hover:border-red-500/30 transition-all space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-red-500">
                  {g.term}
                </span>
                <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-mono">
                  {g.cat}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{g.def}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Blog View Page Component                                       */
/* ------------------------------------------------------------------ */

export function MirrorsEdgePage() {
  const [activeSection, setActiveSection] = useState<string>(SECTIONS[0].id);
  const [searchFilter, setSearchFilter] = useState("");
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Scrollspy & Progress handler
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;

    let scroller: HTMLElement | null = el.parentElement;
    while (scroller && scroller !== document.body) {
      const st = getComputedStyle(scroller);
      if (
        /(auto|scroll)/.test(st.overflowY) &&
        scroller.scrollHeight > scroller.clientHeight + 50
      ) {
        break;
      }
      scroller = scroller.parentElement;
    }
    if (!scroller || scroller === document.body) {
      scroller = document.scrollingElement as HTMLElement;
    }

    // Cache scroller for smooth-scroll helpers
    scrollerRef.current = scroller;

    let raf = 0;
    const update = () => {
      raf = 0;

      // Back-to-top visibility
      setShowBackToTop(scroller.scrollTop > 200);

      const viewportMid =
        scroller.getBoundingClientRect().top + scroller.clientHeight * 0.3;
      let current: (typeof SECTIONS)[number]["id"] = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const node = document.getElementById(s.id);
        if (node && node.getBoundingClientRect().top <= viewportMid) {
          current = s.id;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Filter sections for TOC sidebar search
  const visibleSections = useMemo(() => {
    if (!searchFilter) return SECTIONS;
    return SECTIONS.filter((s) =>
      s.label.toLowerCase().includes(searchFilter.toLowerCase())
    );
  }, [searchFilter]);

  const currentSection = useMemo(() => {
    return SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0];
  }, [activeSection]);

  const currentSectionIndex = useMemo(() => {
    const idx = SECTIONS.findIndex((s) => s.id === activeSection);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeSection]);

  return (
    <div ref={pageRef} className="relative space-y-6 pb-4">
      {/* Main 2-Column Blog Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sticky Blog TOC Sidebar (Desktop) */}
        <aside className="hidden lg:block lg:col-span-2 sticky top-4 space-y-2.5">
          <div className="rounded-xl border border-border/50 bg-card/60 p-3 backdrop-blur-md space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-border/30 pb-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-500 flex items-center gap-1">
                <ListFilterIcon className="size-3" /> Mục lục
              </span>
              <Badge variant="outline" className="text-[9px] font-mono px-1 py-0">
                {SECTIONS.length}
              </Badge>
            </div>

            {/* Sidebar quick search */}
            <div className="relative">
              <SearchIcon className="absolute left-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
              <input
                type="text"
                placeholder="Lọc phần..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pl-6 pr-2 py-1 text-[11px] rounded-lg border border-border/50 bg-background/80 focus:outline-none focus:border-red-500 transition-colors"
              />
            </div>

            {/* Section Links */}
            <nav className="space-y-0.5 max-h-[55vh] overflow-y-auto pr-0.5">
              {visibleSections.map((s) => {
                const Icon = s.icon;
                const isActive = activeSection === s.id;
                return (
                  <a
                    key={s.id}
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(s.id)?.scrollIntoView({
                        behavior: reduce ? "auto" : "smooth",
                        block: "start",
                      });
                    }}
                    className={cn(
                      "flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium transition-all group cursor-pointer",
                      isActive
                        ? "bg-red-500/10 text-red-500 font-bold border border-red-500/25"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    <Icon className={cn("size-3 shrink-0", isActive ? "text-red-500" : "opacity-70 group-hover:opacity-100")} />
                    <span className="truncate">{s.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="pt-2 border-t border-border/30 text-[11px] text-muted-foreground space-y-1 font-mono">
              <div className="flex justify-between">
                <span>Ước tính đọc:</span>
                <span className="font-bold text-foreground">15 phút</span>
              </div>
              <div className="flex justify-between">
                <span>Chủ đề:</span>
                <span className="font-bold text-red-500">Dystopia & Parkour</span>
              </div>
            </div>
          </div>

          {/* Back to Top Button — animated, appears after scrolling 200px */}
          <AnimatePresence>
            {showBackToTop && (
              <motion.button
                key="back-to-top"
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                onClick={() =>
                  scrollerRef.current?.scrollTo({
                    top: 0,
                    behavior: reduce ? "auto" : "smooth",
                  })
                }
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/50 bg-card/60 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/70 hover:border-red-500/30 transition-colors shadow-sm backdrop-blur-md"
                aria-label="Trở về đầu trang"
              >
                <ArrowLeftIcon className="size-3 rotate-90" />
                <span>Đầu trang</span>
              </motion.button>
            )}
          </AnimatePresence>
        </aside>

        {/* Right Main Article Body Column */}
        <main className="lg:col-span-10 space-y-6 sm:space-y-8">
          {/* Section 1: Hero Banner & Intro Stats */}
          <section id="tong-quan" className="scroll-mt-24 space-y-4">
            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-red-500/25 bg-card/70 p-4 sm:p-6 backdrop-blur-xl shadow-sm space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="bg-red-500/10 text-red-500 border-red-500/20 font-bold">
                  ⚠️ Spoiler Full Story
                </Badge>
                {["2008–2016", "2 Tựa Game", "1 Thành Phố Glass", "0 Khẩu Súng"].map((t) => (
                  <Badge key={t} variant="outline" className="border-border/60 text-xs">
                    {t}
                  </Badge>
                ))}
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-foreground leading-none">
                  MIRROR'S EDGE
                </h1>
                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
                  Hai trò chơi, một câu hỏi central:{" "}
                  <span className="font-bold text-foreground">
                    Bạn sẵn sàng trả bao nhiêu tự do để đổi lấy một cuộc sống an toàn?
                  </span>{" "}
                  Bề ngoài là game chạy nhảy parkour, bên trong là bức tranh biếm họa về giám sát,
                  tập đoàn và một thành phố bán tự do lấy tiện nghi.
                </p>
              </div>

              <blockquote className="border-l-4 border-red-500 pl-4 py-1 italic text-sm text-foreground/90 bg-red-500/5 rounded-r-xl">
                &ldquo;You live in a beautiful world. Not because you have to — but because you choose to.&rdquo;
                <footer className="mt-1 text-xs not-italic text-muted-foreground font-mono">
                  — Faith Connors (Trailer 2007)
                </footer>
              </blockquote>

              <div className="flex items-center gap-3 pt-2">
                <svg viewBox="0 0 220 24" className="h-6 w-full max-w-[200px]" aria-hidden>
                  <polyline
                    points="2,18 40,6 70,16 105,4 140,14 175,6 218,16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                    className="text-red-500"
                  />
                </svg>
                <span className="text-xs font-bold text-red-500 uppercase tracking-wider">
                  Runner vision — Con đường đỏ luôn ở đó
                </span>
              </div>
            </div>

            {/* Intro Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {INTRO_STATS.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-border/40 bg-card/40 p-3 text-center space-y-1 hover:border-red-500/30 transition-colors"
                >
                  <div className="text-lg font-black text-red-500 tracking-tight">{s.value}</div>
                  <div className="text-xs font-bold text-foreground leading-tight">{s.label}</div>
                  <div className="text-[10px] text-muted-foreground">{s.sub}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: Interactive Timeline */}
          <section id="timeline" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="timeline-header"
              icon={ClockIcon}
              kicker="Cột mốc lịch sử"
              title="Dòng thời gian phát triển của Series"
              lead="Từ đoạn trailer E3 2007 gây chấn động đến bản reboot thế giới mở Catalyst 2016 — và một di sản vẫn đang được chạy tiếp sau 20 năm."
            />
            <TimelineVisualizer />
          </section>

          {/* Section 3: Story ME1 */}
          <section id="cot-truyen-me1" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="me1-header"
              icon={ScrollTextIcon}
              kicker="Phần 1 · 2008"
              title="Mirror's Edge (2008) — Cốt truyện & Nút thắt"
              lead="Một câu chuyện noir điều tra trên tầng mái: Chị gái bị gài tội ám sát thị trưởng, người thầy bị phản bội, và dự án Icarus săn lùng các Runner."
            />
            <StoryFlowchart
              title="Cốt truyện Mirror's Edge (2008)"
              subtitle="Hành trình minh oan cho chị gái Kate Connors"
              steps={STORY_ME1}
              badgeText="ME1 Narrative Steps"
            />
          </section>

          {/* Section 4: Story Catalyst */}
          <section id="cot-truyen-catalyst" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="catalyst-header"
              icon={ScrollTextIcon}
              kicker="Phần 2 · 2016"
              title="Mirror's Edge: Catalyst — Cốt truyện & Reflection"
              lead="Thành phố Glass dưới sự cai trị của KrugerSec: Dự án nanite Reflection tiêm vào cư dân để điều chỉnh cảm xúc và triệt tiêu mầm mống phản kháng."
            />
            <StoryFlowchart
              title="Cốt truyện Catalyst (2016)"
              subtitle="Chống lại dự án nanite Reflection của KrugerSec"
              steps={STORY_CATALYST}
              badgeText="Catalyst Narrative Steps"
            />
          </section>

          {/* Section 5: Movement as Narrative */}
          <section id="chuyen-dong" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="chuyen-dong-header"
              icon={FootprintsIcon}
              kicker="Game Design Philosophy"
              title="Kể chuyện bằng chuyển động (Movement as Narrative)"
              lead="Mirror's Edge không kể về tự do — nó khiến người chơi cảm nhận tự do bằng chính cơ thể thông qua vật lý góc nhìn thứ nhất."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {MOVEMENT_POINTS.map((p) => {
                const Icon = p.icon;
                return (
                  <div
                    key={p.title}
                    className="rounded-2xl border border-border/60 bg-card/60 p-4.5 hover:border-red-500/40 hover:shadow-md transition-all space-y-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-xl bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
                        <Icon className="size-4" />
                      </span>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{p.title}</h4>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">{p.body}</p>
                    <Badge variant="outline" className="text-[10px] font-mono border-red-500/30 text-red-600 dark:text-red-400 bg-red-500/5">
                      {p.badge}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 6: Visual Metaphors & Color Strip */}
          <section id="an-du-thi-giac" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="an-du-header"
              icon={EyeIcon}
              kicker="Visual Language"
              title="Ẩn dụ thị giác: Trắng, Đỏ & Tấm gương"
              lead="Ngôn ngữ thiết kế màu sắc của Mirror's Edge: Thành phố trắng tinh tượng trưng cho sự vô cảm toàn trị, màu đỏ tượng trưng cho sự sống & con đường tự do."
            />
            {/* Color Strip Banner */}
            <div className="rounded-2xl border border-border/60 bg-card/70 p-4.5 space-y-3 shadow-sm">
              <div className="flex justify-between text-xs font-extrabold uppercase tracking-wider">
                <span className="text-slate-600 dark:text-slate-400">Trắng — Trật tự, Giám sát, Vô cảm</span>
                <span className="text-red-600 dark:text-red-400">Đỏ — Con đường, Tự do, Phản kháng</span>
              </div>
              <div className="h-3.5 rounded-full bg-gradient-to-r from-slate-100 via-slate-300 to-red-500 shadow-inner" />
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
                Runner Vision tô đỏ những vật thể có thể tương tác (ống dẫn, mái nhà, gờ tường). Ẩn dụ trung tâm:{" "}
                <span className="font-extrabold text-slate-900 dark:text-slate-100">
                  Con đường thoát khỏi hệ thống luôn hiện hữu, chỉ cần bạn học cách nhìn thấy nó.
                </span>
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {METAPHORS.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.title}
                    className="rounded-2xl border border-border/60 bg-card/60 p-4.5 space-y-2.5 hover:border-red-500/40 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-xl bg-red-500/15 text-red-500">
                        <Icon className="size-4" />
                      </span>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{m.title}</h4>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">{m.body}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 7: Themes */}
          <section id="chu-de-lon" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="chu-de-header"
              icon={CompassIcon}
              kicker="Deep Analysis"
              title="Sáu chủ đề lớn xuyên suốt Series"
              lead="Tự do vs. An toàn, Giám sát & Algorithmic Control, Niềm tin & Phản bội, Chuyển động là Tự do, Gia đình và Chủ nghĩa tiêu dùng."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {THEMES.map((t) => {
                const Icon = t.icon;
                return (
                  <div
                    key={t.title}
                    className="rounded-2xl border border-border/60 bg-card/60 p-4.5 space-y-2.5 hover:border-red-500/40 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-7 items-center justify-center rounded-xl bg-red-500/15 text-red-500">
                        <Icon className="size-4" />
                      </span>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">{t.title}</h4>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">{t.body}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 8: Political & Social Essays */}
          <section id="chinh-tri-xa-hoi" className="scroll-mt-24 space-y-6">
            <SectionHeader
              id="chinh-tri-header"
              icon={LandmarkIcon}
              kicker="Politico-Fictional Essay"
              title="Ẩn dụ chính trị - xã hội & Đối chiếu thực tế"
              lead="Hai bài luận chuyên sâu đọc Mirror's Edge như tác phẩm dự báo xã hội: Chiếc lồng kính dát vàng, Omnistat vs Conglomerate, và Performance Legitimacy."
            />

            {/* Social Hierarchy Diagram Visualizer */}
            <CityHierarchyDiagram />

            {/* Regime Metaphors */}
            <RegimeMetaphorVisualizer />

            {/* Real World Comparisons */}
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-foreground flex items-center gap-2">
                <LandmarkIcon className="size-4 text-red-500" />
                Đối chiếu 4 điểm tương đồng thực tế
              </h3>

              <div className="space-y-3">
                <SplitCard
                  game="Cả hai thành phố vận hành theo cùng một giao dịch ngầm: chính quyền cam kết an toàn, trật tự và phồn vinh — đổi lại người dân giao nộp quyền riêng tư & không can thiệp chính trị."
                  reality="Các thể chế bán toàn trị xây dựng tính hợp pháp dựa trên Performance Legitimacy: duy trì ổn định chính trị bằng lời hứa tăng trưởng kinh tế & đời sống vật chất."
                  gameLabel="Trong Game (ME1 & Glass)"
                  realityLabel="Mô hình Performance Legitimacy"
                />

                <SplitCard
                  game="The Grid (Catalyst) ghi nhận mọi dữ liệu; Project Icarus (ME1) triệt hạ kênh thông tin độc lập. Runner bị gán nhãn tội phạm chỉ vì từ chối kết nối."
                  reality="Trung Quốc với Great Firewall, Social Credit system & camera AI. Luật An ninh mạng & quy định lưu trữ dữ liệu tại nhiều quốc gia."
                  gameLabel="Hệ thống Grid & Icarus"
                  realityLabel="Giám sát số & Luật An ninh mạng"
                />

                <SplitCard
                  game="Vẻ đẹp trắng tinh, kính tráng lệ là công cụ tuyên truyền cho sự thành công của chế độ — trong khi mảng tối lao động bị giấu bên dưới."
                  reality="Các dự án đô thị đắt đỏ, tòa nhà chọc trời được dùng làm minh chứng cho sự quang vinh, trong khi khoảng cách giàu nghèo & đất đai bị lãng quên."
                  gameLabel="Vẻ đẹp kính tráng lệ"
                  realityLabel="Biểu tượng đô thị phô trương"
                />

                <SplitCard
                  game="Runner không phải kẻ khủng bố — họ chỉ muốn duy trì sự trung lập & tự do thông tin, nhưng vẫn bị gán nhãn mối đe dọa an ninh."
                  reality="Nhà báo độc lập, cá nhân phản biện & tổ chức dân sự cố gắng cung cấp góc nhìn khách quan — những Runner thực thụ trong xã hội."
                  gameLabel="Giới Runner độc lập"
                  realityLabel="Người tìm kiếm sự thật"
                />
              </div>
            </div>
          </section>

          {/* Section 9: Life Lessons */}
          <section id="bai-hoc-cuoc-song" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="bai-hoc-header"
              icon={LightbulbIcon}
              kicker="Practical Takeaways"
              title="10 Bài học cuộc sống từ hành trình của Faith"
              lead="Một cuốn sách self-help viết bằng ngôn ngữ của cơ thể: Giữ đà, đọc không gian, đứng dậy sau cú ngã & không để hệ thống định nghĩa bạn."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {LESSONS.map((l, i) => {
                const Icon = l.icon;
                return (
                  <div
                    key={l.title}
                    className="rounded-2xl border border-border/40 bg-card/40 p-4 space-y-2 hover:border-red-500/30 transition-all"
                  >
                    <div className="flex items-center gap-2">
                      <span className="size-6 rounded-full bg-red-500 text-white flex items-center justify-center text-xs font-bold">
                        {i + 1}
                      </span>
                      <h4 className="text-sm font-bold text-foreground">{l.title}</h4>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{l.body}</p>
                    {l.quote && (
                      <blockquote className="border-l-2 border-red-500/50 pl-2 text-[11px] italic text-foreground/80 pt-1">
                        "{l.quote}"
                      </blockquote>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 10: Character Roster */}
          <section id="ban-do-nhan-vat" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="nhan-vat-header"
              icon={UsersIcon}
              kicker="Character Network"
              title="Bản đồ nhân vật & Các phe đối lập"
              lead="Đồng minh (Emerald), Phản bội (Red), và Hệ thống kiểm soát (Slate) ở cả hai phần game."
            />
            <CharacterVisualGrid />
          </section>

          {/* Section 11: Comparison Matrix */}
          <section id="so-sanh-2-phan" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="so-sanh-header"
              icon={SwordsIcon}
              kicker="Side-by-Side Matrix"
              title="So sánh Mirror's Edge (2008) vs Catalyst (2016)"
              lead="Đặt hai tựa game cạnh nhau trên các khía cạnh: Thiết kế thế giới, tông giọng, chiến đấu & di sản."
            />
            <div className="overflow-x-auto rounded-2xl border border-border/50 bg-card/50 p-1">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/40 bg-muted/40">
                    <th className="p-3 font-bold text-foreground">Khía cạnh</th>
                    <th className="p-3 font-bold text-red-500">Mirror's Edge (2008)</th>
                    <th className="p-3 font-bold text-emerald-600 dark:text-emerald-400">Catalyst (2016)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {COMPARISON.map((row) => (
                    <tr key={row.aspect} className="hover:bg-background/40 transition-colors">
                      <td className="p-3 font-bold text-foreground">{row.aspect}</td>
                      <td className="p-3 text-muted-foreground leading-relaxed">{row.me1}</td>
                      <td className="p-3 text-muted-foreground leading-relaxed">{row.catalyst}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 12: Legacy */}
          <section id="di-san" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="di-san-header"
              icon={LandmarkIcon}
              kicker="Industry Impact"
              title="Di sản của Series trong ngành Game"
              lead="Tiên phong cho genre FPS Parkour, âm nhạc bất hủ của Solar Fields, và case-study giáo khoa về UI/HUD."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {LEGACY.map((l) => {
                const Icon = l.icon;
                return (
                  <div key={l.title} className="rounded-2xl border border-border/40 bg-card/40 p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
                        <Icon className="size-4" />
                      </span>
                      <h4 className="text-sm font-bold text-foreground">{l.title}</h4>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{l.body}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 13: Interactive Glossary */}
          <section id="thuat-ngu" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="thuat-ngu-header"
              icon={BookIcon}
              kicker="Searchable Lore Glossary"
              title="Từ điển thuật ngữ hai thành phố"
              lead="18 thuật ngữ cốt lõi từ thế giới Mirror's Edge & Catalyst với bộ lọc thông minh."
            />
            <InteractiveGlossary />
          </section>

          {/* Section 14: Quotes */}
          <section id="trich-dan" className="scroll-mt-24 space-y-4">
            <SectionHeader
              id="trich-dan-header"
              icon={QuoteIcon}
              kicker="Memorable Quotes"
              title="Trích dẫn đáng nhớ"
              lead="Những câu nói biểu tượng từ trailer, bài phê bình & nhạc sĩ series."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {QUOTES.map((q) => (
                <div
                  key={q.text}
                  className="rounded-2xl border border-border/40 bg-card/40 p-4 flex flex-col justify-between space-y-3"
                >
                  <p className="text-xs sm:text-sm font-medium italic text-foreground leading-relaxed">
                    &ldquo;{q.text}&rdquo;
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-border/30 text-[11px] text-muted-foreground">
                    <span>{q.source}</span>
                    <Badge variant="outline" className="text-[9px] font-mono border-red-500/30 text-red-500">
                      {q.game}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Footer CTA */}
          <div className="rounded-3xl border border-red-500/30 bg-card/70 p-6 sm:p-8 text-center space-y-4 shadow-md">
            <motion.div
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              className="size-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mx-auto ring-1 ring-red-500/30"
            >
              <FootprintsIcon className="size-6" />
            </motion.div>
            <h3 className="text-xl font-black text-foreground">Đừng bao giờ dừng lại</h3>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Tự do không phải đích đến — nó là cách bạn di chuyển giữa những mái nhà của cuộc đời mình.
              Giữ đà. Đọc không gian. Và luôn nhìn thấy con đường đỏ.
            </p>

            {/* Animated back-to-top CTA button */}
            <motion.button
              onClick={() =>
                scrollerRef.current?.scrollTo({
                  top: 0,
                  behavior: reduce ? "auto" : "smooth",
                })
              }
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className="relative inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-red-500 text-white font-bold text-xs shadow-lg shadow-red-500/30 overflow-hidden group"
            >
              {/* Shimmer sweep on hover */}
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-12 pointer-events-none" />

              {/* Pulsing glow ring */}
              <motion.span
                animate={{ opacity: [0.4, 0.9, 0.4], scale: [1, 1.4, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 rounded-xl bg-red-400/20 pointer-events-none"
              />

              <span className="relative z-10">Trở về đầu trang</span>

              {/* Arrow that bounces up on hover */}
              <motion.span
                className="relative z-10 text-base leading-none"
                animate={{ y: [0, -2, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              >
                ↑
              </motion.span>
            </motion.button>
          </div>

        </main>
      </div>

      {/* Floating Companion TOC Pill & Sheet via React Portal directly to document.body — guarantees viewport-fixed positioning */}
      {mounted &&
        createPortal(
          <>
            <div className="lg:hidden fixed bottom-5 right-3 sm:right-6 z-50 flex items-center gap-2 max-w-[calc(100vw-1.5rem)] pointer-events-auto">
              {/* Back to Top button when scrolled */}
              <AnimatePresence>
                {showBackToTop && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.8, y: 10 }}
                    transition={{ duration: 0.2 }}
                    onClick={() =>
                      scrollerRef.current?.scrollTo({
                        top: 0,
                        behavior: reduce ? "auto" : "smooth",
                      })
                    }
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/50 bg-card/90 text-muted-foreground hover:text-foreground hover:bg-muted shadow-2xl backdrop-blur-xl transition-all active:scale-95 cursor-pointer"
                    title="Trở về đầu trang"
                    aria-label="Trở về đầu trang"
                  >
                    <ArrowLeftIcon className="size-4 rotate-90" />
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Dynamic Section Tracking Pill with anchored compact Popover */}
              <Popover open={mobileTocOpen} onOpenChange={setMobileTocOpen}>
                <PopoverTrigger asChild>
                  <motion.button
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="group relative flex items-center gap-2 rounded-full border border-red-500/40 bg-card/95 dark:bg-card/90 p-1.5 pr-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.5),0_0_1px_1px_rgba(239,68,68,0.25)] backdrop-blur-2xl transition-all overflow-hidden cursor-pointer"
                  >
                    {/* Subtle specular gloss reflection line */}
                    <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-red-400/30 to-transparent pointer-events-none" />

                    {/* Active section icon */}
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
                      {(() => {
                        const ActiveIcon = currentSection.icon;
                        return <ActiveIcon className="size-3.5" />;
                      })()}
                    </span>

                    {/* Active section info */}
                    <div className="flex flex-col text-left min-w-0 max-w-[130px] sm:max-w-[190px]">
                      <span className="text-[9px] font-mono font-bold text-red-500 uppercase tracking-wider leading-tight truncate">
                        Phần {currentSectionIndex}/{SECTIONS.length}
                      </span>
                      <span className="text-xs font-bold text-foreground truncate group-hover:text-red-500 transition-colors leading-tight">
                        {currentSection.label}
                      </span>
                    </div>

                    <div className="h-3.5 w-px bg-border/50 shrink-0" />

                    {/* TOC action label */}
                    <div className="flex items-center gap-1 text-[11px] font-bold text-red-500 shrink-0">
                      <ListFilterIcon className="size-3.5" />
                      <span>Mục lục</span>
                    </div>
                  </motion.button>
                </PopoverTrigger>

                <PopoverContent
                  side="top"
                  align="end"
                  sideOffset={10}
                  className="w-[280px] sm:w-[320px] max-h-[380px] rounded-3xl border border-border/50 bg-card/95 dark:bg-card/95 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-2xl flex flex-col gap-2.5 z-50 overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-border/30 pb-2 px-1">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 items-center justify-center rounded-full bg-red-500/15 text-red-500">
                        <ListFilterIcon className="size-3.5" />
                      </span>
                      <span className="text-xs font-extrabold text-foreground">
                        Mục lục bài viết
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[9px] font-mono rounded-full px-2 py-0 border-border/40">
                      {SECTIONS.length} phần
                    </Badge>
                  </div>

                  {/* Compact Quick Search */}
                  <div className="relative">
                    <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Lọc phần..."
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      className="w-full pl-7 pr-3 py-1 text-[11px] rounded-full border border-border/50 bg-background/80 focus:outline-none focus:border-red-500 transition-colors placeholder:text-muted-foreground"
                    />
                  </div>

                  {/* Compact Sections List */}
                  <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 scrollbar-thin max-h-[220px]">
                    {visibleSections.map((s) => {
                      const Icon = s.icon;
                      const isActive = activeSection === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => {
                            setMobileTocOpen(false);
                            setTimeout(() => {
                              document.getElementById(s.id)?.scrollIntoView({
                                behavior: reduce ? "auto" : "smooth",
                                block: "start",
                              });
                            }, 100);
                          }}
                          className={cn(
                            "w-full flex items-center justify-between p-2 rounded-xl text-[11px] font-medium transition-all text-left cursor-pointer",
                            isActive
                              ? "bg-red-500/15 text-red-500 border border-red-500/30 shadow-xs font-bold"
                              : "bg-muted/30 text-foreground/80 hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Icon className={cn("size-3.5 shrink-0", isActive ? "text-red-500" : "text-muted-foreground")} />
                            <span className="truncate">{s.label}</span>
                          </div>
                          <span className="text-[9px] font-mono text-muted-foreground shrink-0 ml-1">
                            {s.cat}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
