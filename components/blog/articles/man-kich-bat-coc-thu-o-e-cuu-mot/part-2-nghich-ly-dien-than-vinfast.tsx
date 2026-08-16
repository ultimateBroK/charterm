"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FlameIcon,
  CpuIcon,
  ZapIcon,
  CarIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  DollarSignIcon,
  GlobeIcon,
  FactoryIcon,
  LayersIcon,
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
} from "../../blog-article-shell";
import { Badge } from "@/components/ui/badge";
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";
import { EvilEnergyPieChart } from "../../diagrams/evil-charts/evil-energy-pie-chart";

export function Part2NghichLyDienThanVinfast() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const handleCopyQuote = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------ */}
      {/* SECTION 5: NGHỊCH LÝ NHIỆT ĐIỆN THAN                         */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="nghich-ly-nhiet-dien-than"
        title="5. Điện ở đâu mà cho xe chạy? Cắm sạc là nuôi sống chuỗi cung ứng than đá xuyên quốc gia"
        subtitle="54% sản lượng điện đến từ nhiệt điện than, bẫy công nghệ lò hơi PC và 2 thế hệ nhà máy điện than Việt Nam"
        badge="An ninh Năng lượng"
        icon={FlameIcon}
      >
        <ArticleParagraph>
          Cũng như xăng dầu múc từ dầu mỏ lên, điện không tự dưng mọc ra từ không khí hay niềm tin. Cái gọi là &quot;bảo vệ môi trường&quot; chỉ là chuyển rác thải từ chỗ này sang chỗ khác để trông nó &apos;sạch&apos; hơn, đằng sau cái ổ cắm điện là câu chuyện khác.
        </ArticleParagraph>

        <ArticleParagraph>
          Để nuôi sống an ninh năng lượng quốc gia, VN đang vắt kiệt một mạng lưới điện mà xương sống của nó vẫn là <strong>nhiệt điện than</strong> mà nguyên liệu chính của nó là <strong>than đá</strong>. Tính đến nửa đầu năm 2025 nó chiếm tới <strong>54% tổng sản lượng điện toàn hệ thống</strong>. Con số này không biết nói dối. Mỗi khi mày cắm sạc một chiếc xe điện, khả năng rất cao là mày đang gián tiếp đốt than đá ở một nhà máy nào đó tại Quảng Ninh hay Vĩnh Tân.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-09.jpg"
          alt="Do electric cars have an air pollution problem? | The Guardian"
          caption="Hình 09: Xe điện không tự nhiên tạo ra năng lượng sạch — Nó chỉ chuyển điểm phát thải từ ống xả về ống khói nhà máy nhiệt điện than"
        />

        <ArticleParagraph>
          Nhưng mà điện này không thực sự đến từ nguồn than đá trong nước mà đi <strong>nuôi sống một chuỗi cung ứng xuyên quốc gia</strong>. Thời kỳ đổi mới vừa mới mở cửa đói vốn cực kỳ trầm trọng, cần xây dựng những nhà máy điện công suất lớn, cần hàng tỷ đô la, một con số không tưởng với ngân sách lúc đó. Cánh cửa duy nhất mở ra là các nguồn vốn vay ODA (viện trợ phát triển chính thức). Và hai nhà tài trợ hào phóng nhất cho ngành điện của Việt Nam chính là <strong>Nhật Bản</strong> (thông qua JICA, JBIC) và sau này là <strong>Hàn Quốc</strong> (qua KEXIM/KOICA).
        </ArticleParagraph>

        <ArticleParagraph>
          Tiền ODA không bao giờ chỉ là tiền. Nó là một <strong>&quot;gói hàng&quot; (package deal)</strong>. Khi Nhật Bản cho Việt Nam vay 1 tỷ đô la để xây nhà máy nhiệt điện Phả Lại 2 hay Nghi Sơn 1, cái khoản vay đó đi kèm những điều kiện ràng buộc: nhà thầu chính và công nghệ phải đến từ Nhật Bản. Lúc này, vai trò của kẻ được gọi là <strong>Tổng thầu EPC (Engineering - Procurement - Construction)</strong> xuất hiện — kẻ được trao &quot;chìa khóa trao tay&quot; từ thiết kế, mua sắm tới xây dựng và vận hành thử. Tổng thầu EPC gần như chắc chắn là liên danh do Marubeni, Sumitomo, Mitsubishi (Nhật) hoặc Doosan, Hyundai (Hàn) dẫn đầu.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-10.jpg"
          alt="EVs and Pollution: A Solution?"
          caption="Hình 10: Quy trình sản xuất pin và phát điện bằng than khiến tổng lượng phát thải vòng đời xe điện cao hơn nhiều so với quảng cáo"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-2">
          Và đây là lúc cái bẫy công nghệ sập xuống:
        </ArticleParagraph>

        <ArticleParagraph>
          Các tập đoàn EPC của Nhật, Hàn hay Trung Quốc đã quen với việc xây dựng các nhà máy điện trên khắp thế giới. Họ có một chuỗi cung ứng toàn cầu chuẩn hóa. Công nghệ lò hơi phổ biến và hiệu quả nhất mà họ sử dụng là <strong>lò hơi đốt than phun (Pulverized Coal - PC)</strong>, được thiết kế tối ưu để đốt loại than thông dụng trên thị trường quốc tế là <strong>than bitum và á bitum</strong> (loại than dễ cháy, hàm lượng chất bốc cao).
        </ArticleParagraph>

        <ArticleParagraph>
          Trong khi đó, than của Việt Nam chủ yếu là <strong>than antraxit</strong>, tập trung ở Quảng Ninh (ước lượng 10,5 tỷ tấn dự trữ và 3.5 tỷ tấn đã khai thác). Đây là loại than &quot;già&quot;, nhiệt lượng cao nhưng rất cứng đầu, khó cháy và hàm lượng chất bốc thấp. Để đốt được loại than này hiệu quả cần công nghệ <strong>lò hơi tầng sôi tuần hoàn (Circulating Fluidized Bed - CFB)</strong> — một công nghệ phức tạp hơn và không nằm trong chuỗi cung ứng tối ưu của các nhà thầu EPC quốc tế.
        </ArticleParagraph>

        <ArticleParagraph>
          Khi một nhà thầu EPC Nhật Bản nhận một dự án &quot;chìa khóa trao tay&quot; tại Việt Nam, họ chọn giải pháp an toàn nhất: bê nguyên mô hình lò hơi đốt than phun PC, rồi chỉ định trong thiết kế rằng nhà máy này phải đốt than bitum <strong>nhập khẩu từ Úc hay Indonesia</strong> để đảm bảo hiệu suất và bảo hành. Phía Việt Nam ở thế yếu trên bàn đàm phán, không thể yêu cầu thiết kế riêng cho than antraxit.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-11.jpg"
          alt="Điện than gây hậu quả nghiêm trọng về môi trường và chi phí"
          caption="Hình 11: Chi phí khổng lồ của nhiệt điện than và sự lệ thuộc vào công nghệ lò hơi nhập khẩu"
        />

        <ArticleParagraph>
          <strong>Dòng tiền đã quyết định công nghệ. Và công nghệ đã quyết định nguồn nhiên liệu.</strong> Nhóm lợi ích ở đây là một chuỗi liên hoàn:
        </ArticleParagraph>

        <div className="space-y-2.5 my-3">
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              1. <strong>Chính phủ các nước cho vay (Nhật, Hàn):</strong> Tạo công ăn việc làm và thị trường xuất khẩu cho các tập đoàn trong nước.
            </div>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              2. <strong>Các tập đoàn EPC và nhà sản xuất thiết bị:</strong> Bán được những hợp đồng hàng tỷ đô la, bán công nghệ và máy móc.
            </div>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              3. <strong>Các định chế tài chính:</strong> Cho vay và thu lãi định kỳ.
            </div>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              4. <strong>Các tập đoàn khai mỏ và buôn bán than quốc tế:</strong> Có thêm một khách hàng dài hạn, một thị trường được đảm bảo bằng chính thiết kế của nhà máy.
            </div>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-12.jpg"
          alt="Nhiệt điện than Việt Nam và sự giám sát của quốc tế"
          caption="Hình 12: Nhiệt điện than Việt Nam và sự giám sát của quốc tế"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Có hai thế hệ nhiệt điện than ở Việt Nam:
        </ArticleParagraph>

        <ArticleParagraph>
          <strong>Thế hệ thứ nhất chuyên ăn than nội địa:</strong> Xây dựng ở miền Bắc gần mỏ than Quảng Ninh từ trước những năm 2010 (Phả Lại 1, Uông Bí, Ninh Bình, Cẩm Phả, Sơn Động...). Một số xây với sự giúp đỡ của Liên Xô và Trung Quốc, phù hợp đốt than antraxit nội địa, tuy cũ nhưng tự chủ được nguyên liệu.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-13.jpg"
          alt="Nhiệt điện than | Báo Lao Động"
          caption="Hình 13: Thế hệ nhiệt điện than đầu tiên gắn liền với nguồn than antraxit Quảng Ninh"
        />

        <ArticleParagraph>
          <strong>Thế hệ thứ hai: Đội quân hùng hậu bị khóa cứng bằng công nghệ nhập ngoại.</strong> Cơn ác mộng bắt đầu sau 2010 khi VN đẩy mạnh xây dựng các trung tâm điện lực lớn ở miền Trung và miền Nam. Hàng loạt nhà máy bị khóa cứng vào than nhập khẩu:
        </ArticleParagraph>

        <div className="space-y-3 my-3">
          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Trung tâm Điện lực Vĩnh Tân (Bình Thuận)</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Vĩnh Tân 1, 2, 4 và 4 mở rộng (nhà thầu Sinohydro Trung Quốc, liên danh Doosan Hàn Quốc - Mitsubishi Nhật Bản) trang bị lò hơi PC siêu tới hạn, chỉ đốt than bitum/á bitum nhập khẩu từ Indonesia và Úc. <strong>Chúng không thể đốt than antraxit Việt Nam một cách hiệu quả.</strong>
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Trung tâm Điện lực Duyên Hải (Trà Vinh) & Mông Dương 2 (Quảng Ninh)</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Cụm Duyên Hải 1, 3, 3 mở rộng (nhà thầu Trung Quốc) dùng lò hơi than phun đốt than nhập khẩu. Mông Dương 2 trớ trêu thay nằm ngay &quot;thủ phủ&quot; than Quảng Ninh nhưng là dự án BOT do tập đoàn AES (Mỹ) đầu tư với tổng thầu Doosan (Hàn Quốc), được thiết kế để đốt than bitum nhập khẩu từ Úc và Indonesia.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Kết quả: từ nước xuất khẩu than, Việt Nam trở thành một trong những nước nhập khẩu than lớn nhất thế giới, lượng than nhập khẩu dự kiến vọt lên <strong>50-70 triệu tấn/năm</strong> để nuôi sống các nhà máy điện này.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-14.jpg"
          alt="Khủng hoảng năng lượng và nhiệt điện than tại Australia"
          caption="Hình 14: Biến động chuỗi cung ứng than toàn cầu đẩy rủi ro về phía nước nhập khẩu"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Chuỗi cung ứng than không ổn định và nguyên nhân EVN liên tục báo lỗ:
        </ArticleParagraph>

        <ArticleParagraph>
          Than Úc theo giá FOB cảng Newcastle dao động 95-115 USD/tấn; cộng cước tàu và bảo hiểm về cảng VN là <strong>110-140 USD/tấn</strong>. Than nội địa hầm lò Vinacomin ngày càng đắt vì vỉa lộ thiên cạn kiệt, phải đào sâu hàng trăm mét.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-15.jpg"
          alt="Nhập khẩu than đá vượt 1 tỷ USD"
          caption="Hình 15: Kim ngạch nhập khẩu than đá của Việt Nam liên tục tăng vọt"
        />

        <ArticleParagraph>
          Các tập đoàn kiểm soát nguồn cung than thế giới gồm <strong>Glencore (Thụy Sĩ)</strong> — sở hữu mỏ thung lũng Hunter (Úc) và mạng lưới logistics toàn cầu; <strong>Whitehaven Coal & Yancoal</strong>. Ở VN, con buôn trung gian lớn nhất là <strong>Công ty Cổ phần Thuận Hải</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-16.jpg"
          alt="Glencore Australia video Tweet"
          caption="Hình 16: Glencore — Tập đoàn khai khoáng Thụy Sĩ chi phối nguồn cung than nhập khẩu của EVN"
        />

        <ArticleParagraph>
          Cơ cấu nguồn điện Q1/2025 chứng minh sự thật phũ phàng:
        </ArticleParagraph>

        <div className="p-4 rounded-xl border border-border/70 bg-card/60 space-y-2 text-xs sm:text-sm font-mono my-3">
          <div className="flex justify-between border-b border-border/40 pb-1">
            <span>Nhiệt điện than</span>
            <span className="font-bold text-amber-500">40,8 tỷ kWh (56,5%)</span>
          </div>
          <div className="flex justify-between border-b border-border/40 pb-1">
            <span>Thủy điện</span>
            <span className="font-bold text-blue-500">13,8 tỷ kWh (19,1%)</span>
          </div>
          <div className="flex justify-between border-b border-border/40 pb-1">
            <span>Năng lượng tái tạo (Mặt trời + Gió)</span>
            <span className="font-bold text-emerald-500">11,51 tỷ kWh (16,0%)</span>
          </div>
          <div className="flex justify-between border-b border-border/40 pb-1">
            <span>Turbine khí</span>
            <span className="font-bold text-purple-500">4,6 tỷ kWh (6,4%)</span>
          </div>
          <div className="flex justify-between">
            <span>Điện nhập khẩu</span>
            <span className="font-bold text-slate-400">1,33 tỷ kWh (1,8%)</span>
          </div>
        </div>

        <EvilEnergyPieChart />

        <ArticleParagraph>
          Tức là năng lượng tái tạo không bằng một góc điện than và thủy điện. Khi mặt trời lặn hoặc gió lặng, áp lực dồn hoàn toàn lên việc đốt than.
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Quy hoạch điện VIII: Bản kế hoạch thỏa hiệp và chiếc tròng mới mang tên LNG
        </ArticleParagraph>

        <ArticleParagraph>
          Quy hoạch điện VIII mở đường cho <strong>nhiệt điện khí LNG nhập khẩu</strong> từ Mỹ, Úc, Qatar. Đây là nhiên liệu hóa thạch đắt đỏ, biến VN từ phụ thuộc than sang phụ thuộc khí đốt quốc tế. Nhu cầu vốn lên tới <strong>135 tỷ USD</strong> đến năm 2030, mở toang cửa thị trường cho tư nhân và tập đoàn ngoại.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-17.jpg"
          alt="Phân biệt khí LPG, CNG, LNG"
          caption="Hình 17: Quy hoạch điện VIII chuyển dịch sang khí LNG nhập khẩu đầy rủi ro giá"
        />

        <ArticleParagraph>
          Đầu năm 2025, khi Trump trở lại Nhà Trắng, các ngân hàng lớn (BlackRock, JPMorgan, Citi, Morgan Stanley) ồ ạt rút khỏi liên minh GFANZ. Dòng vốn ESG tháo chạy gần 9 tỷ USD trong Q1/2025. Nếu JETP thành zombie, VN trói tương lai vào đây sẽ rơi vào cảnh &quot;xây giấc mơ trên nền xi măng vay nợ&quot;.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-18.jpg"
            alt="The Truth about Electric Cars | Lorenzo Makoy"
            caption="Hình 18: Sự thật về xe điện — Tại sao chúng không xanh như quảng cáo khi chạy bằng điện than"
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-19.jpg"
            alt="Why Electric Cars Are Worse for Your Health than Gas Cars in China | TIME"
            caption="Hình 19: Báo cáo của tạp chí TIME về nghịch lý xe điện tại các nước phụ thuộc vào nhiệt điện than"
            containerClassName="my-0"
          />
        </div>

        <MermaidDiagram
          title="SƠ ĐỒ: NGHỊCH LÝ NHIỆT ĐIỆN THAN & CHU TRÌNH 'XE XANH' GIẢ CẦY"
          description="Hành trình từ mỏ than Úc đến ổ cắm xe điện — Chuyển phát thải từ ống xả xe sang ống khói nhà máy than"
          chart={`
graph TD
    Mines["MỎ THAN THUNG LŨNG HUNTER ÚC / INDO<br/>Glencore, Whitehaven Coal"] -->|1. Vận tải biển FOB Newcastle 110-140 USD/tấn| CoalPlants["NHIỆT ĐIỆN THAN THẾ HỆ 2 Lò hơi PC<br/>Vĩnh Tân 1-2-4, Duyên Hải 1-3, Mông Dương 2"]
    
    CoalPlants -->|2. Đốt than bitum nhập khẩu 56.5% sản lượng điện| Grid["LƯỚI ĐIỆN QUỐC GIA EVN BÙ LỖ VÌ THAN ĐẮT<br/>Ngành năng lượng phát thải hơn 65% CO2 toàn quốc"]
    
    Grid -->|3. Năng lượng tái tạo chỉ chiếm 16%| Charger["TRẠM SẠC V-GREEN (CHIẾM DỤNG VỈA HÈ / EVN CẤP ĐIỆN)"]
    
    Charger -->|4. Cắm sạc Phương tiện xanh Net Zero| VinFastCar["XE ĐIỆN VINFAST (PIN LFP TRUNG QUỐC)"]
    
    VinFastCar -->|5. Bản chất thật sự| Truth["NGHỊCH LÝ: CÀNG CHẠY XE ĐIỆN CÀNG ĐỐT NHIỀU THAN ĐÁ<br/>Lưới điện Việt Nam ngày càng nâu đi chứ không hề xanh"]

    style Mines fill:#1e293b,stroke:#64748b,stroke-width:2px,color:#cbd5e1
    style CoalPlants fill:#292524,stroke:#f97316,stroke-width:2px,color:#fdba74
    style Grid fill:#1c1917,stroke:#eab308,stroke-width:2px,color:#fef08a
    style Charger fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#c7d2fe
    style VinFastCar fill:#052e16,stroke:#22c55e,stroke-width:2px,color:#86efac
    style Truth fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
`}
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 6: LÕI CÔNG NGHỆ & BỨC TƯỜNG TRỤ SẠC                 */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="giai-ma-cong-nghe-vinfast"
        title="6. Lõi Xe VinFast: Trái Tim, Bộ Não Trung Quốc & Bức Tường Trụ Sạc Độc Quyền"
        subtitle="Chuỗi cung ứng CATL, Gotion High-Tech, linh kiện Thâm Quyến và đặc quyền chiếm dụng vỉa hè"
        badge="Chuỗi cung ứng & Độc quyền"
        icon={CpuIcon}
      >
        <ArticleParagraph>
          Mỗi chiếc xe điện bán ra với danh nghĩa &quot;sản phẩm thuần Việt&quot; thực ra được nuôi sống bằng <strong>trái tim, bộ não và hệ thần kinh của Trung Quốc</strong>:
        </ArticleParagraph>

        <div className="space-y-3 my-4">
          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">1. Pin (Trái Tim Chiếc Xe): 100% Trung Quốc</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Ban đầu là <strong>CATL</strong>, gần đây là hợp đồng chiến lược với <strong>Gotion High-Tech</strong>. Nhà máy pin ở Vũng Áng (Hà Tĩnh) thực chất chỉ là nơi đóng gói (pack) các cell pin lại với nhau, còn lõi cell pin LFP và nguyên vật liệu 100% từ Gotion chuyển sang. Trung Quốc thống trị 70-85% thị phần chuỗi cung ứng pin toàn cầu.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">2. Hệ Thống Điện Tử & Cảm Biến: Hệ Sinh Thái Thâm Quyến</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Màn hình cảm ứng 15.6 inch (BOE), chip điều khiển ECU, hàng trăm cảm biến nhỏ li ti trên xe đều đến từ hệ sinh thái công nghiệp Thâm Quyến.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">3. Khung Thân Vỏ & Thiết Kế: Thuê Ngoài Phương Tây, Gia Công Quảng Đông</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Thuê studio <strong>Pininfarina (Ý)</strong> vẽ dáng, hợp tác <strong>Magna Steyr (Áo)</strong> phát triển khung gầm. Nhưng khi sản xuất hàng loạt, hàng ngàn chi tiết thép dập, nhựa, đèn, gương được đặt hàng gia công từ Quảng Đông chở về Hải Phòng lắp ráp để tối ưu chi phí.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-20.png"
            alt="Lắp ráp cell pin và hệ thống điện tử"
            caption="Hình 20: Cell pin và hệ thống điện tử trên xe VinFast phụ thuộc hoàn toàn vào chuỗi cung ứng Trung Quốc"
            containerClassName="my-0"
          />
          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-21.png"
            alt="Khung gầm và chi tiết dập thân vỏ"
            caption="Hình 21: Nhà máy Hải Phòng là công xưởng lắp ráp OEM quy mô lớn các linh kiện nhập khẩu"
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Không ai chê VinFast lệ thuộc vào chuỗi cung ứng TQ vì cả thế giới đều dùng TQ làm công xưởng, nhưng đi tuyên truyền rằng đây là &quot;sản phẩm thuần Việt&quot; là sự bất lương với người tiêu dùng. Hơn nữa, chất lượng xe VinFast liên tục dính lỗi phần mềm, pin, tự động lùi xe nhưng đều bị truyền thông bưng bít (có thể xem các phân tích chi tiết của u/albert1165 trên r/VinFastComm).
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Đặc quyền thuế phí và Cuộc chơi chiếm dụng hạ tầng trụ sạc:
        </ArticleParagraph>

        <ArticleParagraph>
          Chính phủ ban hành Nghị định 10/2022/NĐ-CP miễn 100% lệ phí trước bạ cho xe điện, rồi tiếp tục gia hạn thêm 2 năm đến 2027 theo kiến nghị lobby của VinFast. VinFast là hãng duy nhất có đầy đủ dải sản phẩm sẵn sàng hưởng trọn gói ưu đãi thuế này.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-22.jpg"
          alt="Tranh biếm họa về sự câu kết chính sách và ưu đãi độc quyền"
          caption="Hình 22: Đặc quyền chính sách dọn đường thảm đỏ cho xe điện VinFast"
        />

        <ArticleParagraph>
          Về hạ tầng trụ sạc: VinFast được &quot;bật đèn xanh&quot; phủ sóng thần tốc từ TTTM Vincom, Vinhomes, bãi đỗ xe công cộng, lề đường, vỉa hè đến các cây xăng Petrolimex và liên kết cấp điện trực tiếp với EVN — những đặc quyền mà không một đối thủ nước ngoài nào có thể mơ tới.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-23.png"
          alt="Hạ tầng trạm sạc V-GREEN"
          caption="Hình 23: Mạng lưới trạm sạc V-GREEN chiếm dụng không gian công cộng và đất vỉa hè đô thị"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Đối thủ của VinFast: Cuộc chiến không cân sức
        </ArticleParagraph>

        <ArticleParagraph>
          - <strong>Nhóm xe sang (Porsche, Mercedes):</strong> Chỉ xây trạm sạc dạng &quot;charging lounge&quot; phục vụ nhóm khách siêu giàu, số lượng đếm trên đầu ngón tay.<br />
          - <strong>Nhóm cung cấp sạc độc lập (EBOOST, EVGO):</strong> Cố gắng xây mạng lưới mở nhưng quy mô quá nhỏ bé so với cam kết 10.000 tỷ của V-GREEN.
        </ArticleParagraph>

        <ArticleParagraph>
          Và điểm chí mạng: <strong>Xe hãng khác có được sạc ở trạm VinFast không?</strong> Câu trả lời dứt khoát là <strong>KHÔNG</strong>. Dù trụ sạc dùng chuẩn quốc tế CCS2 và Type 2, VinFast khóa bằng phần mềm để tạo ra &quot;khu vườn có tường bao&quot;, gây ra nỗi sợ hãi hữu hình cho bất kỳ ai muốn mua xe của Hyundai, Kia, BYD: <em>&quot;Liệu đi xa có chỗ sạc không?&quot;</em>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-24.png"
          alt="Bức tường trụ sạc độc quyền"
          caption="Hình 24: Bức tường trụ sạc độc quyền bít cửa cạnh tranh của các hãng xe điện quốc tế tại Việt Nam"
        />

        <MermaidDiagram
          title="SƠ ĐỒ: BÓC TÁCH GIẢI PHẪU LINH KIỆN & BỨC TƯỜNG TRỤ SẠC VINFAST"
          description="Chuỗi cung ứng lệ thuộc hoàn toàn vào Trung Quốc và vũ khí khóa phần mềm hạ tầng sạc"
          chart={`
graph TD
    subgraph SupplyChain["GIẢI PHẪU XE VINFAST (SẢN PHẨM THUẦN VIỆT?)"]
        P1["PIN: 100% Trung Quốc<br/>Cell pin LFP từ Gotion High-Tech và CATL<br/>Nhà máy Hà Tĩnh chỉ đóng gói pack"]
        P2["BỘ NÃO ĐIỆN TỬ: Thâm Quyến<br/>Màn hình BOE, chip ECU, cảm biến<br/>Hệ sinh thái công nghiệp Trung Quốc"]
        P3["THÂN VỎ: Dập khuôn Quảng Đông<br/>Thuê Pininfarina Ý vẽ kiểu dáng<br/>Magna Steyr Áo vẽ khung gầm trên giấy"]
        P4["NHÀ MÁY HẢI PHÒNG<br/>Công xưởng lắp ráp OEM quy mô lớn"]
    end

    subgraph ChargingWall["BỨC TƯỜNG TRỤ SẠC ĐỘC QUYỀN V-GREEN"]
        W1["Chuẩn sạc quốc tế CCS2 / Type 2"] --> W2["Khóa bằng PHẦN MỀM<br/>Chỉ nhận diện và cấp điện cho xe VinFast"]
        W2 --> W3["Tạo nỗi sợ cho người mua BYD, Hyundai, Porsche<br/>Đi xa liệu có chỗ sạc không?"]
    end

    P1 --> P4
    P2 --> P4
    P3 --> P4
    P4 --> W1

    style SupplyChain fill:#09090b,stroke:#f59e0b,stroke-width:2px
    style ChargingWall fill:#09090b,stroke:#ef4444,stroke-width:2px
    style P1 fill:#1e293b,stroke:#f59e0b,color:#fde68a
    style P2 fill:#1e293b,stroke:#3b82f6,color:#93c5fd
    style P3 fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style P4 fill:#052e16,stroke:#10b981,color:#a7f3d0
    style W1 fill:#1e1b4b,stroke:#6366f1,color:#c7d2fe
    style W2 fill:#450a0a,stroke:#ef4444,color:#fca5a5
    style W3 fill:#78350f,stroke:#f59e0b,color:#fef3c7
`}
        />
      </ArticleSection>
    </div>
  );
}
