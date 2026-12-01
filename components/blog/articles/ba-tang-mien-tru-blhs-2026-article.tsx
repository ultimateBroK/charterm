"use client";

import { useState } from "react";
import {
  AlertTriangleIcon,
  BookOpenIcon,
  ClockIcon,
  CoinsIcon,
  EyeIcon,
  FileCheckIcon,
  FileTextIcon,
  GavelIcon,
  LockIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleEpigraph,
  ArticleImage,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Progress } from "@/components/panelui/progress";
import { Table } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "bon-van-ban-mot-goi",
    label: "Bốn văn bản, một gói tái bảo hiểm hậu “đốt lò”",
    icon: SparklesIcon,
    cat: "Bối cảnh quyền lực",
  },
  {
    id: "ba-che-dinh-phap-ly",
    label: "Ba chế định, ba số phận pháp lý khác nhau",
    icon: ScaleIcon,
    cat: "Kỹ thuật pháp lý",
  },
  {
    id: "loai-tru-dieu-26a",
    label: "Tầng 1 — Loại trừ TNHS: Tấm khiên Điều 26a cho “thanh bảo kiếm”",
    icon: ShieldCheckIcon,
    cat: "Tầng miễn trừ I",
  },
  {
    id: "tam-hoan-nghi-quyet-37",
    label: "Tầng 2 — Tạm hoãn truy cứu: Cứu dự án và hành lang hồi tố Nghị quyết 37",
    icon: ClockIcon,
    cat: "Tầng miễn trừ II",
  },
  {
    id: "mien-trach-nhiem-va-ky-luat",
    label: "Cửa ra tuyệt đối: Miễn trước khởi tố và Miễn kỷ luật Đảng – Nhà nước",
    icon: FileCheckIcon,
    cat: "Tầng miễn trừ II",
  },
  {
    id: "quyen-loi-vat-chat-tang-ba",
    label: "Tầng 3 — Quyền lợi vật chất: Kinh tế chính trị của lá chắn chế độ",
    icon: CoinsIcon,
    cat: "Tầng miễn trừ III",
  },
  {
    id: "cai-khong-doi",
    label: "Cái không đổi — và những vòng siết mới",
    icon: LockIcon,
    cat: "Hai đường ray",
  },
  {
    id: "ai-kiem-soat-cua-mien-tru",
    label: "Ai kiểm soát cửa miễn trừ? Từ tòa án công khai vào kỷ luật nội bộ",
    icon: EyeIcon,
    cat: "Cơ chế trọng tài",
  },
  {
    id: "doc-thang-ba-cau",
    label: "Đọc thẳng, ba kết luận cốt lõi",
    icon: GavelIcon,
    cat: "Tổng kết",
  },
  {
    id: "nguon-va-ghi-chu",
    label: "Nguồn tư liệu & Ghi chú bất định",
    icon: BookOpenIcon,
    cat: "Tài liệu đối chiếu",
  },
];

/* ------------------------------------------------------------------ */
/* Data tables & interactive datasets                                 */
/* ------------------------------------------------------------------ */

const KPI_CARDS = [
  {
    value: "463 / 472",
    label: "Phiếu thuận thông qua BLHS tại Quốc hội khóa XVI (92,79%)",
  },
  {
    value: "417",
    label: "Điều trong Bộ luật Hình sự mới (tăng từ 415 điều dự thảo)",
  },
  {
    value: "2 + 1 năm",
    label: "Thời hạn tạm hoãn truy cứu, gia hạn một lần tối đa 12 tháng",
  },
  {
    value: "45 %",
    label: "Phụ cấp đặc thù cao nhất trong 23 nhóm CAND (NĐ 370/2026)",
  },
  {
    value: "0",
    label: "Điều luật loại trừ trách nhiệm tương đương cho công dân thường",
  },
];

const FOUR_DOCUMENTS = [
  {
    name: "Bộ luật Hình sự (sửa đổi)",
    code: "Luật khóa XVI",
    passed: "20/11/2026 · 463/472",
    effective: "01/03/2027",
    summary:
      "417 điều; thêm điều loại trừ TNHS cho lực lượng vũ trang (Điều 26a dự thảo); bổ sung cơ chế tạm hoãn truy cứu, miễn ở giai đoạn nguồn tin và mặc cả nhận tội.",
  },
  {
    name: "Nghị quyết cơ chế đặc thù",
    code: "37/2026/QH16",
    passed: "24/08/2026",
    effective: "01/09/2026 · 3 năm",
    summary:
      "Không truy cứu, loại trừ, tạm hoãn, miễn TNHS; cho phép hồi tố cả người đã có bản án hoặc đã chấp hành xong; miễn kỷ luật hành chính/Đảng cho cán bộ đủ điều kiện.",
  },
  {
    name: "Phụ cấp đặc thù Công an",
    code: "370/2026/NĐ-CP",
    passed: "25/09/2026",
    effective: "01/12/2026",
    summary:
      "Chia 23 nhóm đối tượng trong lực lượng Công an nhân dân theo mức độ rủi ro và cường độ nhiệm vụ, hưởng phụ cấp đặc thù từ 15 % đến 45 %.",
  },
  {
    name: "Trợ cấp hưu trước tuổi, xuất ngũ",
    code: "426/2026/NĐ-CP",
    passed: "30/11/2026",
    effective: "Đang cập nhật",
    summary:
      "Nâng mức trợ cấp nghỉ hưu trước hạn tuổi từ 3 lên 5 tháng lương mỗi năm nghỉ sớm; xuất ngũ từ 1 lên 1,5 tháng/năm; cộng 3 tháng lương tạo việc làm.",
  },
];

const THREE_CONCEPTS = [
  {
    regime: "Loại trừ trách nhiệm hình sự",
    isCrime: "Không phải là tội phạm",
    consequence:
      "Không khởi tố vụ án/bị can, không bị coi là có tội, không phát sinh án tích; nạn nhân chỉ còn cửa đòi bồi thường dân sự.",
    decider: "Cơ quan điều tra, Viện kiểm sát, Tòa án (thực tế: bộ máy nội bộ ngành)",
    tone: "destructive" as const,
  },
  {
    regime: "Tạm hoãn truy cứu (tạm đình chỉ có điều kiện)",
    isCrime: "Có dấu hiệu tội phạm",
    consequence:
      "Tạm dừng tố tụng tối đa 2 năm (+1 năm gia hạn); thời hiệu truy cứu bị treo suốt thời gian này. Khắc phục đủ thì thoát.",
    decider: "Cơ quan tiến hành tố tụng",
    tone: "warning" as const,
  },
  {
    regime: "Miễn trách nhiệm hình sự",
    isCrime: "Có tội và có căn cứ miễn",
    consequence:
      "Không bị truy cứu hoặc đình chỉ, không chịu hình phạt; có thể miễn ngay từ giai đoạn giải quyết nguồn tin, kèm miễn kỷ luật theo NQ 37.",
    decider: "Cơ quan tiến hành tố tụng",
    tone: "info" as const,
  },
];

const PROTECTION_TIERS = [
  {
    tier: "01",
    who: "Công dân thường",
    shield: "Điều 20–25 BLHS",
    badge: "Không có lá chắn đặc thù",
    badgeVariant: "secondary" as const,
    summary:
      "Tuân thủ đúng quy trình kỹ thuật hay quy tắc nghề nghiệp nhưng vẫn để xảy ra thiệt hại chết người hoặc tài sản lớn vẫn phải đứng trước vành móng ngựa.",
    reality:
      "Điều 16 Hiến pháp tuyên bố mọi công dân bình đẳng trước pháp luật. Nhưng khi không có một điều khoản tương đương Điều 26a cho khu vực dân sự, gánh nặng chứng minh vô ý hay bất khả kháng hoàn toàn đè lên cá nhân trước cơ quan công tố nhà nước.",
  },
  {
    tier: "02",
    who: "Cán bộ quản lý & Doanh nghiệp dự án",
    shield: "Điều 25 + Nghị quyết 37/2026/QH16",
    badge: "Van xả có điều kiện",
    badgeVariant: "warning" as const,
    summary:
      "Được loại trừ rủi ro trong thử nghiệm có kiểm soát (sandbox) hoặc được tạm hoãn 2+1 năm đối với tội kinh tế (Chương XVIII) nếu chứng minh không tham nhũng và vì lợi ích chung.",
    reality:
      "Đây là chiếc phao cứu sinh cho tầng lớp chủ tịch tỉnh, giám đốc sở, lãnh đạo tập đoàn nhà nước và doanh nghiệp sân sau bị tê liệt bởi chiến dịch chống tham nhũng trước đó. Miễn là dự án còn phương án khắc phục, hồ sơ hình sự được treo lên giá.",
  },
  {
    tier: "03",
    who: "Lực lượng vũ trang (Công an, Quân đội)",
    shield: "Điều 26a + Điều 26 BLHS",
    badge: "Khiên kép: Mệnh lệnh + Quy trình",
    badgeVariant: "destructive" as const,
    summary:
      "Thi hành nhiệm vụ quốc phòng, an ninh, phòng chống tội phạm mà gây thiệt hại: không phải là tội phạm nếu “đã thực hiện đầy đủ quy định của pháp luật”.",
    reality:
      "Kết hợp với Điều 26 (thi hành mệnh lệnh của người chỉ huy), lực lượng cầm súng được đặt sau hai lớp áo giáp: làm đúng quy trình thì vô tội, làm theo mệnh lệnh cấp trên cũng được che chắn. Trọng tài xác định “đúng quy trình” lại chính là cơ quan chủ quản của họ.",
  },
];

const SUSPENSION_TIMELINE = [
  {
    step: "Ngày 01",
    phase: "Có dấu hiệu tội phạm",
    window: "Khởi phát thủ tục",
    detail:
      "Cơ quan điều tra xác định hành vi thuộc Chương XVIII (các tội xâm phạm trật tự quản lý kinh tế) và hội đủ ba điều kiện cùng lúc: gây thiệt hại kinh tế nhưng vì mục đích phát triển kinh tế – xã hội, quốc phòng, an ninh; không có yếu tố tham nhũng; dự án chưa hoàn thành, hậu quả do nguyên nhân khách quan và còn phương án khả thi khắc phục. Từ đó ra quyết định tạm đình chỉ giải quyết nguồn tin, tạm đình chỉ điều tra hoặc hoãn phiên tòa.",
  },
  {
    step: "Năm 0–2",
    phase: "Thời gian khắc phục",
    window: "Treo thời hiệu truy cứu",
    detail:
      "Tổ chức, cá nhân ký cam kết khắc phục hậu quả và tiến độ dự án; cơ quan tố tụng phối hợp với chính quyền, bộ ngành giám sát tiến độ thực hiện. Điểm kỹ thuật then chốt: toàn bộ khoảng thời gian 2 năm này không tính vào thời hiệu truy cứu trách nhiệm hình sự, nghĩa là chiếc đồng hồ pháp lý bị đóng băng hoàn toàn.",
  },
  {
    step: "Năm 2–3",
    phase: "Gia hạn một lần",
    window: "Tối đa thêm 12 tháng",
    detail:
      "Nếu dự án lớn hoặc vướng thủ tục giải ngân, cơ quan có thẩm quyền được gia hạn một lần tối đa 12 tháng. Hết ngưỡng 3 năm mà không khắc phục được theo cam kết thì quyết định tạm đình chỉ bị hủy, guồng máy tố tụng mở lại từ điểm đã dừng.",
  },
  {
    step: "Sau đó",
    phase: "Cửa ra hoặc cửa vào",
    window: "Miễn toàn phần / Giảm nhẹ",
    detail:
      "Khắc phục xong toàn bộ hậu quả và tạo ra hiệu quả kinh tế – xã hội thực tế thì được giữ ở trạng thái không khởi tố, đình chỉ vụ án, hoặc miễn TNHS — đồng nghĩa theo Điều 9 Nghị quyết 37 là miễn luôn kỷ luật. Nếu chỉ khắc phục một phần, tỷ lệ khắc phục được quy đổi thành tình tiết giảm nhẹ khi xét xử.",
  },
];

const ALLOWANCE_BARS = [
  {
    group: "Cứu nạn, cứu hộ ở nước ngoài",
    pct: 45,
    note: "Khắc phục thiên tai, tìm kiếm cứu nạn quốc tế",
  },
  {
    group: "Cảnh sát PCCC & Cứu nạn cứu hộ",
    pct: 40,
    note: "Lực lượng trực tiếp tại hiện trường",
  },
  {
    group: "An ninh mạng & Tội phạm công nghệ cao",
    pct: 35,
    note: "Đấu tranh chuyên trách trên không gian số",
  },
  {
    group: "Cảnh sát phản ứng nhanh 113",
    pct: 25,
    note: "Lực lượng trực chiến cơ động",
  },
  {
    group: "Công an cấp xã",
    pct: 25,
    note: "Mức trần tối đa cho lực lượng cắm chốt cơ sở",
  },
  {
    group: "Cảnh sát trật tự",
    pct: 20,
    note: "Lực lượng giữ gìn trật tự công cộng",
  },
];

const MATERIAL_BENEFITS = [
  {
    benefit: "Lương cơ sở từ 01/07/2026",
    rate: "2.530.000 đồng/tháng, tăng 8 %",
    basis: "Nghị định điều chỉnh lương cơ sở",
  },
  {
    benefit: "Trợ cấp nghỉ hưu trước hạn tuổi",
    rate: "5 tháng lương mỗi năm nghỉ sớm (trước đây là 3)",
    basis: "Nghị định 426/2026/NĐ-CP",
  },
  {
    benefit: "Trợ cấp xuất ngũ",
    rate: "1,5 tháng lương mỗi năm công tác (trước đây là 1)",
    basis: "Nghị định 426/2026/NĐ-CP",
  },
  {
    benefit: "Trợ cấp tạo việc làm khi ra quân",
    rate: "3 tháng lương, mức cố định",
    basis: "Nghị định 426/2026/NĐ-CP",
  },
  {
    benefit: "Nghỉ dưỡng hằng năm theo cấp bậc",
    rate: "Phiếu mời 1–4 năm/lần, chăm sóc bệnh hiểm nghèo, hỗ trợ tang lễ",
    basis: "Nghị định 400/2026/NĐ-CP (hiệu lực 01/01/2027)",
  },
  {
    benefit: "Phụ cấp đặc thù trong Quân đội",
    rate: "Tới 100 % đối với một số nhiệm vụ đặc thù",
    basis: "Nghị định 281/2025/NĐ-CP",
  },
];

const UNCHANGED_ITEMS = [
  {
    id: "tu-hinh",
    tag: "Răn đe tối thượng",
    title: "Giữ án tử hình ở 4 tội danh cốt lõi",
    detail:
      "Báo chí truyền thông nhấn mạnh việc bỏ án tử hình ở 6 tội danh kinh tế – hành chính để tạo thiện cảm quốc tế và mở đường cho doanh nhân. Nhưng 4 tội danh sinh tử vẫn giữ nguyên án tử, đứng đầu là Tội phản bội Tổ quốc và Tội khủng bố. Quyền sinh sát đối với an ninh chính trị của chế độ không hề được nới.",
  },
  {
    id: "dieu-113-299",
    tag: "Tái cấu trúc kỹ thuật",
    title: "Gộp Điều 113 vào Điều 299 nhưng thêm tình tiết tăng nặng chính trị",
    detail:
      "Điều 113 (“khủng bố nhằm chống chính quyền nhân dân”) được gộp vào Điều 299 (“khủng bố”), thoạt nhìn tưởng là giản lược tội danh chính trị. Thực chất, luật bổ sung tình tiết tăng nặng định khung là “phạm tội nhằm chống chính quyền nhân dân”. Khung hình phạt cho hành vi mang động cơ chính trị không hề hạ — nó chỉ được đóng gói gọn hơn về mặt kỹ thuật lập pháp.",
  },
  {
    id: "nhom-to-chuc",
    tag: "Công cụ kiểm soát xã hội",
    title: "Thêm tội “thành lập hoặc tham gia nhóm tội phạm có tổ chức”",
    detail:
      "Cùng với việc đưa ra định nghĩa pháp lý về “nhóm tội phạm có tổ chức”, bộ luật tạo thêm một chiếc lưới cực rộng. Trên giấy, điều luật nhắm vào băng nhóm xã hội đen hay đường dây lừa đảo xuyên biên giới; trong thực tế thực thi của một nhà nước đơn đảng, khái niệm “tập thể có tổ chức” luôn dễ dàng mở rộng sang các hội nhóm dân sự độc lập hoặc nhóm bất đồng chính kiến.",
  },
  {
    id: "toi-danh-moi",
    tag: "Mở rộng mặt trận số",
    title: "Tăng nặng “bỏ trốn, truy nã” và loạt tội danh thời đại số",
    detail:
      "Bổ sung tình tiết tăng nặng đối với người bỏ trốn và đã có quyết định truy nã (đánh thẳng vào những người ra nước ngoài trước khi bị khởi tố), đồng thời bổ sung các tội danh mới: xâm phạm dữ liệu cá nhân, cản trở hoạt động bảo vệ dữ liệu cá nhân, vi phạm quy định về tài sản mã hóa, phổ biến và tài trợ vũ khí hủy diệt hàng loạt.",
  },
  {
    id: "mac-ca-nhan-toi",
    tag: "Áp lực tố tụng",
    title: "Cơ chế “tự nguyện nhận tội, chấp nhận hình phạt”",
    detail:
      "Cho phép tòa án tuyên án dưới mức thấp nhất của khung hình phạt và mở đường cho thủ tục rút gọn — mô phỏng cơ chế mặc cả nhận tội (plea bargaining) của Mỹ. Trong một nền tư pháp có bồi thẩm đoàn độc lập và luật sư ngang quyền công tố, đây là công cụ giảm tải án. Trong hệ thống án bỏ túi, nơi tỷ lệ kết tội gần tuyệt đối, nó biến thành đòn tâm lý ép bị can nhận tội sớm để đổi lấy lời hứa nhẹ án.",
  },
];

const SOURCES = [
  {
    source: "Báo điện tử Chính phủ",
    date: "20/11/2026 & 30/11/2026",
    note: "Tin thông qua Bộ luật Hình sự (sửa đổi) tại Quốc hội khóa XVI và toàn văn Nghị định 426/2026/NĐ-CP.",
  },
  {
    source: "Cổng thông tin Bộ Công an",
    date: "18/08/2026",
    note: "Tờ trình bốn vấn đề lớn của dự án Bộ luật Hình sự (sửa đổi) và báo cáo tiếp thu, giải trình.",
  },
  {
    source: "Tạp chí Tòa án nhân dân",
    date: "31/08/2026",
    note: "Phân tích điều kiện không truy cứu, loại trừ, tạm hoãn, miễn trách nhiệm hình sự theo Nghị quyết 37/2026/QH16.",
  },
  {
    source: "Công an tỉnh Khánh Hòa",
    date: "22/11/2026",
    note: "Nội dung các điều khoản loại trừ trách nhiệm hình sự (20a, 25, 26a, 27a) theo bản dự thảo và bài phản bác dư luận.",
  },
  {
    source: "VietnamNet",
    date: "20/08/2026",
    note: "Ghi nhận ý kiến thẩm tra của Ủy ban Pháp luật và Tư pháp, Viện kiểm sát nhân dân tối cao và Văn phòng Chủ tịch nước.",
  },
  {
    source: "Gia đình Mới & LuatVietnam",
    date: "20/11/2026 & 01/12/2026",
    note: "Chi tiết 23 nhóm hưởng phụ cấp đặc thù CAND (Nghị định 370/2026/NĐ-CP) và tóm tắt các điểm mới của luật vừa thông qua.",
  },
];

export function BaTangMienTruBlhs2026Article() {
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [activeStage, setActiveStage] = useState(0);

  const quote26a =
    "Người nào trong lực lượng vũ trang nhân dân khi thực hiện nhiệm vụ quốc phòng, an ninh hoặc phòng, chống tội phạm, nếu đã thực hiện đầy đủ quy định của pháp luật nhưng vẫn gây thiệt hại thì không phải chịu trách nhiệm hình sự.";

  const handleCopy26a = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(quote26a);
      setCopiedQuote(true);
      setTimeout(() => setCopiedQuote(false), 2000);
    }
  };

  const currentStage = SUSPENSION_TIMELINE[activeStage] ?? SUSPENSION_TIMELINE[0]!;

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="red"
      topicLabel="Tư pháp & Thể chế Chính trị"
      readTime="24 phút đọc"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* Epigraph / Opening thesis */}
        <ArticleEpigraph
          kicker="Giải phẫu Bộ luật Hình sự 2026 & Gói chính sách 8 tháng"
          icon={ScaleIcon}
          themeColor="red"
          quote="“Tám tháng, bốn văn bản, một cấu trúc: người trong guồng máy được luật che trước, người ngoài guồng máy bị siết sau. Không có cuộc cải cách tư pháp nào ở đây — chỉ có một hợp đồng tái bảo hiểm để bộ máy dám ký lại và lực lượng cầm súng yên tâm giữ trận địa.”"
          author="Hồ sơ đối chiếu lập pháp · BLHS 2026 · NQ 37/2026/QH16 · NĐ 370 & 426/2026"
          date="Tháng 12, 2026"
        />

        {/* Quick Metadata Chips */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="destructive" size="sm" className="font-mono">
            BLHS (sửa đổi) · 20/11/2026
          </Badge>
          <Badge variant="secondary" size="sm" className="font-mono">
            Hiệu lực 01/03/2027 · 417 điều
          </Badge>
          <Badge variant="warning" size="sm" className="font-mono">
            Nghị quyết 37/2026/QH16
          </Badge>
          <Badge variant="info" size="sm" className="font-mono">
            CAND: Phụ cấp 15–45 %
          </Badge>
        </div>

        {/* 5-Cell KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {KPI_CARDS.map((item) => (
            <Card key={item.value} className="p-4 flex flex-col justify-between gap-2 bg-card/80">
              <div className="font-mono text-xl sm:text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {item.value}
              </div>
              <div className="text-xs leading-snug text-muted-foreground">{item.label}</div>
            </Card>
          ))}
        </div>

        {/* ============================================================ */}
        {/* SECTION 1: BỐN VĂN BẢN, MỘT GÓI                              */}
        {/* ============================================================ */}
        <ArticleSection
          id="bon-van-ban-mot-goi"
          title="Bốn văn bản, một gói tái bảo hiểm hậu “đốt lò”"
          subtitle="Muốn hiểu Bộ luật Hình sự 2026, không thể đọc riêng từng điều luật. Phải đặt bốn văn bản được ráp nối trong tám tháng cạnh nhau trên cùng một mặt bàn."
          icon={SparklesIcon}
        >
          <ArticleParagraph lead>
            Không có cuộc cải cách tư pháp nào ở đây. Có một gói chính sách được lắp ráp gấp gáp trong đúng tám tháng của năm 2026, sau nhiều năm một chiến dịch chống tham nhũng kéo dài đã làm tê liệt đúng tầng cán bộ phải đặt bút ký để nền kinh tế và bộ máy hành chính vận hành. Khi rủi ro ngồi tù cao hơn lợi ích nhiệm kỳ, phản ứng hợp lý nhất của bất kỳ quan chức nào trong một guồng máy đơn đảng là… không ký gì cả. Hồ sơ nằm chờ ở sở, dự án hạ tầng đứng bánh ở tỉnh, giải ngân đầu tư công tắc nghẽn từ trung ương xuống xã.
          </ArticleParagraph>

          <ArticleParagraph>
            Trong một nhà nước cộng sản vận hành theo cơ chế tập trung dân chủ, Đảng nắm quyền lãnh đạo tuyệt đối toàn diện (Điều 4 Hiến pháp), còn bộ máy hành chính và lực lượng vũ trang là hai cánh tay thực thi. Khi chiến dịch “đốt lò” siết quá chặt vào cánh tay hành chính, nó tạo ra một nghịch lý sống còn cho chính quyền: bộ máy càng sợ sai thì tăng trưởng kinh tế càng hụt hơi, mà tăng trưởng chậm lại chính là thứ đe dọa tính chính danh thực dụng của chế độ. Gói chính sách 2026 ra đời để tháo van ở đúng ba chỗ: <strong>tha trách nhiệm pháp lý cho người thi hành công vụ</strong>, <strong>hoãn tố tụng cho người ký duyệt dự án</strong>, và <strong>tăng tiền trực tiếp cho người cầm súng giữ ổn định</strong>.
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="comfortable" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Văn bản</Table.Head>
                  <Table.Head>Số hiệu</Table.Head>
                  <Table.Head>Thông qua</Table.Head>
                  <Table.Head>Hiệu lực</Table.Head>
                  <Table.Head>Trọng tâm trong gói</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {FOUR_DOCUMENTS.map((doc) => (
                  <Table.Row key={doc.code}>
                    <Table.Cell className="font-semibold text-foreground">{doc.name}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{doc.code}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{doc.passed}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{doc.effective}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground min-w-[260px]">{doc.summary}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleCallout
            variant="danger"
            title="Điểm mấu chốt trong tờ trình: Kẻ viết luật cũng là kẻ hưởng lợi lớn nhất"
            icon={ShieldAlertIcon}
          >
            Cơ quan chủ trì soạn thảo dự án Bộ luật Hình sự (sửa đổi) 2026 là <strong>Bộ Công an</strong>; người trực tiếp trình dự luật trước Quốc hội là <strong>Bộ trưởng Bộ Công an</strong>. Cơ quan được hưởng tấm khiên miễn trừ rộng nhất từ Điều 26a cũng chính là cơ quan chấp bút viết ra điều luật đó. Trong bất kỳ hệ thống tam quyền phân lập nào, xung đột lợi ích kiểu “vừa đá bóng vừa thổi còi vừa viết luật chơi” bị chặn từ vòng gửi xe. Ở đây, đó không phải suy đoán chính trị — đó là sự thật ghi thẳng trên tờ trình ngày 18/08/2026.
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 2: BA CHẾ ĐỊNH PHÁP LÝ                               */}
        {/* ============================================================ */}
        <ArticleSection
          id="ba-che-dinh-phap-ly"
          title="Ba chế định, ba số phận pháp lý khác nhau"
          subtitle="Truyền thông phổ thông hay gộp chung các khái niệm này thành “được miễn án”. Về mặt kỹ thuật hình sự, khoảng cách giữa chúng quyết định một người sạch lý lịch hay mang vết."
          icon={ScaleIcon}
        >
          <ArticleParagraph>
            Báo chí trong nước thường dùng lẫn ba thuật ngữ: <em>loại trừ trách nhiệm hình sự</em>, <em>tạm hoãn truy cứu</em> và <em>miễn trách nhiệm hình sự</em>. Với người ngoài ngành, cả ba đều nghe na ná như “không đi tù”. Nhưng trong guồng máy tư pháp và hệ thống hồ sơ cán bộ của Đảng, chúng tạo ra ba số phận hoàn toàn khác nhau — từ việc có được ngồi lại ghế lãnh đạo hay không, đến việc nạn nhân dân sự có còn cửa đòi công lý hình sự hay không.
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="comfortable" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Chế định</Table.Head>
                  <Table.Head>Hành vi có phải tội phạm?</Table.Head>
                  <Table.Head>Hệ quả pháp lý &amp; nhân thân</Table.Head>
                  <Table.Head>Ai nắm quyền quyết định</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {THREE_CONCEPTS.map((row) => (
                  <Table.Row key={row.regime}>
                    <Table.Cell className="font-semibold text-foreground min-w-[180px]">
                      <div className="space-y-1">
                        <span>{row.regime}</span>
                        <div>
                          <Badge variant={row.tone} size="sm">
                            {row.isCrime}
                          </Badge>
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-sm text-foreground/90">{row.isCrime}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground min-w-[260px]">{row.consequence}</Table.Cell>
                    <Table.Cell className="text-xs font-mono text-muted-foreground min-w-[180px]">{row.decider}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleParagraph>
            Điểm cần nhìn thẳng là đường ranh giới quyền lực giữa ba chế định này. Nếu hành vi bị xếp vào <strong>loại trừ trách nhiệm hình sự</strong>, vụ việc chết ngay từ cửa vào: không có tội phạm xảy ra trên giấy tờ, không có bản án, không có bị can. Nếu rơi vào <strong>tạm hoãn truy cứu</strong>, thanh gươm pháp lý vẫn treo trên đầu nhưng bị buộc chặt bằng dây thời gian tối đa 3 năm để “lấy công chuộc tội” bằng tiền hoặc tiến độ dự án. Còn <strong>miễn trách nhiệm hình sự</strong> vốn là cửa ra sau khi đã xác định có tội — nhưng năm 2026 đã mở thêm nút bấm tắt ngay từ giai đoạn xác minh nguồn tin, trước cả khi tờ quyết định khởi tố kịp ký.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 3: TẦNG 1 - LOẠI TRỪ & ĐIỀU 26A                      */}
        {/* ============================================================ */}
        <ArticleSection
          id="loai-tru-dieu-26a"
          title="Tầng 1 — Loại trừ TNHS: Tấm khiên Điều 26a cho “thanh bảo kiếm”"
          subtitle="Hợp thức hóa rủi ro chết người và thiệt hại tài sản khi thực thi công vụ vũ trang — và sự biến mất của trọng tài độc lập."
          icon={ShieldCheckIcon}
        >
          <ArticleParagraph>
            Bộ luật Hình sự 2026 mở rộng danh mục các trường hợp loại trừ trách nhiệm hình sự qua ba cánh cửa. Thứ nhất, <strong>sự kiện bất khả kháng</strong> được tách thành một căn cứ độc lập thay vì nằm chung trong “sự kiện bất ngờ” — một chỉnh sửa kỹ thuật hợp lý cho thiên tai hay tai nạn ngoài kiểm soát. Thứ hai, điều khoản về <strong>rủi ro trong nghiên cứu, thử nghiệm</strong> được nới rộng sang “thử nghiệm có kiểm soát” (sandbox công nghệ, mô hình kinh doanh mới): nếu doanh nghiệp hay tổ chức gây thiệt hại nhưng đã tuân thủ đúng quy trình và đề án được cấp có thẩm quyền phê duyệt thì không bị coi là tội phạm.
          </ArticleParagraph>

          <ArticleParagraph>
            Nhưng cánh cửa thứ ba mới là xương sống chính trị của cả đạo luật: <strong>Điều 26a</strong> (đánh số theo bản dự thảo). Điều khoản này quy định người thuộc lực lượng vũ trang nhân dân khi thực hiện nhiệm vụ quốc phòng, an ninh hoặc phòng, chống tội phạm mà gây thiệt hại, nếu đã thực hiện đầy đủ quy định của pháp luật, thì hoàn toàn không phải chịu trách nhiệm hình sự.
          </ArticleParagraph>

          <ArticleQuote
            quote={quote26a}
            context="Điều 26a — Dự thảo Bộ luật Hình sự (sửa đổi) 2026"
            onCopy={handleCopy26a}
            copied={copiedQuote}
          />

          <ArticleSubheading
            badge="3.1"
            title="Từ Công ước Palermo đến lớp áo giáp thực tế"
          />

          <ArticleParagraph>
            Trong tài liệu giải trình chính thức, Bộ Công an đặt hai chân đế cho Điều 26a. Chân đế chính trị là <strong>Đề án Bảo vệ cán bộ, chiến sĩ thuộc lực lượng vũ trang</strong> đã được Bộ Chính trị thông qua — nghĩa là chủ trương này xuất phát từ cấp quyết sách cao nhất của Đảng trước khi được thể chế hóa thành luật tại Quốc hội. Chân đế pháp lý quốc tế được viện dẫn là <strong>Điều 20 Công ước Liên Hợp Quốc về chống tội phạm có tổ chức xuyên quốc gia (Công ước Palermo)</strong> liên quan đến kỹ thuật giao nhận có kiểm soát và các biện pháp điều tra đặc biệt.
          </ArticleParagraph>

          <ArticleParagraph>
            Nhưng khoảng cách giữa Điều 20 Công ước Palermo và Điều 26a rộng đến mức khó che giấu. Công ước Palermo nói về nghiệp vụ thâm nhập, theo dõi dòng hàng phạm pháp có kiểm soát nhằm bắt trọn đường dây ma túy hay buôn người — trong khuôn khổ luật định hẹp và dưới sự giám sát của thẩm phán hoặc cơ quan tư pháp độc lập. Còn Điều 26a phủ trùm lên toàn bộ hoạt động “quốc phòng, an ninh, phòng chống tội phạm”. Nói thẳng không né tránh: nó hợp pháp hóa sẵn từ trong luật những tình huống nổ súng chết người, cưỡng chế sai địa chỉ, làm mất tài sản hay gây oan sai trong lúc vây bắt, trấn áp hoặc giữ gìn trật tự — những việc trước đây ít nhất còn buộc người gây hại phải ra giải trình trước một phiên tòa hình sự.
          </ArticleParagraph>

          <ArticleCard variant="red" className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-bear">
              <AlertTriangleIcon className="size-4" />
              <span>Ba lỗ hổng cấu trúc — không phải lời phàn nàn cảm tính</span>
            </div>
            <ol className="space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-foreground/90 list-decimal ps-5">
              <li>
                <strong>Cơ quan đánh giá “đã tuân thủ đầy đủ quy định” chính là cơ quan đã ban hành quy định và cử người đi thi hành nó.</strong> Hồ sơ nội bộ ngành công an hay quân đội quyết định quy trình có bị vi phạm hay không; không tồn tại trọng tài độc lập đứng ngoài hệ thống để giám định hiện trường.
              </li>
              <li>
                <strong>Ghép với Điều 26 về thi hành mệnh lệnh của người chỉ huy, người cầm súng có hẳn hai lớp khiên chồng lên nhau:</strong> làm theo lệnh cấp trên thì miễn trừ theo Điều 26, làm đúng quy trình nghiệp vụ thì loại trừ theo Điều 26a. Cả người ra lệnh lẫn người bóp cò đều tìm thấy cửa thoát trong luật.
              </li>
              <li>
                <strong>Không có điều luật đối xứng cho người dân thường.</strong> Một công dân lái xe đúng tốc độ, một bác sĩ làm đúng phác đồ hay một kỹ sư thi công đúng bản vẽ mà vô ý gây chết người vẫn bị khởi tố và xét xử bình thường. Điều 16 Hiến pháp ghi mọi công dân bình đẳng trước pháp luật; Điều 26a viết thẳng một đặc quyền tầng lớp vào giữa Bộ luật Hình sự.
              </li>
            </ol>
          </ArticleCard>

          <ArticleParagraph>
            Chính vì độ nhạy cảm của sự bất đối xứng này mà ngày 22/11/2026 — chỉ hai ngày sau khi Quốc hội bấm nút — trang thông tin của Công an tỉnh Khánh Hòa cùng hệ thống truyền thông ngành đã phải đăng loạt bài giải thích kiểu <em>“Cần hiểu đúng về đề xuất loại trừ trách nhiệm hình sự…”</em> để phản bác chỉ trích từ dư luận. Trong một môi trường truyền thông được kiểm soát chặt, việc bộ máy phải lên tiếng thanh minh sau khi luật đã thông qua là bằng chứng rõ nhất cho thấy Điều 26a không đi qua cửa công luận một cách êm ái.
          </ArticleParagraph>

          <ArticleImage
            src="/images/blog/ba-tang-mien-tru-blhs-2026/ba-tang-khien.jpg"
            alt="Minh họa ba tầng phân lớp bảo vệ pháp lý trong kiến trúc quyền lực: công dân ở đáy, cán bộ quản lý ở tầng kính trung gian, lực lượng vũ trang sau vách thép đỏ"
            caption="Ba tầng bảo vệ trước rủi ro hình sự trong kiến trúc BLHS 2026: công dân đứng trần trụi dưới luật chung; cán bộ có hành lang dự án; lực lượng vũ trang được bọc giáp kép."
          />

          <ArticleSubheading
            badge="3.2"
            title="Thang phân tầng bảo vệ: Ai đứng sau lớp kính, ai đứng sau thép"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PROTECTION_TIERS.map((item) => (
              <Card key={item.tier} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-2xl font-bold text-muted-foreground/60 tabular-nums">
                      {item.tier}
                    </span>
                    <Badge variant={item.badgeVariant} size="sm">
                      {item.badge}
                    </Badge>
                  </div>
                  <div>
                    <h4 className="font-serif text-lg font-semibold text-foreground">{item.who}</h4>
                    <div className="font-mono text-xs text-muted-foreground mt-0.5">{item.shield}</div>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/90 font-medium">{item.summary}</p>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground border-t border-border-subtle pt-3">
                  {item.reality}
                </p>
              </Card>
            ))}
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 4: TẦNG 2 - TẠM HOÃN & NGHỊ QUYẾT 37                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="tam-hoan-nghi-quyet-37"
          title="Tầng 2 — Tạm hoãn truy cứu: Cứu dự án và hành lang hồi tố Nghị quyết 37"
          subtitle="Khi còng số tám làm đóng băng hàng trăm nghìn tỷ đồng đầu tư công và đất đai, luật chuyển từ trừng phạt sang cơ chế “nộp tiền cứu người” có thời hạn."
          icon={ClockIcon}
        >
          <ArticleParagraph>
            Nếu Điều 26a giải quyết nỗi lo của lực lượng vũ trang, thì cơ chế <strong>tạm hoãn truy cứu trách nhiệm hình sự</strong> trong Bộ luật Hình sự 2026 và <strong>Nghị quyết 37/2026/QH16</strong> giải quyết nỗi sợ của tầng lớp ký duyệt kinh tế. Cần lưu ý phạm vi khóa chặt của cơ chế này: nó chỉ áp dụng cho <strong>các tội xâm phạm trật tự quản lý kinh tế</strong> (Chương XVIII) và đòi hỏi hội đủ ba điều kiện đồng thời: có thiệt hại kinh tế nhưng hành vi xuất phát từ mục đích phát triển kinh tế – xã hội, quốc phòng, an ninh; <strong>không có yếu tố tham nhũng</strong>; dự án chưa hoàn thành, hậu quả phát sinh từ nguyên nhân khách quan nhưng vẫn còn phương án khả thi để khắc phục.
          </ArticleParagraph>

          <ArticleCard className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                  Mô phỏng quy trình 4 nấc · Tạm hoãn truy cứu (BLHS 2026)
                </div>
                <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                  Đóng băng đồng hồ tố tụng trong tối đa 3 năm
                </h4>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUSPENSION_TIMELINE.map((stage, idx) => (
                  <Button
                    key={stage.step}
                    size="xs"
                    variant={activeStage === idx ? "default" : "outline"}
                    onClick={() => setActiveStage(idx)}
                  >
                    <span className="font-mono">{stage.step}</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              {SUSPENSION_TIMELINE.map((stage, idx) => {
                const isActive = idx === activeStage;
                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => setActiveStage(idx)}
                    className={cn(
                      "text-left rounded-lg border p-3 transition-colors cursor-pointer",
                      isActive
                        ? "border-primary/50 bg-primary/8 text-foreground"
                        : "border-border-subtle bg-muted/20 text-muted-foreground hover:border-border",
                    )}
                  >
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider">
                      {stage.step}
                    </div>
                    <div className="text-sm font-medium mt-1">{stage.phase}</div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-border bg-muted/25 p-4 sm:p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-serif text-base font-semibold text-foreground">
                  {currentStage.step}: {currentStage.phase}
                </span>
                <Badge variant="warning" size="sm" className="font-mono">
                  {currentStage.window}
                </Badge>
              </div>
              <p className="text-sm sm:text-[15px] leading-relaxed text-foreground/90">
                {currentStage.detail}
              </p>
            </div>
          </ArticleCard>

          <ArticleSubheading
            badge="4.1"
            title="Hồi tố có lợi ở quy mô chưa từng có trong Nghị quyết 37/2026/QH16"
          />

          <ArticleParagraph>
            Nếu chỉ dừng ở BLHS 2026, cơ chế tạm hoãn mới chỉ cứu các hồ sơ đang điều tra hoặc xét xử về sau. <strong>Nghị quyết 37/2026/QH16</strong> (thông qua ngày 24/08/2026, có hiệu lực từ 01/09/2026 trong thời hạn thí điểm 3 năm) đi xa hơn nhiều: nó mở cánh cửa <strong>hồi tố cho cả những người đã bị tòa án kết án xong xuôi</strong>.
          </ArticleParagraph>

          <ArticleParagraph>
            Theo phân tích đăng trên Tạp chí Tòa án nhân dân ngày 31/08/2026, người đã có bản án có hiệu lực pháp luật mà đáp ứng đủ điều kiện theo Nghị quyết 37 được hoãn chấp hành hình phạt tù tới 2 năm để khắc phục dự án; nếu đang ngồi tù chấp hành án thì được tạm đình chỉ chấp hành án; khắc phục xong toàn bộ thì được <strong>miễn chấp hành phần hình phạt còn lại</strong>; và ngay cả những người đã mãn hạn tù xong nhưng chưa hết thời gian thử thách để xóa án tích thì được <strong>đương nhiên xóa án tích</strong>. Đây là cú hồi tố có lợi với quy mô rộng nhất từ trước đến nay trong lịch sử tố tụng hình sự Việt Nam.
          </ArticleParagraph>

          <ArticleParagraph>
            Ai là đối tượng thực tế bước qua cánh cửa này? Chắc chắn không phải tội phạm đường phố, không phải người trộm cắp vặt hay thanh niên vi phạm giao thông. Nhóm thụ hưởng trực tiếp là những người ngồi ở vị trí ký duyệt dự án: bí thư, chủ tịch tỉnh, giám đốc sở tài nguyên – tài chính, lãnh đạo tập đoàn và tổng công ty nhà nước, cán bộ phụ trách đấu thầu, giao đất và tín dụng ngân hàng. Trong tờ trình ngày 18/08/2026, chính Bộ Công an gọi thẳng mục tiêu của thiết kế này là <em>“tháo gỡ tâm lý sợ sai, sợ bị hình sự hóa”</em>. Dịch ra ngôn ngữ vận hành thực tế của guồng máy công quyền: đây là lệnh bảo lãnh để bộ máy hết tê liệt và dám cầm bút ký tiếp các dự án tỷ đô.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 5: MIỄN TRÁCH NHIỆM & MIỄN KỶ LUẬT                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="mien-trach-nhiem-va-ky-luat"
          title="Cửa ra tuyệt đối: Miễn trước khởi tố và Miễn kỷ luật Đảng – Nhà nước"
          subtitle="Trong một bộ máy trọng lý lịch chính trị, phần thưởng lớn nhất không phải “không đi tù”, mà là hồ sơ tổ chức không dính một vết xước."
          icon={FileCheckIcon}
        >
          <ArticleParagraph>
            Bộ luật Hình sự 2026 bổ sung căn cứ miễn trách nhiệm hình sự cho người đã được tạm hoãn truy cứu mà hoàn thành khắc phục hậu quả và chứng minh được hiệu quả kinh tế – xã hội, quốc phòng, an ninh. Quan trọng hơn về mặt thủ tục, luật cho phép <strong>miễn trách nhiệm hình sự ngay ở giai đoạn giải quyết nguồn tin về tội phạm</strong> — tức là đóng hồ sơ ngay trước khi khởi tố vụ án hay khởi tố bị can, với lý do chính thức là <em>“hạn chế thủ tục tố tụng không cần thiết”</em>.
          </ArticleParagraph>

          <ArticleParagraph>
            Nhưng giá trị thật sự của tầng thứ hai nằm ở <strong>Điều 9 Nghị quyết 37/2026/QH16</strong>. Điều khoản này quy định cán bộ, công chức, viên chức và người thuộc lực lượng vũ trang đáp ứng điều kiện không truy cứu hoặc miễn trách nhiệm hình sự thì được <strong>miễn xử lý kỷ luật</strong>; trường hợp đang thuộc diện tạm hoãn truy cứu thì <strong>chưa xử lý kỷ luật trong thời hạn 2 năm</strong>.
          </ArticleParagraph>

          <ArticleParagraph>
            Ai từng quan sát cách vận hành nhân sự của một đảng cộng sản cầm quyền đều hiểu vì sao Điều 9 lại là “viên ngọc quý” đối với giới quan chức. Một bản án treo tuy giúp cán bộ không phải ngồi tù, nhưng nó lập tức chấm dứt sự nghiệp chính trị: bị khai trừ Đảng, mất quy hoạch, mất lương hưu đặc quyền, mất luôn mạng lưới bảo trợ cho gia đình và sân sau. Ngược lại, một quyết định miễn từ giai đoạn nguồn tin đi kèm miễn kỷ luật theo Điều 9 giữ cho hồ sơ đảng viên trắng tinh: không quyết định khởi tố, không án tích, không dấu vết kỷ luật hành chính hay kỷ luật Đảng. Cánh cửa thăng tiến và luân chuyển vẫn nguyên vẹn.
          </ArticleParagraph>

          <ArticleImage
            src="/images/blog/ba-tang-mien-tru-blhs-2026/hanh-lang-tam-hoan.jpg"
            alt="Minh họa chiếc búa tòa án treo bất động trên đồng hồ cát đã ngừng chảy và tập hồ sơ niêm phong đỏ trong két lưu trữ sáng đèn"
            caption="Cơ chế tạm hoãn truy cứu đóng băng thời hiệu trong tối đa 3 năm; nếu khắc phục đạt yêu cầu, tập hồ sơ được chuyển thẳng vào kho miễn kỷ luật."
          />

          <ArticleCallout
            variant="warning"
            title="Trong biên bản thẩm tra: Chính các cơ quan kiểm soát của nhà nước đã cảnh báo"
            icon={AlertTriangleIcon}
          >
            Không cần đến bất kỳ nhà bình luận độc lập hay tổ chức đối lập nào lên tiếng; chính ba cơ quan kiểm soát quyền lực mạnh nhất trong hệ thống đã ghi biên bản rủi ro ngay trong kỳ thẩm tra tháng 8/2026 (theo ghi nhận của VietnamNet ngày 20/08/2026):
            <ul className="list-disc ps-5 space-y-1.5 mt-2">
              <li>
                <strong>Viện kiểm sát nhân dân tối cao</strong> yêu cầu phải giới hạn chặt chẽ phạm vi theo từng tội danh cụ thể, thẩm quyền quyết định và thời hạn áp dụng.
              </li>
              <li>
                <strong>Văn phòng Chủ tịch nước</strong> nhận xét thiết kế các điều khoản loại trừ và tạm hoãn <em>“chưa thật sự chặt chẽ”</em>, cảnh báo nguy cơ dẫn tới <em>“lạm dụng hoặc bỏ lọt tội phạm”</em>.
              </li>
              <li>
                <strong>Ủy ban Pháp luật và Tư pháp của Quốc hội</strong> yêu cầu thiết kế hàng rào kỹ thuật để cơ chế mới không bị <em>“lợi dụng để hợp thức hóa các sai phạm về kinh tế”</em>.
              </li>
            </ul>
          </ArticleCallout>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 6: QUYỀN LỢI VẬT CHẤT - TẦNG THỨ BA                  */}
        {/* ============================================================ */}
        <ArticleSection
          id="quyen-loi-vat-chat-tang-ba"
          title="Tầng 3 — Quyền lợi vật chất: Kinh tế chính trị của lá chắn chế độ"
          subtitle="Song song với khiên pháp lý là một đợt nâng cấp đãi ngộ ngân sách thường xuyên cho công an và quân đội, diễn ra dồn dập trong quý IV/2026."
          icon={CoinsIcon}
        >
          <ArticleParagraph>
            Trong mọi chế độ chính trị dựa vào độc quyền cưỡng chế thay vì lá phiếu cạnh tranh, độ trung thành của lực lượng vũ trang không bao giờ chỉ được duy trì bằng khẩu hiệu tư tưởng — nó luôn được neo bằng hai trụ cột vật chất: <strong>miễn trừ pháp lý khi hành động</strong> và <strong>đãi ngộ vượt trội so với mặt bằng xã hội dân sự</strong>. Nếu Điều 26a là trụ cột thứ nhất, thì chuỗi nghị định ban hành dồn dập từ tháng 9 đến tháng 12/2026 là trụ cột thứ hai.
          </ArticleParagraph>

          <ArticleParagraph>
            <strong>Nghị định 370/2026/NĐ-CP</strong> (ban hành 25/09/2026, hiệu lực 01/12/2026) chia 23 nhóm đối tượng trong lực lượng Công an nhân dân theo thang rủi ro và cường độ công tác, áp mức phụ cấp đặc thù từ 15 % đến 45 % trên nền lương mới:
          </ArticleParagraph>

          <ArticleCard className="space-y-4">
            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Nghị định 370/2026/NĐ-CP · Hiệu lực 01/12/2026
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground">
                Phụ cấp đặc thù Công an nhân dân theo nhóm lực lượng (% lương)
              </h4>
            </div>
            <div className="space-y-4 pt-1">
              {ALLOWANCE_BARS.map((bar) => (
                <div key={bar.group} className="space-y-1.5">
                  <Progress
                    value={(bar.pct / 45) * 100}
                    color={bar.pct >= 35 ? "destructive" : "warning"}
                    size="md"
                    label={
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-foreground">{bar.group}</span>
                        <span className="text-xs font-normal text-muted-foreground">
                          · {bar.note}
                        </span>
                      </span>
                    }
                    valueLabel={`${bar.pct} %`}
                  />
                </div>
              ))}
            </div>
          </ArticleCard>

          <ArticleParagraph>
            Bức tranh ngân sách chỉ hiện rõ khi đặt Nghị định 370/2026 cạnh các lớp đãi ngộ vừa ký nối tiếp nhau trong cùng nửa cuối năm 2026 và phần nối dài từ cuối 2025:
          </ArticleParagraph>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="comfortable" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Chế độ đãi ngộ</Table.Head>
                  <Table.Head>Mức hưởng</Table.Head>
                  <Table.Head>Căn cứ văn bản</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {MATERIAL_BENEFITS.map((row) => (
                  <Table.Row key={row.benefit}>
                    <Table.Cell className="font-semibold text-foreground">{row.benefit}</Table.Cell>
                    <Table.Cell className="text-sm text-foreground/90">{row.rate}</Table.Cell>
                    <Table.Cell className="font-mono text-xs text-muted-foreground">{row.basis}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>

          <ArticleParagraph>
            Hãy làm hai phép tính cụ thể trên bảng này để thấy trọng lượng tài khóa thực tế. Một trung úy công an cắm chốt cấp xã nhận lương cơ sở mới 2.530.000 đồng/tháng (đã tăng 8 % từ 01/07/2026) nhân hệ số cấp bậc, cộng tối đa 25 % phụ cấp đặc thù theo Nghị định 370/2026, cộng thêm các khoản phụ cấp đặc thù ngành sẵn có. Trong khi đó, theo Nghị định 426/2026/NĐ-CP ngày 30/11/2026, một sĩ quan nghỉ hưu trước hạn tuổi 5 năm được nhận <strong>25 tháng lương trợ cấp</strong> (5 tháng nhân 5 năm, tăng 67 % so với mức 3 tháng trước đó); còn người xuất ngũ hưởng 1,5 tháng lương cho mỗi năm công tác cộng thêm 3 tháng lương trợ cấp tạo việc làm cố định.
          </ArticleParagraph>

          <ArticleParagraph>
            Điều đáng chú ý không chỉ nằm ở con số phần trăm, mà ở tính chất chi tiêu: đây là <strong>chi thường xuyên cố định của ngân sách nhà nước</strong> năm này qua năm khác, chứ không phải một gói hỗ trợ một lần. Trong khi các khoản chi cho giáo dục, y tế công hay bảo hiểm thất nghiệp của người lao động thường xuyên phải cân đối từng đồng và bị kiểm toán công khai mổ xẻ, gói phúc lợi an ninh – quốc phòng phình to qua các nghị định hành pháp mà không đi kèm bất kỳ cơ chế kiểm toán độc lập hay giải trình chi tiết nào trước công chúng đóng thuế.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 7: CÁI KHÔNG ĐỔI                                     */}
        {/* ============================================================ */}
        <ArticleSection
          id="cai-khong-doi"
          title="Cái không đổi — và những vòng siết mới"
          subtitle="Bất kỳ ai đọc việc bỏ 6 án tử hình mà vội kết luận đây là một bước “tự do hóa hình sự” đều đang đọc nhầm chiều của thanh gươm."
          icon={LockIcon}
        >
          <ArticleParagraph>
            Cùng một đạo luật, cùng một phiên bấm nút ngày 20/11/2026, song hành với cánh cửa miễn trừ mở toang cho người trong guồng máy là năm vòng khóa siết lại chặt hơn đối với phần xã hội bên ngoài:
          </ArticleParagraph>

          <div className="space-y-3">
            {UNCHANGED_ITEMS.map((item, index) => (
              <ArticleCard key={item.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-semibold text-bear">
                      0{index + 1}
                    </span>
                    <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground">
                      {item.title}
                    </h4>
                  </div>
                  <Badge variant="destructive" size="sm" className="font-mono">
                    {item.tag}
                  </Badge>
                </div>
                <p className="text-sm sm:text-[15px] leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
              </ArticleCard>
            ))}
          </div>

          <ArticleParagraph>
            Đặt hai nửa của Bộ luật Hình sự 2026 cạnh nhau, kiến trúc phân tầng hiện ra không một vết mờ: <strong>khoan hồng chia làm hai tầng</strong>. Người đứng trong guồng máy công quyền và lực lượng vũ trang được nới bằng loại trừ, tạm hoãn, hồi tố bản án, xóa án tích sớm, miễn kỷ luật và tăng phụ cấp. Người đứng ngoài guồng máy — đặc biệt là bất kỳ cá nhân hay tổ chức nào có nguy cơ chạm vào vùng nhạy cảm chính trị — đối diện với tội danh nhóm có tổ chức, tình tiết tăng nặng chống chính quyền nhân dân, tình tiết bỏ trốn truy nã, tội danh dữ liệu/tài sản mã hóa và áp lực mặc cả nhận tội trong thủ tục rút gọn.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 8: AI KIỂM SOÁT CỬA MIỄN TRỪ                        */}
        {/* ============================================================ */}
        <ArticleSection
          id="ai-kiem-soat-cua-mien-tru"
          title="Ai kiểm soát cửa miễn trừ? Từ tòa án công khai vào kỷ luật nội bộ"
          subtitle="Khi mọi tiêu chí miễn trừ đều viết bằng khái niệm mở, người cầm chìa khóa diễn giải chính là người nắm toàn bộ quyền lực thực tế."
          icon={EyeIcon}
        >
          <ArticleParagraph>
            Đây là câu hỏi duy nhất quyết định điều khoản nào thực sự sống và điều khoản nào chỉ để trang trí trên giấy. Hãy nhìn lại bốn cụm từ then chốt của gói luật 2026: <em>“đã thực hiện đầy đủ quy định của pháp luật”</em> (Điều 26a), <em>“vì lợi ích chung”</em>, <em>“không có yếu tố tham nhũng”</em>, và <em>“mang lại hiệu quả kinh tế – xã hội”</em> (Chương XVIII và Nghị quyết 37). Tất cả đều là <strong>khái niệm mở</strong> có biên độ diễn giải cực rộng.
          </ArticleParagraph>

          <ArticleImage
            src="/images/blog/ba-tang-mien-tru-blhs-2026/hai-mat-dong-xu.jpg"
            alt="Minh họa chia đôi đối xứng: bên trái là cần cẩu và mái kính hổ phách bảo vệ công trình tăng trưởng kinh tế, bên phải là hàng rào thép và tháp canh đổ bóng đỏ thẫm lên quảng trường vắng"
            caption="Chiến lược hai đường ray trong một văn bản: nới lỏng rủi ro cho dự án kinh tế và bộ máy ký duyệt (trái), đồng thời giữ nguyên tháp canh chính trị và công cụ siết xã hội (phải)."
          />

          <ArticleParagraph>
            Trong một hệ thống hiến định đặt toàn bộ cơ quan điều tra, viện kiểm sát và tòa án dưới sự lãnh đạo toàn diện của Đảng Cộng sản (Điều 4 Hiến pháp), người đứng ở cổng kiểm soát bốn khái niệm mở này không phải một thẩm phán độc lập có nhiệm kỳ suốt đời. Cơ quan xác minh, truy tố, xét xử và cơ quan được bảo vệ nằm trong cùng một chuỗi chỉ huy chính trị. Khi người gác cổng đồng thời thuộc về tập thể được bảo vệ, điều khoản loại trừ trách nhiệm hình sự biến thành <strong>thẩm quyền tự ân xá</strong>: cùng một sai phạm, người “còn giá trị sử dụng” hay thuộc phe đang thắng thế sẽ đủ điều kiện “vì lợi ích chung”; người mất chỗ dựa chính trị sẽ không đáp ứng điều kiện và bị đẩy ra trước vành móng ngựa.
          </ArticleParagraph>

          <ArticleParagraph>
            Điều đó không có nghĩa trách nhiệm của cán bộ biến mất hoàn toàn — nó chỉ <strong>chuyển địa chỉ</strong>. Thay vì phải trả lời trước một phiên tòa công khai có báo chí, hồ sơ chứng cứ đối chất và nạn nhân tham gia với tư cách bị hại hình sự, trách nhiệm được rút gọn vào bên trong phòng kín: Ủy ban Kiểm tra, thanh tra chuyên ngành, kiểm điểm và kỷ luật nội bộ Đảng. Đó là <strong>kiểm soát chính trị thay thế cho kiểm soát pháp lý</strong>. Đảng vẫn giữ quyền sinh sát đối với cán bộ của mình để duy trì kỷ cương phe phái và trật tự từ trên xuống, nhưng công dân bình thường bị gạt ra khỏi phương trình công lý: nếu có thiệt hại về tính mạng hay tài sản do công vụ gây ra, con đường tố tụng hình sự đã khép lại, chỉ còn lại vụ kiện đòi bồi thường dân sự — chậm chạp, tốn kém, khó thu thập chứng cứ và hiếm khi thắng thế trước cơ quan công quyền.
          </ArticleParagraph>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 9: ĐỌC THẲNG, BA KẾT LUẬN CỐT LÕI                   */}
        {/* ============================================================ */}
        <ArticleSection
          id="doc-thang-ba-cau"
          title="Đọc thẳng, ba kết luận cốt lõi"
          subtitle="Tóm gọn toàn bộ cấu trúc của gói Bộ luật Hình sự 2026 qua ba mệnh đề không tô hồng."
          icon={GavelIcon}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <ArticlePillarCard
              pillarNumber={1}
              title="Gói tái bảo hiểm cho bộ máy, không phải cải cách tư pháp"
              badgeColor="red"
            >
              Sau nhiều năm chiến dịch chống tham nhũng đánh gãy tâm lý ký duyệt, tầng cán bộ hành chính đã chọn cách bất động để tự vệ. Luật này mua lại sự dám ký của họ bằng cách nhấc rủi ro hình sự ra khỏi vai người trong guồng máy và đặt phần siết chặt lại lên người ngoài.
            </ArticlePillarCard>

            <ArticlePillarCard
              pillarNumber={2}
              title="Không có trọng tài độc lập thì miễn trừ là tự ân xá"
              badgeColor="amber"
            >
              Viện kiểm sát nhân dân tối cao, Văn phòng Chủ tịch nước và Ủy ban Pháp luật và Tư pháp đều đã ghi cảnh báo rủi ro lạm dụng và bỏ lọt tội phạm bằng văn bản. Quốc hội vẫn bấm nút thông qua với tỷ lệ 463/472 phiếu thuận (92,79 %).
            </ArticlePillarCard>

            <ArticlePillarCard
              pillarNumber={3}
              title="Nới lỏng kinh tế đi kèm thắt chặt chính trị"
              badgeColor="indigo"
            >
              Cùng một bộ luật vừa mở van hồi tố cho dự án và doanh nghiệp, tăng phụ cấp 15–45 % cho công an, vừa giữ án tử hình cho tội chính trị và bổ sung tội nhóm có tổ chức. Hai chuyển động này không mâu thuẫn — chúng là hai nửa của cùng một mô hình cầm quyền.
            </ArticlePillarCard>
          </div>
        </ArticleSection>

        {/* ============================================================ */}
        {/* SECTION 10: NGUỒN TƯ LIỆU & GHI CHÚ BẤT ĐỊNH                 */}
        {/* ============================================================ */}
        <ArticleSection
          id="nguon-va-ghi-chu"
          title="Nguồn tư liệu & Ghi chú bất định"
          subtitle="Nguyên tắc đọc văn bản lập pháp: tách bạch rạch ròi giữa số điều dự thảo và văn bản hợp nhất chính thức."
          icon={BookOpenIcon}
        >
          <ArticleCallout
            variant="info"
            title="Cảnh báo đối chiếu số điều luật (Dự thảo 415 điều vs. Luật thông qua 417 điều)"
            icon={FileTextIcon}
          >
            Tại thời điểm tổng hợp hồ sơ này, văn bản hợp nhất toàn văn của Bộ luật Hình sự (sửa đổi) 2026 chưa được công bố trên Công báo điện tử. Các ký hiệu điều luật <strong>20a, 25, 26a, 27a</strong> được trích dẫn trong bài là số hiệu theo <strong>bản dự thảo</strong> do Bộ Công an trình Quốc hội. Bản luật chính thức thông qua ngày 20/11/2026 có tổng cộng <strong>417 điều</strong> (so với 415 điều của bản dự thảo), nên số thứ tự điều khoản chính thức có thể dịch chuyển. Mọi trích dẫn phục vụ tranh tụng hoặc nghiên cứu pháp lý chuyên sâu phải được đối chiếu lại trực tiếp với văn bản hợp nhất khi phát hành.
          </ArticleCallout>

          <ArticleCard className="p-0 overflow-hidden">
            <Table density="compact" striped framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head>Nguồn công bố</Table.Head>
                  <Table.Head>Thời điểm</Table.Head>
                  <Table.Head>Nội dung tham chiếu</Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {SOURCES.map((item) => (
                  <Table.Row key={item.source}>
                    <Table.Cell className="font-semibold text-foreground whitespace-nowrap">{item.source}</Table.Cell>
                    <Table.Cell className="font-mono text-xs whitespace-nowrap">{item.date}</Table.Cell>
                    <Table.Cell className="text-sm text-muted-foreground">{item.note}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </ArticleCard>
        </ArticleSection>
      </div>
    </BlogArticleShell>
  );
}
