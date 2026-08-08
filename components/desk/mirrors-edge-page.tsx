"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioLinesIcon,
  BookIcon,
  BrainIcon,
  Building2Icon,
  CameraIcon,
  CompassIcon,
  CpuIcon,
  EyeIcon,
  FingerprintIcon,
  FlagIcon,
  FootprintsIcon,
  Gamepad2Icon,
  HandshakeIcon,
  HeartHandshakeIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LightbulbIcon,
  MessageSquareIcon,
  QuoteIcon,
  RadarIcon,
  ScaleIcon,
  ScrollTextIcon,
  ShieldIcon,
  SkullIcon,
  SparklesIcon,
  SwordsIcon,
  UsersIcon,
  WindIcon,
  ZapIcon,
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";

import { cn } from "@/lib/utils";

import { PageHeader } from "./page-header";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const SECTIONS = [
  { id: "timeline", label: "Dòng thời gian", icon: FlagIcon },
  { id: "me1", label: "ME (2008)", icon: ScrollTextIcon },
  { id: "catalyst", label: "Catalyst (2016)", icon: ScrollTextIcon },
  { id: "chuyen-dong", label: "Kể chuyện bằng chuyển động", icon: FootprintsIcon },
  { id: "an-du", label: "Ẩn dụ thị giác", icon: EyeIcon },
  { id: "chu-de", label: "Chủ đề lớn", icon: CompassIcon },
  { id: "chinh-tri", label: "Ẩn dụ chính trị", icon: LandmarkIcon },
  { id: "bai-hoc", label: "Bài học", icon: LightbulbIcon },
  { id: "nhan-vat", label: "Nhân vật", icon: UsersIcon },
  { id: "so-sanh", label: "So sánh 2 phần", icon: SwordsIcon },
  { id: "di-san", label: "Di sản", icon: LandmarkIcon },
  { id: "thuat-ngu", label: "Thuật ngữ", icon: BookIcon },
  { id: "trich-dan", label: "Trích dẫn", icon: QuoteIcon },
] as const;

const INTRO_STATS = [
  { value: "2008", label: "Mirror's Edge ra mắt" },
  { value: "2016", label: "Catalyst — reboot" },
  { value: "2", label: "thành phố dystopia" },
  { value: "DICE", label: "studio phát triển (EA)" },
  { value: "Solar Fields", label: "âm nhạc của series" },
];

const TIMELINE = [
  {
    year: "2007",
    title: "Trailer đầu tiên gây sốc",
    body: "Đoạn trailer E3 giới thiệu một FPS không bắn súng — chỉ chạy. Câu thoại 'You live in a beautiful world' trở thành tuyên ngôn của series ngay từ trước khi game ra mắt.",
    tag: "Khởi đầu",
  },
  {
    year: "2008",
    title: "Mirror's Edge",
    body: "Game gốc ra mắt trên PS3, Xbox 360 (11/2008) và PC (1/2009). Một thí nghiệm táo bạo: kể chuyện kháng chiến bằng parkour góc nhìn thứ nhất, giữa thành phố trắng toát với những vệt đỏ dẫn đường.",
    tag: "Gốc",
  },
  {
    year: "2013",
    title: "Catalyst được hé lộ",
    body: "Tại E3 2013, EA trình diễn công nghệ mới với hình ảnh Faith thế hệ mới — mở đường cho một bản reboot toàn phần, chuyển từ tuyến tính sang thế giới mở.",
    tag: "Tái sinh",
  },
  {
    year: "2016",
    title: "Mirror's Edge: Catalyst",
    body: "Reboot ra mắt 6/2016: Faith trẻ tuổi, thành phố Glass rộng mở, hệ thống chiến đấu cận chiến, và câu chuyện về Reflection — nanite kiểm soát tâm trí. Đồ họa đẹp, nhưng kịch bản bị chê hời hợt.",
    tag: "Reboot",
  },
  {
    year: "Nay",
    title: "Câu chuyện bỏ ngỏ",
    body: "EA chưa công bố phần ba. Series vẫn được nhớ như một trong những thí nghiệm táo bạo nhất về 'kể chuyện bằng chuyển động' — nơi tự do được cảm nhận bằng chính đôi chân, và cộng đồng vẫn chạy time trial sau gần 20 năm.",
    tag: "Di sản",
  },
];

const STORY_ME1 = [
  {
    step: "1",
    title: "Chị gái bị gài tội",
    body: "Faith giao một kiện hàng cho Celeste, runner đồng nghiệp. Cùng đêm đó, ứng viên thị trưởng Robert Pope bị ám sát — và Kate, chị gái Faith đang làm cảnh sát (CPF), bị dàn dựng thành thủ phạm. Kate từ chối bỏ trốn: trốn chạy chỉ làm cô trông có tội hơn. Faith bắt đầu tự điều tra — trái với lời khuyên của Mercury, người thầy muốn cô tránh xa rắc rối.",
  },
  {
    step: "2",
    title: "Nút thắt đầu tiên: Ropeburn",
    body: "Từ manh mối của Jacknife — một runner kỳ cựu đã 'đầu quân' cho giới thượng lưu — Faith lần ra Travis 'Ropeburn' Burfield, trưởng an ninh của Pope. Hắn thừa nhận đã gài tội Kate và thuê sát thủ, rồi bị một tay bắn tỉa hạ gục ngay trước mặt Faith. Đầu mối dẫn tới một công ty an ninh tư nhân: Pirandello Kruger.",
  },
  {
    step: "3",
    title: "Sự thật: dự án Icarus & sát thủ Celeste",
    body: "Pirandello Kruger đang điều hành Project Icarus — chương trình đào tạo lực lượng đặc biệt để săn lùng runner và nắm quyền kiểm soát thành phố. Kẻ ám sát Pope hóa ra chính là Celeste: cô đã bán mình cho chương trình để đổi lấy một cuộc sống tốt hơn. Faith đối mặt Celeste và hiểu rằng hệ thống không chỉ dùng vũ lực — nó còn mua được người bằng sự an toàn.",
  },
  {
    step: "4",
    title: "Cao trào ở Shard: mất người thầy",
    body: "Faith leo lên tòa tháp Shard, nơi chính quyền ấp ủ kế hoạch 'Sabotage' — chiếm toàn quyền kiểm soát thành phố. Tại đây Jacknife, kẻ đã phản bội, giết Mercury — người thầy đã dạy Faith mọi thứ về nghề runner. Faith hạ Jacknife, phá hủy kế hoạch và phơi bày âm mưu trước thành phố.",
  },
  {
    step: "5",
    title: "Kết: tiếp tục chạy",
    body: "Kate được minh oan, sự thật lộ ra, nhưng không có 'hạnh phúc mãi mãi'. Cảnh cuối: Faith chạy qua những mái nhà lúc bình minh — một mình, tự do. Thành phố vẫn còn đó với bộ máy của nó. Nhưng cô vẫn chạy, vì chạy là cách sống của kẻ không chịu khuất phục.",
  },
];

const STORY_CATALYST = [
  {
    step: "1",
    title: "Ra tù, trở lại đường chạy",
    body: "Faith — mồ côi từ nhỏ vì cha mẹ bị KrugerSec giết — bị bắt sau một vụ làm ăn thất bại, mang nợ trùm tội phạm Dogen. Hai năm sau cô ra tù, được Noah, người đã nuôi nấng cô, nhận lại vào băng runner. Cô chưa muốn dính vào chính trị — chỉ muốn trả nợ.",
  },
  {
    step: "2",
    title: "Vụ trộm dẫn tới Reflection",
    body: "Trong một vụ đánh cắp dữ liệu, Faith tự ý lấy thêm một ổ cứng chứa bản thiết kế tuyệt mật của dự án 'Reflection' — và bị chính Gabriel Kruger, CEO của KrugerSec, nhìn thấy. Từ đây, toàn bộ runner ở Glass bị săn đuổi. Ổ cứng hé lộ: Reflection là nanite tiêm vào dân chúng, điều khiển từ xa để 'điều chỉnh' cảm xúc và suy nghĩ.",
  },
  {
    step: "3",
    title: "Cái giá của những lựa chọn",
    body: "Noah bị KrugerSec bắt, bị thí nghiệm bằng nanite nguyên mẫu và chết ngay trước mặt Faith — cú sốc đẩy cô vào khủng hoảng niềm tin. Trong khi đó, tổ chức kháng chiến bạo lực Black November bị phục kích; Icarus và các runner khác bị tiêm nanite. Faith nhận ra cô không thể đứng ngoài: hệ thống sẽ không tha cho bất kỳ ai chọn tự do.",
  },
  {
    step: "4",
    title: "Sự thật về gia đình",
    body: "Isabel Kruger — con gái Gabriel — hóa ra chính là Caitlyn, em gái thất lạc của Faith, bị tách ra trong vụ bạo loạn năm xưa và được Kruger nhận nuôi. Hai chị em đứng hai phía chiến tuyến: một người chạy, một người kế nghiệp đế chế. Kruger tiết lộ Reflection thực chất là 'phương thuốc' chữa bệnh phổi mãn tính cho Isabel — lý do hắn tự biện minh cho việc kiểm soát cả thành phố.",
  },
  {
    step: "5",
    title: "Đỉnh Shard và kết thúc mở",
    body: "Plastic và nhà khoa học Aline Maera chế ra virus vô hiệu hóa Reflection. Faith leo lên đỉnh Shard, kích hoạt virus, chứng kiến tòa tháp nổ tung và Gabriel tử nạn. Isabel lên thay, tiếp tục điều hành KrugerSec. Không có cuộc cách mạng nào trọn vẹn — nhưng ở phần cuối, Faith trở thành biểu tượng: hình xăm runner của cô được cả một thế hệ trẻ Glass sao chép.",
  },
];

const MOVEMENT_POINTS = [
  {
    icon: Gamepad2Icon,
    title: "Bạn không điều khiển Faith — bạn là Faith",
    body: "Góc nhìn thứ nhất không có cảnh quay 'nhìn từ xa'. Khi Faith lao xuống vực, bạn cảm nhận cú rơi. Khi cô trượt chân, chính tay bạn giữ phím. Game không kể cho bạn nghe về sự nguy hiểm của tự do — nó bắt bạn tự chịu nó.",
  },
  {
    icon: ZapIcon,
    title: "Momentum là ngôn ngữ chính",
    body: "Trong Mirror's Edge, đứng im là thua. Mỗi màn chơi là một chuỗi động tác liền mạch: chạy đà, nhảy, bám, lăn tiếp đất — vỡ nhịp là rơi. Game dùng chính cảm giác vật lý để dạy triết lý: tự do không phải trạng thái, mà là dòng chảy không được phép ngừng.",
  },
  {
    icon: EyeIcon,
    title: "Runner vision: dạy bạn nhìn",
    body: "Ban đầu bạn chạy theo vệt đỏ. Càng chơi, bạn càng nhận ra mình đã học cách tự đọc không gian — vệt đỏ chỉ còn là gợi ý. Đó là vòng lặp hoàn hảo của việc học: hệ thống dạy bạn quy tắc, rồi bạn vượt qua quy tắc.",
  },
  {
    icon: FootprintsIcon,
    title: "Chết = ngã, không phải thất bại",
    body: "Không có màn hình 'Game Over' trừu tượng — Faith chỉ rơi. Cú ngã không phải hình phạt mà là dữ liệu: sai ở đâu, sửa ở đó, chạy lại. Cách game xử lý thất bại cũng là một bài học: người chạy giỏi không phải người không ngã.",
  },
  {
    icon: FlagIcon,
    title: "Time trial: tự do có thước đo",
    body: "Các màn chạy tính giờ biến sự tự do thành kỹ năng đo đếm được: cùng một mái nhà, bạn có thể chạy nhanh hơn chính mình. Thông điệp ngầm: tự do không phải sự buông thả — nó là trình độ, là sự tinh tế, là việc bạn hiểu không gian đến mức nào.",
  },
  {
    icon: MessageSquareIcon,
    title: "Chạy là lời nói",
    body: "Runner chuyển thư vì hệ thống kiểm soát mọi kênh liên lạc. Trong thế giới đó, việc di chuyển qua nóc nhà là một hành động chính trị — và là cách duy nhất để một lời nói thật đến được tay người cần nghe. Tự do ngôn luận, khi bị bịt kín, sẽ tìm đường qua đôi chân.",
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
    body: "Thành phố trong Mirror's Edge sạch đẹp, không tội phạm — nhưng đổi lại mọi thông tin liên lạc bị giám sát, truyền thông bị kiểm soát, dân chủ chỉ là hình thức. Câu hỏi trung tâm của cả series: bạn sẵn sàng từ bỏ bao nhiêu tự do để có một cuộc sống thoải mái? Mỗi nhân vật phản diện đều là một câu trả lời khác nhau cho câu hỏi này — và Faith là câu trả lời duy nhất nói 'không'.'",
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
    title: "Thắng không phải là hạ gục hệ thống",
    body: "Cả hai game đều kết thúc mà không có 'chiến thắng vĩ đại': ME1 vạch trần âm mưu nhưng thành phố vẫn vậy; Catalyst phá Reflection nhưng Isabel kế nghiệp, trật tự quay lại. Cái Faith thực sự giành được là bản thân cô và những người cô cứu. Bài học: không phải cuộc chiến nào cũng có ngày toàn thắng — nhưng mỗi trận thắng nhỏ đều khiến hệ thống khó chịu hơn một chút, và đó đã là một cuộc sống đáng sống.",
  },
];

const CHARACTER_GROUPS = [
  {
    key: "me1",
    title: "Mirror's Edge (2008)",
    subtitle: "Thành phố vô danh · một cuộc chạy để minh oan",
    allies: [
      { name: "Faith Connors", role: "Runner — nhân vật chính" },
      { name: "Kate Connors", role: "Cảnh sát, chị gái bị gài tội" },
      { name: "Mercury", role: "Người thầy của Faith" },
      { name: "Trung úy Miller", role: "Cảnh sát ngả về phía sự thật" },
    ],
    betrayers: [
      { name: "Jacknife", role: "Runner phản bội, giết Mercury" },
      { name: "Celeste", role: "Sát thủ — bán mình để đổi đời" },
    ],
    system: [
      { name: "Pirandello Kruger", role: "Tập đoàn an ninh tư nhân" },
      { name: "Ropeburn", role: "Trưởng an ninh — chủ mưu gài tội" },
      { name: "Dự án Icarus", role: "Lực lượng săn runner" },
    ],
  },
  {
    key: "catalyst",
    title: "Mirror's Edge: Catalyst (2016)",
    subtitle: "Thành phố Glass · chống lại tập đoàn toàn trị",
    allies: [
      { name: "Faith Connors", role: "Runner — trở lại sau 2 năm tù" },
      { name: "Noah", role: "Người nuôi nấng Faith, lãnh đạo băng runner" },
      { name: "Icarus", role: "Runner đồng đội" },
      { name: "Plastic", role: "Hacker — đồng minh quan trọng" },
      { name: "Aline Maera", role: "Nhà khoa học phản bội KrugerSec" },
    ],
    betrayers: [
      { name: "Dogen", role: "Trùm tội phạm giữ nợ của Faith" },
      { name: "Black November", role: "Kháng chiến bạo lực — phương pháp cực đoan" },
    ],
    system: [
      { name: "Gabriel Kruger", role: "CEO KrugerSec — chủ mưu Reflection" },
      { name: "Isabel / Caitlyn", role: "Em gái thất lạc, kế nghiệp Kruger" },
      { name: "Reflection", role: "Nanite kiểm soát tâm trí" },
    ],
  },
] as const;

const DEEP_DIVES = [
  {
    game: "Mirror's Edge (2008)",
    characters: [
      {
        name: "Faith Connors",
        role: "Nhân vật chính",
        body: "Faith không có hệ tư tưởng — cô có lòng trung thành với người và với chính mình. Cô chạy không phải vì một lý tưởng trừu tượng, mà vì chị gái, vì thầy, vì không chịu nổi việc bị sai khiến. Đó chính là điều khiến cô chân thật: cô không phải anh hùng được sinh ra để cứu thế giới, mà là một người bình thường bị đẩy tới giới hạn và chọn không gục.",
      },
      {
        name: "Kate Connors",
        role: "Chị gái, cảnh sát",
        body: "Kate chọn một con đường ngược Faith: vào CPF để 'làm điều đúng từ bên trong'. Cô tin hệ thống có thể sửa được — và bị chính hệ thống ấy đóng khung làm tội phạm. Kate là lời cảnh báo dịu dàng nhất của game: đôi khi lòng tốt và sự trung thành với quy tắc lại chính là điểm yếu để kẻ xấu lợi dụng.",
      },
      {
        name: "Mercury",
        role: "Người thầy",
        body: "Cựu runner kỳ cựu, người dạy Faith rằng chạy là sống còn chứ không phải môn thể thao. Ông khuyên cô tránh xa rắc rối — và chết vì chính cái rắc rối ấy, dưới tay Jacknife. Mercury là bài học về cái giá của sự trung thành: người thầy không dạy bạn cách sống sót vì bản thân họ, mà vì họ tin bạn sẽ sống sót sau họ.",
      },
      {
        name: "Jacknife",
        role: "Kẻ phản bội",
        body: "Một runner tài năng đã bán tài năng cho giới thượng lưu. Jacknife là 'tấm gương vỡ' của Faith — cùng xuất phát điểm, khác lựa chọn. Hắn không phải kẻ ác thuần túy; hắn là người mệt mỏi và quyết định đứng về phía kẻ trả lương cao hơn. Sự tồn tại của hắn đặt câu hỏi: điều gì giữ một người ở lại phía tự do khi phía bên kia trả giá tốt hơn?",
      },
      {
        name: "Celeste",
        role: "Kẻ phản bội bất ngờ",
        body: "Sát thủ của vụ ám sát Pope — và là runner đồng nghiệp của Faith. Celeste bán mình cho dự án Icarus để đổi lấy cuộc sống tốt hơn, đúng như lời hứa của hệ thống. Cô là phiên bản đáng sợ nhất của sự phản bội: không phải vì cô ghét Faith, mà vì cô mệt mỏi với cuộc sống khó khăn. Hệ thống không cần biến bạn thành quái vật — nó chỉ cần khiến 'cuộc sống tốt hơn' nghe đủ hấp dẫn.",
      },
    ],
  },
  {
    game: "Mirror's Edge: Catalyst (2016)",
    characters: [
      {
        name: "Faith Connors",
        role: "Nhân vật chính",
        body: "Faith của Catalyst trẻ hơn, bốc đồng hơn — và mang theo nỗi đau gốc rễ: cha mẹ bị KrugerSec giết vì từ chối góp tay tạo Reflection. Hành trình của cô là từ kẻ muốn đứng ngoài ('chỉ muốn trả nợ') đến người không thể đứng ngoài. Hình xăm runner cô nhận ở cuối game là khoảnh khắc cô chính thức nhận danh tính: không phải thứ hệ thống gán cho, mà thứ cô tự chọn.",
      },
      {
        name: "Noah",
        role: "Người cha nuôi",
        body: "Người nuôi nấng Faith sau cái chết của cha mẹ cô, lãnh đạo băng runner. Noah thận trọng, muốn giữ băng sống sót hơn là thắng lớn — và chết vì chính sự thận trọng đó khi bị KrugerSec bắt làm thí nghiệm. Noah là phiên bản hiện thực của Mercury: người thầy không dạy bạn chiến đấu, mà dạy bạn sống đủ lâu để chiến đấu có ý nghĩa.",
      },
      {
        name: "Gabriel Kruger",
        role: "Phản diện chính",
        body: "CEO KrugerSec, người tin rằng con người cần bị kiểm soát — một tín đồ của triết lý 'Hobbes đúng': không có nhà nước mạnh, con người tự hủy diệt nhau. Điều khiến hắn đáng sợ không phải sự độc ác, mà là sự chân thành: hắn thực sự tin Reflection là 'phương thuốc'. Những kẻ thống trị nguy hiểm nhất là những kẻ tin mình đang cứu người.",
      },
      {
        name: "Isabel / Caitlyn",
        role: "Em gái thất lạc",
        body: "Bị tách khỏi Faith trong vụ bạo loạn, được Kruger nhận nuôi và trở thành người kế nghiệp đế chế. Hai chị em là hai mảnh của cùng một câu chuyện: cùng nỗi đau mất cha mẹ, một người chạy trốn khỏi hệ thống, một người trở thành hệ thống. Cuối game, Isabel lên thay Gabriel — hệ thống tái sinh qua chính người mà nó từng làm tổn thương.",
      },
      {
        name: "Plastic",
        role: "Đồng minh ẩn dật",
        body: "Hacker thiên tài, sống ẩn dật, ngại giao tiếp — nhưng là người duy nhất đủ giỏi để chế virus phá Reflection. Plastic là bài học về việc 'kẻ lập dị ở rìa' thường là tài sản quý nhất của một cuộc kháng chiến: hệ thống bỏ qua những người không vừa khuôn, và chính những người đó giữ được sự độc lập để nói không.",
      },
      {
        name: "Rebecca Thane",
        role: "Lãnh đạo Black November",
        body: "Lãnh đạo tổ chức kháng chiến bạo lực Black November. Cô cùng mục tiêu với runner — chống KrugerSec — nhưng chọn bạo lực và coi runner là 'những kẻ chạy vô hại'. Rebecca là câu hỏi đạo đức của game: khi hệ thống quá lớn, liệu bạo lực có phải là câu trả lời duy nhất? Và khi bạn dùng bạo lực chống lại quái vật, bạn có trở thành quái vật không?",
      },
    ],
  },
];

const COMPARISON = [
  { aspect: "Cấu trúc thế giới", me1: "Tuyến tính — các màn chơi nối tiếp, thành phố như một hành lang khổng lồ", catalyst: "Thế giới mở — Glass tự do khám phá, nhiệm vụ phụ, time trial khắp thành phố" },
  { aspect: "Cốt lõi câu chuyện", me1: "Điều tra một vụ án — minh oan cho chị gái, vạch trần âm mưu chính trị", catalyst: "Kháng chiến chống tập đoàn — phá hủy chương trình kiểm soát tâm trí" },
  { aspect: "Faith", me1: "Runner đã thành danh, có quá khứ mất mát, kín tiếng", catalyst: "Faith trẻ, bốc đồng, hành trình nhận danh tính (hình xăm cuối game)" },
  { aspect: "Kẻ thù", me1: "Âm mưu chính trị: ứng viên thị trưởng, trưởng an ninh, tập đoàn an ninh", catalyst: "Một tập đoàn toàn trị: KrugerSec kiểm soát mọi mặt của thành phố" },
  { aspect: "Vũ khí", me1: "Có thể cầm súng của địch (nhưng chạy vẫn tốt hơn)", catalyst: "Chỉ cận chiến — súng bị 'bio-encoded' không dùng được, động lực là vũ khí" },
  { aspect: "Cái kết", me1: "Sự thật lộ ra, Kate minh oan — nhưng thành phố không đổi", catalyst: "Reflection bị phá — nhưng Isabel kế nghiệp, trật tự quay lại; Faith thành biểu tượng" },
  { aspect: "Điểm mạnh phê bình", me1: "Thiết kế chuyển động thuần khiết, ngôn ngữ màu sắc, nhịp kể chuyện gọn", catalyst: "Đồ họa, thế giới mở, cảm giác chạy trơn tru, chiến đấu cận chiến" },
  { aspect: "Điểm yếu phê bình", me1: "Thời lượng ngắn, chiến đấu vụng, cốt truyện ít đào sâu nhân vật phụ", catalyst: "Kịch bản hời hợt, nhân vật phụ khuôn mẫu, 'ảo giác vĩ đại' — thế giới to hơn mà câu chuyện mỏng hơn" },
];

const LEGACY = [
  {
    icon: Gamepad2Icon,
    title: "Mở đường cho thể loại parkour game",
    body: "Trước Mirror's Edge, chạy nhảy trong game FPS chỉ là công cụ di chuyển. Sau nó, cả một dòng game 'movement' ra đời — từ Titanfall, Dying Light đến các game speedrun. Nó chứng minh chuyển động có thể là trải nghiệm chính, không cần bắn súng.",
  },
  {
    icon: AudioLinesIcon,
    title: "Âm nhạc như một nhân vật",
    body: "Soundtrack ambient-electronic của Solar Fields trở thành biểu tượng: nhịp trống rộn ràng khi chạy, lắng xuống khi đứng yên — âm nhạc phản chiếu chính cơ chế momentum của game. Nhạc của series vẫn được nghe như một album độc lập, gần 20 năm sau.",
  },
  {
    icon: FlagIcon,
    title: "Cộng đồng time trial & speedrun",
    body: "Những màn chạy tính giờ tạo ra một cộng đồng 'đọc không gian' cực kỳ trung thành: cùng một màn chơi, người chơi cắt giây từng chút một, tìm những đường chạy mà nhà phát triển không ngờ tới. Đó là minh chứng sống cho triết lý của game: con đường đỏ chỉ là gợi ý, con đường của bạn mới là thật.",
  },
  {
    icon: EyeIcon,
    title: "Ngôn ngữ thị giác được nghiên cứu",
    body: "Cách ME dùng màu trắng/đỏ để kể chuyện — màu môi trường thể hiện ý thức hệ, màu tương tác thể hiện con đường — được nhắc đến trong các bài phân tích game design như một ví dụ kinh điển về 'environmental storytelling'. Nó chứng minh một câu chuyện có thể được kể mà không cần một dòng hội thoại nào.",
  },
];

const GLOSSARY = [
  { term: "Runner", def: "Người chuyển phát bất hợp pháp chạy trên nóc nhà — nghề duy nhất trong thế giới ME dùng chính cơ thể làm phương tiện vượt qua sự kiểm soát." },
  { term: "CPF", def: "City Protection Force — lực lượng cảnh sát của ME1. Kate là một thành viên; cái tên nói lên tất cả: họ không bảo vệ người dân, họ bảo vệ thành phố khỏi người dân." },
  { term: "Project Icarus", def: "Chương trình của Pirandello Kruger trong ME1 — đào tạo lực lượng đặc biệt để săn lùng runner. Cái tên trớ trêu: Icarus là kẻ bay quá gần mặt trời." },
  { term: "Sabotage", def: "Kế hoạch bí mật của chính quyền ME1 — chiếm toàn quyền kiểm soát thành phố và đổ tội cho runner. Một 'vụ phá hoại' do chính kẻ nắm quyền dàn dựng." },
  { term: "Pirandello Kruger", def: "Tập đoàn an ninh tư nhân trong ME1 — tiền thân tư tưởng của KrugerSec: quyền lực nhà nước bán cho tư nhân." },
  { term: "Shard", def: "Tòa tháp cao nhất — trong ME1 là nơi chứa kế hoạch Sabotage; trong Catalyst là trụ sở KrugerSec. Hai lần Faith phải leo lên đỉnh cao nhất của quyền lực để phá nó." },
  { term: "Glass", def: "Thành phố của Catalyst — trắng, kính, 'hoàn hảo'. Tên gọi mang ba nghĩa: đẹp, trong suốt (giám sát), dễ vỡ." },
  { term: "Conglomerate", def: "Liên minh 13 tập đoàn cai trị Cascadia — chính phủ thay bằng hội đồng quản trị." },
  { term: "KrugerSec (K-Sec)", def: "Lực lượng an ninh của Kruger Holding — quân đội, cảnh sát và tòa án gộp làm một, phục vụ một gia đình." },
  { term: "Employs & caste", def: "Người dân Glass gọi là 'employs' (nhân viên), xếp theo đẳng cấp: midCaste ở trung tâm, loCaste bị đẩy ra ngoài. Công dân trong thế giới này không phải người dân — họ là nhân sự." },
  { term: "gridLink", def: "Mạng lưới kết nối của Glass — tương đương internet + mạng xã hội + hộ chiếu số. Kết nối là tiện nghi, cũng là dây xích." },
  { term: "City Eyes", def: "Hệ thống camera và máy bay giám sát của Glass — 'đôi mắt' không bao giờ chớp của KrugerSec." },
  { term: "Reflection", def: "Chương trình nanite tiêm vào dân chúng để điều chỉnh cảm xúc và suy nghĩ qua gridLink — kiểm soát tâm trí phiên bản 'nhân đạo': không cần xiềng xích, chỉ cần điều chỉnh ham muốn." },
  { term: "Black November", def: "Tổ chức kháng chiến bạo lực chống KrugerSec — câu trả lời cực đoan cho một hệ thống cực đoan." },
  { term: "Greylands", def: "Vùng đất bên ngoài Glass — nơi những người bị hệ thống loại bỏ sống. Rìa của bản đồ cũng là rìa của xã hội." },
  { term: "MAG Rope", def: "Dây kéo nam châm của Faith trong Catalyst — công cụ di chuyển duy nhất, tượng trưng: người runner dùng một sợi dây, không dùng súng." },
  { term: "Runner vision", def: "Cơ chế tô đỏ vật thể tương tác — ẩn dụ trung tâm của series: con đường thoát khỏi hệ thống luôn hiện hữu, chỉ cần học cách nhìn." },
  { term: "Time trial", def: "Chế độ chạy tính giờ — biến tự do thành kỹ năng đo đếm được, và trở thành trái tim của cộng đồng game." },
];

const QUOTES = [
  {
    text: "You live in a beautiful world. Not because you have to — but because you choose to.",
    source: "Trailer giới thiệu Mirror's Edge (2007)",
    game: "Mirror's Edge",
  },
  {
    text: "How much of your personal freedom are you willing to give up for a comfortable life? It's not one girl against this police-state dictatorship. It's more subtle than that.",
    source: "Jump Dash Roll — phê bình ME1",
    game: "Mirror's Edge",
  },
  {
    text: "The whole world seems to be set in bright primary colours that make everything seem clean and appealing to the eye.",
    source: "Chronic Chronicler — 'On the Brink of Something'",
    game: "Mirror's Edge",
  },
  {
    text: "Follow the red line, or else.",
    source: "Ars Technica — review Catalyst",
    game: "Catalyst",
  },
  {
    text: "An illusion of grandness: a glossy city covering up cardboard characters and an uninspired narrative.",
    source: "ThatFilmAndGameBlog — review Catalyst",
    game: "Catalyst",
  },
  {
    text: "The idea of freedom is the overarching theme with the characters and setting. The conglomerate wishes to limit freedom of the employs in order to keep the current power structure.",
    source: "What Rots Your Brain — phân tích Catalyst",
    game: "Catalyst",
  },
  {
    text: "Mirror's Edge showed us how movement could feel like freedom.",
    source: "Solar Fields — nhạc sĩ của series",
    game: "Di sản",
  },
  {
    text: "Gabriel Kruger believes man needs to be controlled — a zealot of the 'Hobbes was right' school: without a strong state, humans destroy each other.",
    source: "TV Tropes — phân tích nhân vật Catalyst",
    game: "Catalyst",
  },
];

/* ------------------------------------------------------------------ */
/* Motion helpers                                                      */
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
      viewport={{ once: true, margin: "-60px" }}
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
        show: { transition: { staggerChildren: 0.055 } },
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
        hidden: { opacity: 0, y: 14 },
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
/* Shared UI                                                           */
/* ------------------------------------------------------------------ */

function SectionTitle({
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
    <div id={id} className="scroll-mt-24 pt-1">
      <div className="flex items-center gap-2">
        <motion.span
          initial={false}
          whileInView={{ scale: [1, 1.15, 1] }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: EASE }}
          className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25"
        >
          <Icon className="size-4" />
        </motion.span>
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-red-500/90">
          {kicker}
        </span>
      </div>
      <h3 className="mt-1.5 text-lg font-bold tracking-tight sm:text-xl">{title}</h3>
      {lead ? (
        <p className="mt-1 w-full text-[13px] leading-relaxed text-muted-foreground text-pretty">
          {lead}
        </p>
      ) : null}
    </div>
  );
}

function StoryBlock({
  step,
  title,
  body,
}: {
  step: string;
  title: string;
  body: string;
}) {
  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center">
        <motion.span
          whileInView={{ scale: [1, 1.25, 1] }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, ease: EASE }}
          className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-[10px] font-bold text-red-500 ring-1 ring-red-500/30"
        >
          {step}
        </motion.span>
        <span className="mt-1 w-px flex-1 bg-gradient-to-b from-red-500/40 to-transparent" />
      </div>
      <div className="pb-4">
        <h4 className="text-[13px] font-semibold">{title}</h4>
        <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

/* ----- Political essay helpers ----- */

function ChapterLabel({
  num,
  title,
  icon: Icon,
}: {
  num: string;
  title: string;
  icon: typeof ScrollTextIcon;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-2.5">
      <span
        className="pointer-events-none absolute -right-2 -top-5 select-none text-[64px] font-black leading-none text-red-500/10"
        aria-hidden
      >
        {num}
      </span>
      <h4 className="flex items-center gap-2 text-[13px] font-bold">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
          <Icon className="size-3.5" />
        </span>
        <span className="font-mono text-[11px] font-black text-red-500">{num}.</span>
        {title}
      </h4>
    </div>
  );
}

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
    <div className="overflow-hidden rounded-xl border border-border/40 bg-background/40 transition-all duration-300 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
      <div className="grid sm:grid-cols-2">
        <div className="border-b border-border/30 p-3 sm:border-b-0 sm:border-r">
          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/25 bg-red-500/5 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-widest text-red-500">
            <Gamepad2Icon className="size-3" /> {gameLabel}
          </span>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{game}</p>
        </div>
        <div className="p-3">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/5 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            <LandmarkIcon className="size-3" /> {realityLabel}
          </span>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{reality}</p>
        </div>
      </div>
    </div>
  );
}

function RegimePanel({
  name,
  tag,
  icon: Icon,
  points,
  accent,
}: {
  name: string;
  tag: string;
  icon: typeof ScrollTextIcon;
  points: string[];
  accent: "red" | "emerald";
}) {
  const ring =
    accent === "red"
      ? "border-red-500/25 bg-red-500/5"
      : "border-emerald-500/25 bg-emerald-500/5";
  const text = accent === "red" ? "text-red-500" : "text-emerald-600 dark:text-emerald-400";
  return (
    <div className={cn("flex h-full flex-col gap-2 rounded-xl border p-3", ring)}>
      <div className="flex items-center gap-2">
        <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg ring-1", ring, text)}>
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0">
          <h5 className="truncate text-[12.5px] font-bold">{name}</h5>
          <span className={cn("text-[9.5px] font-black uppercase tracking-widest", text)}>
            {tag}
          </span>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {points.map((p) => (
          <li key={p} className="flex gap-1.5 text-[12px] leading-relaxed text-muted-foreground">
            <span className={cn("mt-1.5 size-1 shrink-0 rounded-full", accent === "red" ? "bg-red-500" : "bg-emerald-500")} />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EssayHeader({
  n,
  game,
  title,
  icon: Icon,
}: {
  n: string;
  game: string;
  title: string;
  icon: typeof ScrollTextIcon;
}) {
  return (
    <motion.div
      initial={false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: EASE }}
      className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-500/25 bg-gradient-to-r from-red-500/10 via-red-500/5 to-transparent px-3 py-2.5"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <div className="text-[9.5px] font-black uppercase tracking-[0.2em] text-red-500/90">
          Bài luận {n} · {game}
        </div>
        <h4 className="truncate text-[13.5px] font-bold">{title}</h4>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function MirrorsEdgePage() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const pageRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  const progress = useMotionValue(0);
  const scaleX = useSpring(progress, {
    stiffness: 140,
    damping: 30,
    mass: 0.4,
  });

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeEl = nav.querySelector<HTMLElement>(`a[href="#${active}"]`);
    if (!activeEl) return;

    const navRect = nav.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    if (activeRect.left < navRect.left || activeRect.right > navRect.right) {
      const scrollLeft =
        activeEl.offsetLeft - nav.clientWidth / 2 + activeEl.clientWidth / 2;
      nav.scrollTo({ left: scrollLeft, behavior: "smooth" });
    }
  }, [active]);

  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    // The desk shell scrolls an inner container, not the window — find it.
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

    let raf = 0;
    const update = () => {
      raf = 0;
      const max = scroller.scrollHeight - scroller.clientHeight;
      progress.set(max > 0 ? scroller.scrollTop / max : 0);
      // Scroll-spy: the active section is the last one whose top passed the
      // upper-third line of the scroll viewport.
      const viewportMid =
        scroller.getBoundingClientRect().top + scroller.clientHeight * 0.3;
      let current: (typeof SECTIONS)[number]["id"] = SECTIONS[0].id;
      for (const s of SECTIONS) {
        const node = document.getElementById(s.id);
        if (node && node.getBoundingClientRect().top <= viewportMid) {
          current = s.id;
        }
      }
      setActive(current);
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
  }, [progress]);

  return (
    <div ref={pageRef} className="flex flex-col gap-2 sm:gap-2.5">
      <PageHeader
        title="Mirror's Edge"
        description="Cốt truyện · ẩn dụ đời thực · bài học cuộc sống · và bài luận ẩn dụ chính trị - xã hội từ 2 phần game của DICE/EA"
      />

      {/* Reading progress */}
      <motion.div
        style={{ scaleX }}
        className="sticky top-0 z-40 -mx-0.5 h-[3px] origin-left rounded-full bg-gradient-to-r from-red-600 via-red-500 to-rose-400"
        aria-hidden
      />

      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden rounded-2xl border border-red-500/20 glass-elevated">
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={reduce ? undefined : { opacity: [0, 0.5, 0.25] }}
          transition={{ duration: 6, repeat: Infinity, repeatType: "reverse" }}
          className="absolute -right-24 -top-24 size-64 rounded-full bg-red-500/15 blur-3xl"
        />
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={reduce ? undefined : { opacity: [0, 0.35, 0.15] }}
          transition={{ duration: 7, repeat: Infinity, repeatType: "reverse", delay: 1 }}
          className="absolute -bottom-32 -left-16 size-72 rounded-full bg-rose-500/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-3 p-4 sm:p-6">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="rounded-full border border-red-500/25 bg-red-500/5 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-red-500">
              ⚠️ Chứa spoiler toàn bộ cốt truyện
            </span>
            {["2008–2016", "2 tựa game", "1 thành phố", "0 khẩu súng"].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-red-500/25 bg-red-500/5 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-red-500"
              >
                {tag}
              </span>
            ))}
          </motion.div>

          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
            className="text-3xl font-black uppercase leading-none tracking-tight sm:text-4xl"
          >
            Mirror&apos;s Edge
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.16, ease: EASE }}
            className="w-full text-sm leading-relaxed text-muted-foreground text-pretty"
          >
            Hai trò chơi, một câu hỏi:{" "}
            <span className="font-semibold text-foreground">
              bạn sẵn sàng trả bao nhiêu tự do để đổi lấy một cuộc sống an toàn?
            </span>{" "}
            Bề ngoài là game chạy nhảy parkour, bên trong là bức tranh biếm họa về giám sát,
            tập đoàn và một thành phố bán tự do lấy tiện nghi. Trang này đi sâu vào cốt truyện
            hai phần, ngôn ngữ thị giác, các chủ đề xã hội — và những bài học vẫn đúng với
            cuộc sống hiện đại.
          </motion.p>

          <motion.blockquote
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.24, ease: EASE }}
            className="mt-1 border-l-2 border-red-500/60 pl-3 text-[13px] italic leading-relaxed text-foreground/90"
          >
            &ldquo;You live in a beautiful world. Not because you have to — but because you
            choose to.&rdquo;
            <footer className="mt-0.5 text-[11px] not-italic text-muted-foreground">
              — Faith Connors, trailer Mirror&apos;s Edge (2007)
            </footer>
          </motion.blockquote>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.32, ease: EASE }}
            className="flex items-center gap-2"
          >
            <svg viewBox="0 0 220 24" className="h-6 w-full max-w-[220px]" aria-hidden>
              <motion.polyline
                points="2,18 40,6 70,16 105,4 140,14 175,6 218,16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
                className="text-red-500/80"
                initial={reduce ? false : { pathLength: 0 }}
                animate={reduce ? undefined : { pathLength: 1 }}
                transition={{ duration: 1.6, delay: 0.5, ease: "easeInOut" }}
              />
              <motion.circle
                cx="2"
                cy="18"
                r="3"
                className="fill-red-500"
                initial={reduce ? false : { cx: 2 }}
                animate={reduce ? undefined : { cx: 218 }}
                transition={{ duration: 2.4, delay: 0.5, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" }}
              />
            </svg>
            <span className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              Runner vision — con đường đỏ luôn ở đó
            </span>
          </motion.div>
        </div>
      </section>

      {/* ---------------- Intro stats ---------------- */}
      <Stagger className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 sm:gap-2">
        {INTRO_STATS.map((s) => (
          <StaggerItem key={s.value}>
            <div className="flex h-full flex-col justify-center gap-0.5 rounded-xl border border-border/40 bg-background/40 px-3 py-2.5 transition-colors duration-300 hover:border-red-500/30">
              <span className="truncate text-[13px] font-black tracking-tight text-red-500">
                {s.value}
              </span>
              <span className="text-[10.5px] leading-tight text-muted-foreground">
                {s.label}
              </span>
            </div>
          </StaggerItem>
        ))}
      </Stagger>

      {/* ---------------- Section chips ---------------- */}
      <nav
        ref={navRef}
        aria-label="Mục trong trang"
        className="sticky top-[7px] z-30 flex items-center gap-1 overflow-x-auto rounded-2xl border border-border/40 bg-background/85 p-1.5 backdrop-blur-xl [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const isActive = active === s.id;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors touch-manipulation",
                isActive
                  ? "text-red-500"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="meActiveSectionPill"
                  className="absolute inset-0 rounded-xl bg-red-500/15 ring-1 ring-red-500/30"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <Icon className="relative z-10 size-3.5 shrink-0" />
              <span className="relative z-10">{s.label}</span>
            </a>
          );
        })}
      </nav>

      {/* ---------------- Timeline ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="timeline"
          icon={FlagIcon}
          kicker="Tổng quan"
          title="Dòng thời gian của series"
          lead="Hai trò chơi, một mạch chủ đề. Từ cú sốc trailer 2007 đến bản reboot 2016 — và một câu chuyện chưa có hồi kết, vẫn được cộng đồng chạy tiếp gần 20 năm."
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {TIMELINE.map((t) => (
            <StaggerItem key={t.year} className="h-full">
              <div className="group flex h-full flex-col gap-1.5 rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black tracking-wider text-red-500">
                    {t.year}
                  </span>
                  <span className="rounded-full bg-muted/70 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {t.tag}
                  </span>
                </div>
                <h4 className="text-[13px] font-bold">{t.title}</h4>
                <p className="text-[12px] leading-relaxed text-muted-foreground">{t.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ---------------- ME1 story ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="me1"
          icon={ScrollTextIcon}
          kicker="Phần 1 · 2008"
          title="Mirror's Edge — cốt truyện"
          lead="Một thành phố tương lai 'hoàn hảo': không tội phạm, đường phố sạch bóng, truyền thông ca ngợi chính quyền. Ẩn bên dưới là chế độ toàn trị theo dõi mọi thông tin liên lạc — và những 'runner' chuyển thư bất hợp pháp trên nóc nhà, nơi camera không với tới. Faith Connors là một trong số đó: cô mất mẹ trong một cuộc đột kích của CPF từ khi còn nhỏ, còn chị gái Kate thì chọn vào cảnh sát để 'đổi hệ thống từ bên trong'."
        />
        <div className="mt-3">
          <Stagger>
            {STORY_ME1.map((s) => (
              <StaggerItem key={s.step}>
                <StoryBlock step={s.step} title={s.title} body={s.body} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <Reveal className="mt-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-[12.5px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-red-500">Điểm thú vị:</span> cốt truyện ME1
          là một bộ phim noir điều tra kinh điển — chị gái bị gài tội, người thầy bị giết,
          kẻ phản bội là người quen — nhưng được kể hoàn toàn qua hành động chạy. Mỗi cú
          nhảy giữa hai mái nhà là một bước trong cuộc điều tra; thành phố tuyến tính trở
          thành một 'vụ án' mà bạn phải tự mình vượt qua từng tầng.
        </Reveal>
      </section>

      {/* ---------------- Catalyst story ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="catalyst"
          icon={ScrollTextIcon}
          kicker="Phần 2 · 2016"
          title="Mirror's Edge: Catalyst — cốt truyện"
          lead="Reboot diễn ra ở Glass — thành phố trắng tinh, toàn kính, do tập đoàn KrugerSec quản lý theo hệ thống đẳng cấp (caste). Dân chúng — gọi là 'employs' — sống kết nối mạng lưới gridLink, vừa tiện nghi vừa bị theo dõi. Đây là thế giới mà 'an toàn' được bán như một món hàng, và tự do là thứ bị đánh thuế."
        />
        <div className="mt-3">
          <Stagger>
            {STORY_CATALYST.map((s) => (
              <StaggerItem key={s.step}>
                <StoryBlock step={s.step} title={s.title} body={s.body} />
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <Reveal className="mt-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-[12.5px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-red-500">Điểm thú vị:</span> Catalyst kể lại
          câu chuyện gốc của Faith, không nối tiếp phần một — nhưng nó 'reboot' đúng chủ đề:
          phần một nói về việc vạch trần âm mưu, phần hai nói về việc hệ thống có thể tái sinh
          sau mọi thất bại. Kẻ thù thật sự không phải một ông trùm, mà là một cấu trúc mà ai
          cũng là một bánh răng. Và cái tên 'Icarus' xuất hiện ở cả hai phần — trong ME1 là
          dự án săn runner, trong Catalyst là đồng đội của Faith: trớ trêu thay, kẻ bay quá
          gần mặt trời ở mỗi thế giới lại là một số phận khác nhau.
        </Reveal>
      </section>

      {/* ---------------- Movement as narrative ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="chuyen-dong"
          icon={FootprintsIcon}
          kicker="Phân tích game design"
          title="Kể chuyện bằng chuyển động"
          lead="Điều làm Mirror's Edge khác mọi game khác: nó không kể về tự do — nó khiến bạn cảm nhận tự do bằng chính cơ thể. Mọi lựa chọn thiết kế, từ góc nhìn đến cách xử lý cái chết, đều phục vụ một triết lý duy nhất."
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2">
          {MOVEMENT_POINTS.map((p) => {
            const Icon = p.icon;
            return (
              <StaggerItem key={p.title}>
                <div className="group h-full rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                  <h4 className="flex items-center gap-2 text-[13px] font-bold">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="size-3.5" />
                    </span>
                    {p.title}
                  </h4>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    {p.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------------- Visual metaphors ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="an-du"
          icon={EyeIcon}
          kicker="Ngôn ngữ hình ảnh"
          title="Ẩn dụ thị giác: trắng, đỏ và tấm gương"
          lead="Mirror's Edge kể chuyện bằng màu sắc trước khi kể bằng lời. Toàn bộ triết lý của series nằm trong bảng màu của nó — và trong chính cái tên của mỗi thứ."
        />

        {/* Color strip visualization */}
        <Reveal className="mt-4 rounded-xl border border-border/40 bg-background/40 p-3">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest">
            <span className="text-muted-foreground">Trắng — trật tự, sạch sẽ, kiểm soát</span>
            <span className="text-red-500">Đỏ — con đường, kháng cự, sự sống</span>
          </div>
          <motion.div
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={reduce ? undefined : { scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, ease: EASE }}
            className="mt-2 h-3 origin-left rounded-full bg-gradient-to-r from-slate-100 via-slate-200 to-red-500"
            aria-hidden
          />
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
            Thành phố được vẽ toàn màu trắng, bệnh viện và trắng bạch — kiến trúc của sự vô
            cảm và tuân phục. Giữa biển trắng đó, game tô{" "}
            <span className="font-semibold text-red-500">màu đỏ</span> những vật thể runner có
            thể tương tác: đường ống, mạn tường, mái nhà. Cơ chế "runner vision" này là ẩn dụ
            trung tâm của series —{" "}
            <span className="font-semibold text-foreground">
              con đường thoát khỏi hệ thống luôn ở đó, chỉ cần bạn học cách nhìn thấy nó
            </span>
            . Đỏ cũng là màu duy nhất Faith mang trên người giữa thành phố trắng: cô là vết
            nứt duy nhất trong bức tường hoàn hảo.
          </p>
        </Reveal>

        <Stagger className="mt-3 grid gap-2 sm:grid-cols-2">
          {METAPHORS.map((m) => {
            const Icon = m.icon;
            return (
              <StaggerItem key={m.title} className={cn(m.title.startsWith("Mirror") && "sm:col-span-2")}>
                <div className="group h-full rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                  <h4 className="flex items-center gap-2 text-[13px] font-bold">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="size-3.5" />
                    </span>
                    {m.title}
                  </h4>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    {m.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------------- Themes ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="chu-de"
          icon={CompassIcon}
          kicker="Phân tích"
          title="Sáu chủ đề lớn xuyên suốt series"
          lead="Mỗi trò chơi là một câu chuyện riêng, nhưng cả hai xoay quanh cùng sáu trục: cái giá của an toàn, sức mạnh của giám sát, sự mong manh của niềm tin, chuyển động như một hình thái tự do — và bên dưới tất cả, câu hỏi về gia đình và về thứ mà con người sẵn sàng bán đi."
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2">
          {THEMES.map((theme) => {
            const Icon = theme.icon;
            return (
              <StaggerItem key={theme.title} className="h-full">
                <div className="group h-full rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                  <h4 className="flex items-center gap-2 text-[13px] font-bold">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="size-3.5" />
                    </span>
                    {theme.title}
                  </h4>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    {theme.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------------- Political allegory ---------------- */}
      <section className="glass-surface relative overflow-hidden rounded-2xl p-3 sm:p-4">
        <div className="pointer-events-none absolute -right-24 top-24 size-64 rounded-full bg-red-500/5 blur-3xl" />
        <SectionTitle
          id="chinh-tri"
          icon={LandmarkIcon}
          kicker="Bài luận chuyên sâu"
          title="Hai bài luận về ẩn dụ chính trị - xã hội"
          lead="Hai bài luận — một cho Mirror's Edge (2008), một cho Catalyst (2016) — đọc series như một tác phẩm dự báo xã hội (politico-fictional allegory): ai kiểm soát thông tin, ai được hưởng an toàn, ai trả giá bằng tự do. Chương đối chiếu cuối gộp cả hai game để soi vào các mô hình quản trị đời thực — từ 'tính hợp pháp dựa trên hiệu quả phát triển' đến giám sát không gian mạng."
        />

        {/* ============ Bài luận 1 · Mirror's Edge (2008) ============ */}
        <EssayHeader n="1" game="Mirror's Edge (2008)" title="Chiếc lồng kính dát vàng" icon={ScrollTextIcon} />

        {/* I — White City */}
        <Reveal className="mt-4">
          <ChapterLabel num="I" title="Bối cảnh nghệ thuật: 'Thành phố Trắng' và giới Runner" icon={Building2Icon} />
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Thành phố trong Mirror&apos;s Edge không khoác lên mình vẻ u tối, mưa giăng hay
              ánh đèn neon mờ ảo của các tác phẩm cyberpunk truyền thống (như{" "}
              <span className="font-semibold text-foreground">Blade Runner</span> hay{" "}
              <span className="font-semibold text-foreground">Cyberpunk 2077</span>). Ngược
              lại, nó tràn ngập ánh sáng mặt trời, những tòa nhà kính chọc trời trắng tinh và
              kiến trúc tối giản (minimalism) — một vẻ đẹp "vô trùng".
            </p>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Nhưng sự hoàn hảo thị giác đó che đậy một thực tế: thành phố được điều hành bởi
              một thể chế quản trị độc tài — hợp tác phe phái giữa chính quyền và tập đoàn
              (corporate/government regime). Để đạt được sự an toàn, tỷ lệ tội phạm gần bằng
              không và nền kinh tế thịnh vượng, cư dân đã chấp nhận giao nộp{" "}
              <span className="font-semibold text-foreground">
                toàn bộ quyền riêng tư, quyền tự do ngôn luận và quyền giám sát chính quyền
              </span>
              . Không cần xiềng xích — chỉ cần một cuộc sống đủ dễ chịu.
            </p>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Trong thế giới mà mọi cuộc gọi, email và giao dịch số đều bị hệ thống an ninh
              tích hợp giám sát, ai muốn trao đổi thông tin nhạy cảm phải cậy nhờ{" "}
              <span className="font-semibold text-foreground">Runners</span> — những kẻ ngoài
              vòng pháp luật dùng parkour di chuyển trên mái nhà, không gian duy nhất nằm ngoài
              tầm kiểm soát trực tiếp của camera và cảnh sát. Họ vận chuyển thông tin bằng vật
              thể vật lý (đĩa cứng, thư tay) để đảm bảo tính riêng tư. Cốt truyện xoay quanh
              Faith Connors khi cô bị cuốn vào âm mưu vu khống chị gái mình — một cảnh sát —
              và sự bùng nổ của dự án giám sát diện rộng mang tên{" "}
              <span className="font-semibold text-red-500">Project Icarus</span>.
            </p>
          </div>
        </Reveal>

        {/* II — Ba tầng ẩn dụ */}
        <Reveal className="mt-4">
          <ChapterLabel num="II" title="Ba tầng ẩn dụ và bài học cuộc sống" icon={CompassIcon} />
          <div className="mt-2 flex flex-col gap-2">
            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <KeyRoundIcon className="size-3.5" />
                </span>
                1. Chiếc lồng kính dát vàng (The Gilded Cage)
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Xã hội trong game là hình mẫu của{" "}
                <span className="font-semibold text-foreground">
                  "chủ nghĩa tiêu dùng được kiểm soát"
                </span>
                : cư dân có công việc tốt, cuộc sống tiện nghi, đường phố sạch sẽ — đổi lại, họ
                không được phép hoài nghi hay phản kháng. Game đặt câu hỏi triết học: một cuộc
                sống bình yên trọn vẹn nhưng mất đi quyền tự quyết có thật sự là cuộc sống
                đáng giá? Lồng có thể dát vàng, nhưng nó vẫn là lồng.
              </p>
            </div>

            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <CpuIcon className="size-3.5" />
                </span>
                2. Lệ thuộc hạ tầng số — và sự quay lưng của Runner
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Khi toàn bộ luồng thông tin chuyển sang môi trường số mà chính quyền nắm chìa
                khóa quản lý, sự riêng tư lập tức biến mất — dù dịch vụ có tiện lợi đến đâu.
                Các Runner phải quay trở lại phương thức giao tiếp thô sơ nhất: vận động thể
                chất, thư tay, gặp mặt trực tiếp. Bài học:{" "}
                <span className="font-semibold text-foreground">
                  hạ tầng số càng phổ quát, ai nắm hạ tầng càng nắm tất cả
                </span>{" "}
                — và đôi khi, cách bảo vệ sự độc lập là từ chối sự tiện lợi.
              </p>
            </div>

            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <EyeIcon className="size-3.5" />
                </span>
                3. Tầm nhìn từ tầng mái (Rooftop View)
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Góc nhìn từ tầng mái của Faith phơi bày sự tương phản cấu trúc của thành phố —
                và là ẩn dụ hoàn hảo cho việc thoát khỏi "dòng chảy số đông":
              </p>
              <div className="mt-2">
                <SplitCard
                  gameLabel="Mặt đất"
                  realityLabel="Mái nhà"
                  game="Nơi đám đông di chuyển theo dòng người được định sẵn, nằm gọn trong tầm kiểm soát của hệ thống. An toàn, đều đặn — và không nhìn thấy gì ngoài những gì được phép nhìn."
                  reality="Nguy hiểm, trống trải, đòi hỏi thể lực và sự tập trung cao độ — nhưng mang lại tự do tuyệt đối và góc nhìn bao quát toàn bộ bản chất của thành phố: những mảng tối, những con đường tắt, sự sắp đặt của quyền lực."
                />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-red-500">Ứng dụng:</span> để thấy được bức
                tranh toàn cảnh của xã hội hay cuộc sống, con người đôi khi phải bước ra khỏi
                dòng chảy số đông, chấp nhận rủi ro để đứng ở một vị trí độc lập. Góc nhìn
                không đến từ việc đi nhanh hơn đám đông — mà từ việc đứng cao hơn nó.
              </p>
            </div>
          </div>
        </Reveal>

        {/* ============ Bài luận 2 · Catalyst (2016) ============ */}
        <EssayHeader n="2" game="Mirror's Edge: Catalyst (2016)" title="Hai mặt của đồng xu kiểm soát" icon={LandmarkIcon} />

        {/* I — Bản chất Glass */}
        <Reveal className="mt-4">
          <ChapterLabel num="I" title="Bản chất của Thành phố Glass" icon={Building2Icon} />
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Mirror&apos;s Edge: Catalyst (2016) không chỉ đơn thuần là một trò chơi hành động
              - parkour thế giới mở, mà còn là một tác phẩm hư cấu lý thuyết chính trị. Bối cảnh
              diễn ra tại <span className="font-semibold text-foreground">Cascadia</span>, một
              quốc gia giả tưởng do Tập đoàn Conglomerate (gồm 13 tập đoàn lớn) nắm quyền cai
              trị tuyệt đối thông qua lực lượng an ninh KrugerSec.
            </p>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Bề ngoài, Thành phố Glass hiện lên là một đô thị cực kỳ hiện đại, sạch đẹp, hào
              nhoáng và văn minh. Nhưng đằng sau vẻ đẹp vô trùng đó là một hệ thống kiểm soát
              toàn trị kỹ thuật số:{" "}
              <span className="font-semibold text-foreground">
                quyền riêng tư bị xóa bỏ, tư tưởng bị định hướng, mọi hành vi đều bị giám sát
                qua mạng lưới The Grid
              </span>{" "}
              — và những người không chịu kết nối, như giới Runner, bị xếp loại là tội phạm.
              Glass không đáng sợ vì có tường cao; nó đáng sợ vì không ai nhìn thấy tường.
            </p>
          </div>
        </Reveal>

        {/* II — OmniStat vs Conglomerate */}
        <Reveal className="mt-4">
          <ChapterLabel num="II" title="OmniStat và Conglomerate — hai mặt của một đồng xu kiểm soát" icon={ScaleIcon} />
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            Trong lore của game, trước khi Conglomerate lên nắm quyền, Cascadia từng thuộc về
            quốc gia <span className="font-semibold text-foreground">OmniStat</span>. Sự thay
            đổi tên tuổi không phải là sự thay đổi bản chất — nó là sự thay đổi trang phục:
          </p>
          <Stagger className="mt-2 grid gap-2 sm:grid-cols-2">
            <StaggerItem className="h-full">
              <RegimePanel
                name="OmniStat"
                tag="Toàn trị nhân danh bình đẳng"
                icon={ShieldIcon}
                accent="red"
                points={[
                  "Nhà nước cộng sản toàn trị cổ điển: xóa bỏ tư hữu, thần thánh hóa tập thể.",
                  "Nhân danh sự bình đẳng để tập trung quyền lực tuyệt đối vào tay Đảng/Nhà nước.",
                  "Kiểm soát qua hệ tư tưởng: người dân không cần bị cầm tù nếu họ tin vào những gì được dạy.",
                ]}
              />
            </StaggerItem>
            <StaggerItem className="h-full">
              <RegimePanel
                name="Conglomerate"
                tag="Tư bản độc tài (Corporate Authoritarianism)"
                icon={Building2Icon}
                accent="emerald"
                points={[
                  "Ra đời từ sự sụp đổ của OmniStat nhưng chọn hình thái kiểm soát mới: tập đoàn thay chính phủ.",
                  "Kiểm soát qua thị trường, tiện nghi và nợ nần — dân chúng trở thành 'employs', công dân thành nhân sự.",
                  "Bạo lực của KrugerSec chỉ là lớp vỏ; cái bẫy thật là cuộc sống đủ dễ chịu để không ai muốn đặt câu hỏi.",
                ]}
              />
            </StaggerItem>
          </Stagger>
          <div className="mt-2 flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
            <ScaleIcon className="size-4 shrink-0 text-red-500" />
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              <span className="font-semibold text-red-500">Thông điệp triết học:</span> dù là
              toàn trị dưới danh nghĩa cộng sản (OmniStat) hay toàn trị dưới danh nghĩa tư bản
              thị trường (Conglomerate), điểm chung cuối cùng vẫn là sự tước đoạt tự do cá
              nhân. Hai hệ tư tưởng đối đầu nhau trên lý thuyết — nhưng giống nhau ở chính xác
              chỗ họ kiểm soát: con người.
            </p>
          </div>
        </Reveal>

        {/* III — Reflection */}
        <Reveal className="mt-4">
          <ChapterLabel num="III" title="Reflection — thao túng tư tưởng từ bên trong" icon={CpuIcon} />
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            Dự án trọng tâm của phản diện Gabriel Kruger là Reflection — công nghệ gắn chip
              sinh học vào cơ thể người dân. Ban đầu được quảng cáo là ứng dụng hỗ trợ sức khỏe
              và tiện ích số, nhưng mục đích thực sự là:{" "}
              <span className="font-semibold text-foreground">
                theo dõi cảm xúc và suy nghĩ của người dân, điều chỉnh hành vi, triệt tiêu mầm
                mống phản kháng từ trong tư tưởng
              </span>
              .
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
              Đây là ẩn dụ sắc bén cho công cụ kiểm soát tư tưởng và tuyên truyền. Trong các
              chế độ toàn trị, kiểm soát không dừng lại ở hành động bên ngoài — nó hướng tới
              việc &quot;uốn nắn&quot; tư tưởng người dân từ bên trong, khiến họ tự nguyện
              muốn những gì quyền lực muốn. Reflection không cần cấm bạn nghĩ; nó chỉ cần bạn
              không còn nghĩ ra điều gì khác.
            </p>
        </Reveal>

        {/* IV — Đối chiếu đời thực */}
        <Reveal className="mt-4">
          <ChapterLabel num="IV" title="Đối chiếu với đời thực — bốn điểm tương đồng" icon={FlagIcon} />
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
            Gộp cả hai thế giới trong game, ta thấy bốn điểm tương đồng rõ rệt với các mô hình
            quản trị ngoài đời thực — không phải ở hình thức, mà ở cấu trúc đánh đổi:
          </p>
          <Stagger className="mt-2 flex flex-col gap-2">
            <StaggerItem>
              <SplitCard
                game="Cả hai thành phố vận hành theo cùng một giao dịch ngầm: chính quyền cam kết an toàn, trật tự và phồn vinh — tội phạm gần bằng không, kinh tế thịnh vượng, đường phố sạch bóng. Đổi lại, người dân không can thiệp chính trị, không hoài nghi, và giao nộp quyền riêng tư."
                reality="Các thể chế cộng sản (và nhiều nhà nước bán toàn trị) xây dựng tính hợp pháp dựa trên performance legitimacy — 'tính hợp pháp dựa trên hiệu quả phát triển'. Tại Việt Nam, từ Đổi Mới (1986), sự ổn định chính trị được duy trì bằng lời hứa tăng trưởng kinh tế và cải thiện đời sống vật chất; người dân chấp nhận sự lãnh đạo một đảng duy nhất để đổi lấy ổn định và cơ hội phát triển kinh tế cá nhân."
              />
            </StaggerItem>
            <StaggerItem>
              <SplitCard
                game="The Grid (Catalyst) ghi nhận mọi dữ liệu của công dân; Project Icarus (ME1) triệt hạ các kênh thông tin độc lập. Runner bị gán nhãn tội phạm chỉ vì từ chối kết nối — vì một kênh thông tin nằm ngoài tầm kiểm soát, tự nó đã là mối đe dọa."
                reality="Trung Quốc là ví dụ điển hình nhất: Great Firewall, hệ thống tín dụng xã hội (Social Credit) và mạng camera AI nhận diện khuôn mặt. Tại Việt Nam: Luật An ninh mạng (2018) buộc công ty công nghệ lưu trữ dữ liệu người dùng trong nước; báo chí và mạng xã hội (Facebook, YouTube, TikTok) bị giám sát chặt; các lực lượng chuyên trách như 'Lực lượng 47' định hướng dư luận và phản bác quan điểm trái chiều — xuất phát từ tư duy: hỗn loạn thông tin sẽ dẫn đến mất ổn định chính trị."
              />
            </StaggerItem>
            <StaggerItem>
              <SplitCard
                game="Vẻ đẹp trắng tinh, kính tráng lệ là công cụ tuyên truyền mạnh nhất cho sự thành công của chế độ — trong khi những mảng tối công nghiệp và tầng lớp lao động bị giấu bên dưới bề mặt hoàn hảo, đúng như nghĩa đen của cái tên Glass."
                reality="Sự bùng nổ các khu đô thị đắt đỏ (Vinhomes), tòa nhà chọc trời (Landmark 81, Bitexco) được truyền thông nhà nước dùng làm minh chứng cho sự 'quang vinh' và con đường đi lên đúng đắn. Đằng sau vẻ hào nhoáng là tranh chấp đất đai, khoảng cách giàu nghèo, ô nhiễm môi trường — những mảng tối tương tự bên dưới các tòa kính của Mirror's Edge."
              />
            </StaggerItem>
            <StaggerItem>
              <SplitCard
                game="Runner không phải những kẻ khủng bố muốn lật đổ chính quyền bằng bạo lực — họ chỉ muốn duy trì sự trung lập và tự do lưu chuyển thông tin. Nhưng chính quyền vẫn gán nhãn họ là mối đe dọa an ninh."
                reality="Trong các thể chế toàn trị hoặc đơn đảng, nhà báo độc lập, cá nhân phản biện và tổ chức xã hội dân sự (NGO) cố gắng cung cấp góc nhìn khách quan thường bị coi là 'lực lượng thù địch' hay 'diễn biến hòa bình'. Họ là những 'runner' đời thực: nỗ lực tìm không gian cho sự thật và tư duy độc lập trong một môi trường bị kiểm soát chặt chẽ."
              />
            </StaggerItem>
          </Stagger>
        </Reveal>

        {/* V — Bất tuân dân sự */}
        <Reveal className="mt-4">
          <ChapterLabel num="V" title="Bài học cuộc sống & triết lý bất tuân dân sự" icon={CompassIcon} />
          <div className="mt-2 flex flex-col gap-2">
            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <HandshakeIcon className="size-3.5" />
                </span>
                1. Cái giá của tự do vs. sự an toàn giả tạo
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Cư dân Glass sống trong sự an toàn ngăn nắp — nhưng thực chất họ chỉ là những
                &quot;nô lệ tự do&quot; (comfortable slaves). Bài học:{" "}
                <span className="font-semibold text-foreground">
                  sự thoải mái về vật chất không thể thay thế cho tự do nhân phẩm
                </span>
                . Một xã hội phát triển thực sự không chỉ đo bằng thu nhập bình quân hay chiều
                cao tòa nhà, mà bằng tự do tư duy và quyền được sống đúng với bản sắc của mỗi
                cá nhân. Tiện nghi là thứ có thể bị thu hồi; nhân phẩm thì không nên bị đem
                ra mặc cả.
              </p>
            </div>

            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <SwordsIcon className="size-3.5" />
                </span>
                2. Hai con đường phản kháng — Faith Connors vs. Rebecca Thane
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Game đặt hai triết lý phản kháng đối đầu nhau:
              </p>
              <Stagger className="mt-2 grid gap-2 sm:grid-cols-2">
                <StaggerItem className="h-full">
                  <div className="flex h-full flex-col gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-400">
                        <FootprintsIcon className="size-3.5" />
                      </span>
                      <h5 className="text-[12.5px] font-bold">Faith & Runners</h5>
                    </div>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      Phản kháng bằng sự thức tỉnh: bảo vệ sự thật, giữ gìn đạo đức nhân văn,
                      và từ chối trở thành kẻ ác giống chính quyền áp bức. Không đánh đổi mạng
                      người, không dùng phương tiện của kẻ thù.
                    </p>
                  </div>
                </StaggerItem>
                <StaggerItem className="h-full">
                  <div className="flex h-full flex-col gap-2 rounded-xl border border-red-500/25 bg-red-500/5 p-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-500 ring-1 ring-red-500/30">
                        <SkullIcon className="size-3.5" />
                      </span>
                      <h5 className="text-[12.5px] font-bold">Rebecca & Black November</h5>
                    </div>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      Chọn con đường bạo lực cực đoan: sẵn sàng khủng bố và hy sinh cả người
                      dân lành để đập tan KrugerSec. Mục tiêu giống nhau — nhưng cái giá đo
                      bằng máu của chính những người cần được giải phóng.
                    </p>
                  </div>
                </StaggerItem>
              </Stagger>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                <span className="font-semibold text-red-500">Bài học:</span> khi chống lại một
                chế độ độc tài, ranh giới giữa &quot;người giải phóng&quot; và &quot;kẻ tàn bạo
                mới&quot; rất mong manh. Nếu phản kháng bằng lòng căm thù và bạo lực mù quáng,
                ta chỉ tạo ra một phiên bản áp bức mới — như OmniStat từng thay thế chế độ cũ,
                hay như Black November có thể trở thành KrugerSec thứ hai nếu thắng.
              </p>
            </div>

            <div className="rounded-xl border border-border/40 bg-background/40 p-3">
              <h4 className="flex items-center gap-2 text-[13px] font-bold">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25">
                  <BrainIcon className="size-3.5" />
                </span>
                3. Vượt qua sự vô cảm xã hội (political apathy)
              </h4>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Đa số dân chúng Glass biết hệ thống có vấn đề, nhưng họ chọn im lặng — vì sợ
                mất tiện nghi, vì sợ bị trừng phạt, vì tin rằng một người không đổi được gì.
                Sự im lặng đó chính là thứ khiến hệ thống bền vững: nó không cần bạn yêu nó,
                chỉ cần bạn không phản đối nó. Bài học:{" "}
                <span className="font-semibold text-foreground">
                  vô cảm chính trị là mảnh đất màu mỡ nhất cho mọi chế độ toàn trị
                </span>
                . Giữ một tư duy phản biện, không dễ dàng tin vào khẩu hiệu tuyên truyền —
                chính là bước đầu tiên để bảo vệ bản thân và xã hội.
              </p>
            </div>
          </div>
        </Reveal>

        {/* VI — Kết luận chung */}
        <Reveal className="mt-4">
          <ChapterLabel num="VI" title="Kết luận — lời cảnh báo mang tính thời đại" icon={ZapIcon} />
          <div className="mt-2 flex flex-col gap-2">
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Cả hai trò chơi — dù kể về âm mưu chính trị (ME1) hay đế chế tập đoàn (Catalyst) —
              đều gửi cùng một lời cảnh báo:{" "}
              <span className="font-semibold text-foreground">
                thể chế kiểm soát, dù khoác áo xã hội chủ nghĩa (OmniStat) hay tư bản hiện đại
                (Conglomerate), dù xây trên sợ hãi hay trên tiện nghi, đều thu tóm quyền lực
                bằng cách kiểm soát thông tin và triệt tiêu tư duy độc lập
              </span>
              .
            </p>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">
              Và lời cảnh báo về <span className="font-semibold text-foreground">sự êm đềm độc hại</span>:
              một xã hội không có tiếng nói phản biện có thể rất sạch sẽ và an toàn — nhưng đó
              là sự sạch sẽ của một phòng thí nghiệm bị kiểm soát. Với bối cảnh Việt Nam, câu
              hỏi đặt ra là sự đánh đổi giữa ổn định hình thức và tự do thực chất — nguy cơ của
              một &quot;xã hội thủy tinh&quot;:{" "}
              <span className="font-semibold text-foreground">
                trong suốt với chính quyền, nhưng mù mịt với người dân
              </span>
              .
            </p>
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3.5">
              <blockquote className="text-[13.5px] font-semibold italic leading-relaxed text-foreground/95">
                &ldquo;Tự do không chỉ là quyền được đi lại — quan trọng hơn, nó là quyền được
                tiếp cận thông tin trung thực và quyền được bất đồng. Sống trong bất kỳ thể
                chế nào, duy trì một tinh thần phản biện và góc nhìn độc lập — như hành động
                leo lên tầng mái của các Runner — là cách duy nhất để con người không bị biến
                thành một cỗ máy tiệm tiến trong hệ thống kiểm soát.&rdquo;
              </blockquote>
            </div>
            <Stagger className="grid gap-1.5 sm:grid-cols-3">
              {[
                { icon: EyeIcon, label: "Nhận thức", body: "Thấy được bức tường trước khi chạm vào nó." },
                { icon: FootprintsIcon, label: "Hành động", body: "Tự do là năng lực, không phải giấy phép." },
                { icon: HeartHandshakeIcon, label: "Kiên định", body: "Không trở thành kẻ ác khi chống lại kẻ ác." },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <StaggerItem key={t.label}>
                    <div className="h-full rounded-xl border border-border/40 bg-background/40 p-3 text-center transition-colors duration-300 hover:border-red-500/30">
                      <Icon className="mx-auto size-4 text-red-500" />
                      <h5 className="mt-1 text-[11.5px] font-bold">{t.label}</h5>
                      <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{t.body}</p>
                    </div>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
          Hai bài luận dựa trên nội dung lore của game (White City, Project Icarus, OmniStat,
          Conglomerate, Reflection, hệ thống caste) và phân tích đối chiếu do người dùng soạn —
          quan điểm phản ánh góc nhìn cá nhân về chính thể, không phải tuyên bố chính thức của
          nhà phát triển.
        </Reveal>
      </section>

      {/* ---------------- Life lessons ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="bai-hoc"
          icon={LightbulbIcon}
          kicker="Ứng dụng đời thực"
          title="Mười bài học cuộc sống từ hai cuộc chạy"
          lead="Dưới lớp vỏ game hành động, Mirror's Edge là một cuốn sách self-help viết bằng ngôn ngữ của cơ thể: giữ đà, đọc không gian, đứng dậy sau cú ngã, và không bao giờ giao phó quyền định nghĩa mình cho hệ thống."
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2">
          {LESSONS.map((lesson, i) => {
            const Icon = lesson.icon;
            return (
              <StaggerItem key={lesson.title} className="h-full">
                <div className="group flex h-full flex-col gap-2 rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500 ring-1 ring-red-500/25 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-red-500/80">
                        Bài học {String(i + 1).padStart(2, "0")}
                      </div>
                      <h4 className="text-[13px] font-bold">{lesson.title}</h4>
                    </div>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                    {lesson.body}
                  </p>
                  {lesson.quote ? (
                    <blockquote className="border-l-2 border-red-500/50 pl-2.5 text-[12px] italic leading-relaxed text-foreground/85">
                      &ldquo;{lesson.quote}&rdquo;
                    </blockquote>
                  ) : null}
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------------- Characters ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="nhan-vat"
          icon={UsersIcon}
          kicker="Bản đồ nhân vật"
          title="Ai đứng về phía ai — và vì sao"
          lead="Ba nhóm ở mỗi phần: đồng minh (emerald) — người chọn tự do cùng bạn; phản bội (đỏ) — người bán tự do lấy lợi ích; hệ thống (xám) — cỗ máy nuốt người. Phía dưới là hồ sơ sâu của những nhân vật định hình câu chuyện."
        />
        <div className="mt-1 flex flex-wrap items-center gap-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-500" /> Đồng minh
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-red-500" /> Phản bội / đối lập
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-muted-foreground/40" /> Hệ thống
          </span>
        </div>
        <Stagger className="mt-3 grid gap-2 lg:grid-cols-2">
          {CHARACTER_GROUPS.map((game) => (
            <StaggerItem key={game.key} className="h-full">
              <div className="h-full rounded-xl border border-border/40 bg-background/40 p-3">
                <div className="mb-2.5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                  <h4 className="text-[13px] font-bold">{game.title}</h4>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    {game.subtitle}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["allies", game.allies, "border-emerald-500/25 text-emerald-600 dark:text-emerald-400"],
                      ["betrayers", game.betrayers, "border-red-500/25 text-red-500"],
                      ["system", game.system, "border-border/40 text-muted-foreground"],
                    ] as const
                  ).map(([key, chars, cls]) => (
                    <div key={key} className="flex flex-col gap-1">
                      {chars.map((c) => (
                        <div
                          key={c.name}
                          className={cn(
                            "flex flex-col gap-0.5 rounded-lg border bg-background/50 p-2 transition-colors duration-300 hover:bg-background/80",
                            cls,
                          )}
                        >
                          <span className="text-[11px] font-bold leading-tight">{c.name}</span>
                          <span className="text-[10px] leading-snug opacity-80">{c.role}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        {/* Deep dives */}
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {DEEP_DIVES.map((group) => (
            <Reveal key={group.game}>
              <div className="h-full rounded-xl border border-border/40 bg-background/40 p-3">
                <h4 className="mb-2 text-[13px] font-bold text-red-500">{group.game}</h4>
                <div className="flex flex-col gap-2">
                  {group.characters.map((c) => (
                    <details
                      key={c.name}
                      className="group rounded-lg border border-border/40 bg-background/50 transition-colors duration-300 open:border-red-500/30"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[12px] font-bold transition-colors hover:text-red-500 [&::-webkit-details-marker]:hidden">
                        <span>
                          {c.name}{" "}
                          <span className="ml-1 font-medium text-muted-foreground">
                            · {c.role}
                          </span>
                        </span>
                        <motion.span
                          className="text-red-500/70"
                          initial={false}
                          animate={{ rotate: 0 }}
                        >
                          <svg viewBox="0 0 12 12" className="size-3 transition-transform duration-300 group-open:rotate-180" aria-hidden>
                            <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </motion.span>
                      </summary>
                      <p className="px-3 pb-3 text-[12px] leading-relaxed text-muted-foreground">
                        {c.body}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- Comparison ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="so-sanh"
          icon={SwordsIcon}
          kicker="Đối chiếu"
          title="So sánh hai phần"
          lead="Hai trò chơi cùng một linh hồn nhưng hai cấu trúc khác hẳn — một bên tuyến tính và gọn, một bên mở và phô trương. Bảng dưới đây đặt chúng cạnh nhau."
        />
        <Reveal className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b glass-hairline">
                <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Khía cạnh
                </th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-red-500">
                  Mirror's Edge (2008)
                </th>
                <th className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-red-500/70">
                  Catalyst (2016)
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr
                  key={row.aspect}
                  className="border-b border-border/30 transition-colors duration-200 hover:bg-background/60"
                >
                  <td className="px-3 py-2.5 align-top text-[12px] font-bold">
                    {row.aspect}
                  </td>
                  <td className="px-3 py-2.5 align-top text-[12px] leading-relaxed text-muted-foreground">
                    {row.me1}
                  </td>
                  <td className="px-3 py-2.5 align-top text-[12px] leading-relaxed text-muted-foreground">
                    {row.catalyst}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
        <Reveal delay={0.1} className="mt-3 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-[12.5px] leading-relaxed text-muted-foreground">
          <span className="font-semibold text-red-500">Đọc nhanh:</span> ME1 là một bài
          luận ngắn gọn, sắc bén — câu chuyện điều tra vừa đủ cho một hành trình chuyển
          động thuần khiết. Catalyst là một tiểu thuyết đồ sộ hơn nhưng loãng hơn: thế
          giới rộng gấp mười, câu chuyện mỏng hơn — một phép ẩn dụ không tồi cho chính
          chủ đề của nó: quy mô không phải là tự do.
        </Reveal>
      </section>

      {/* ---------------- Legacy ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="di-san"
          icon={LandmarkIcon}
          kicker="Ảnh hưởng"
          title="Di sản của series"
          lead="Mirror's Edge không chỉ là hai trò chơi — nó là một cách nghĩ về việc game có thể kể chuyện. Di sản đó sống trong thể loại, trong âm nhạc, trong cộng đồng và trong các lớp học game design."
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2">
          {LEGACY.map((l) => {
            const Icon = l.icon;
            return (
              <StaggerItem key={l.title} className="h-full">
                <div className="group h-full rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                  <h4 className="flex items-center gap-2 text-[13px] font-bold">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-500 ring-1 ring-red-500/25 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="size-3.5" />
                    </span>
                    {l.title}
                  </h4>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    {l.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------------- Glossary ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="thuat-ngu"
          icon={BookIcon}
          kicker="Từ điển thế giới"
          title="Thuật ngữ của hai thành phố"
          lead="18 thuật ngữ cần biết để đọc Mirror's Edge như một người trong cuộc — từ nghề runner đến hệ thống đẳng cấp của Glass."
        />
        <Stagger className="mt-4 grid gap-1.5 sm:grid-cols-2">
          {GLOSSARY.map((g) => (
            <StaggerItem key={g.term}>
              <div className="group rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:border-red-500/30 hover:bg-background/70">
                <h4 className="text-[12px] font-black uppercase tracking-wider text-red-500">
                  {g.term}
                </h4>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  {g.def}
                </p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ---------------- Quotes ---------------- */}
      <section className="glass-surface rounded-2xl p-3 sm:p-4">
        <SectionTitle
          id="trich-dan"
          icon={QuoteIcon}
          kicker="Ghi nhớ"
          title="Trích dẫn đáng nhớ"
        />
        <Stagger className="mt-4 grid gap-2 sm:grid-cols-2">
          {QUOTES.map((q) => (
            <StaggerItem key={q.text} className="h-full">
              <figure className="flex h-full flex-col justify-between gap-2 rounded-xl border border-border/40 bg-background/40 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-red-500/30 hover:shadow-lg hover:shadow-red-500/5">
                <blockquote className="text-[13px] font-medium italic leading-relaxed text-foreground/90">
                  &ldquo;{q.text}&rdquo;
                </blockquote>
                <figcaption className="flex items-center justify-between gap-2 text-[10.5px] text-muted-foreground">
                  <span>{q.source}</span>
                  <span className="shrink-0 rounded-full border border-red-500/25 bg-red-500/5 px-2 py-0.5 font-semibold text-red-500">
                    {q.game}
                  </span>
                </figcaption>
              </figure>
            </StaggerItem>
          ))}
        </Stagger>
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
          Nguồn tham khảo: Wikipedia, TV Tropes, EA, Ars Technica, Jump Dash Roll,
          ThatFilmAndGameBlog, What Rots Your Brain, Chronic Chronicler, Solar Fields. Các
          phần "ẩn dụ" và "bài học" là góc nhìn tổng hợp, không phải tuyên bố chính thức
          của nhà phát triển.
        </p>
      </section>

      {/* ---------------- Footer CTA ---------------- */}
      <section className="relative overflow-hidden rounded-2xl border border-red-500/20 glass-elevated p-4">
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={reduce ? undefined : { opacity: [0, 0.4, 0.2] }}
          transition={{ duration: 6, repeat: Infinity, repeatType: "reverse" }}
          className="absolute -right-16 -top-16 size-48 rounded-full bg-red-500/10 blur-3xl"
        />
        <Reveal className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold">
              <FootprintsIcon className="mr-1.5 inline size-4 text-red-500" />
              Đừng dừng lại
            </h3>
            <p className="mt-0.5 w-full text-[12.5px] leading-relaxed text-muted-foreground text-pretty">
              Cả hai trò chơi đều kết thúc bằng cùng một hình ảnh: Faith vẫn đang chạy. Vì tự do
              không phải đích đến — nó là cách bạn di chuyển giữa những mái nhà của cuộc đời
              mình. Giữ đà. Đọc không gian. Và luôn nhìn thấy con đường đỏ.
            </p>
          </div>
          <a
            href="#me1"
            className="shrink-0 rounded-xl bg-red-500/15 px-3.5 py-2 text-xs font-bold text-red-500 ring-1 ring-red-500/30 transition-all duration-300 hover:-translate-y-0.5 hover:bg-red-500/25 hover:shadow-lg hover:shadow-red-500/10"
          >
            Đọc lại từ đầu ↑
          </a>
        </Reveal>
      </section>
    </div>
  );
}
