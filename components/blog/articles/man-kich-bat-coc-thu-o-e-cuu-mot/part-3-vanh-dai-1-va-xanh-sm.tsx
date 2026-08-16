"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CarIcon,
  ScaleIcon,
  EyeIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  LayersIcon,
  BuildingIcon,
  UsersIcon,
  GlobeIcon,
  TrendingDownIcon,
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
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";
import { EvilTransitRadarChart } from "../../diagrams/evil-charts/evil-transit-radar-chart";

export function Part3VanhDai1VaXanhSM() {
  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------ */}
      {/* SECTION 7: VÀNH ĐAI 1 - MÀN KỊCH ĐÓN ĐƯỜNG                  */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="vanh-dai-1-man-kich-don-duong"
        title="7. Vành đai 1: Màn kịch bắt cóc Thủ đô để dọn đường cho VinFast"
        subtitle="Biến trung tâm 36 phố phường thành phòng thí nghiệm xã hội cưỡng bức và tước đoạt phương tiện mưu sinh duy nhất"
        badge="Cưỡng chế Đô thị"
        icon={CarIcon}
      >
        <ArticleParagraph>
          <strong>Vành đai 1</strong> đó không phải là một con đường cao tốc trên trời. Nó là một tuyến đường vành đai lâu đời nhất, chạy xuyên qua những quận lõi, đông đúc và chật chội nhất của Hà Nội: Xã Đàn, Ô Chợ Dừa, Đại Cồ Việt, Trần Khát Chân... Đây chính là trái tim, là trung tâm hành chính, thương mại, và là nơi sinh sống của hàng triệu người.
        </ArticleParagraph>

        <ArticleParagraph>
          Toàn bộ khu vực nằm bên trong cái vành đai này là khu phố cổ, khu 36 phố phường, những con ngõ nhỏ chỉ vừa một chiếc xe máy lách qua, và những khu tập thể cũ. Giao thông ở đây là một cơn ác mộng: đường nhỏ, ngõ sâu, mật độ dân số khủng khiếp. Phương tiện di chuyển gần như duy nhất và hiệu quả nhất trong cái mê cung này chính là <strong>xe máy</strong>. Nó là kế sinh nhai của người bán hàng, là công cụ để shipper len lỏi giao đồ ăn, là phương tiện cho nhân viên văn phòng đi làm, cho phụ huynh đưa đón con đi học.
        </ArticleParagraph>

        <ArticleParagraph>
          Xe buýt có, nhưng chỉ chạy được ở các trục đường lớn và thường xuyên kẹt cứng. Còn tàu điện Cát Linh - Hà Đông chỉ chạy ở rìa ngoài, không phục vụ trực tiếp cho khu vực lõi này. Nói tóm lại, cấm xe máy ở khu vực Vành đai 1 chẳng khác nào <strong>chặt đi đôi chân của cả một thành phố</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-25.png"
          alt="Bản đồ quy hoạch cấm xe máy Vành Đai 1"
          caption="Hình 25: Ranh giới Vành Đai 1 — Khu vực lõi giao thông và sinh kế của hàng triệu người dân Hà Nội"
        />

        <ArticleParagraph>
          Bây giờ, hãy lồng cái kế hoạch cấm xe máy vào bối cảnh này. Lộ trình được đưa ra là đến năm 2026, sẽ cấm xe máy chạy xăng lưu thông bên trong Vành đai 1, sau đó là VĐ2, VĐ3. Khi lệnh cấm có hiệu lực, hàng triệu người dân sống và làm việc trong khu vực lõi này sẽ đứng trước một lựa chọn cưỡng bức:
        </ArticleParagraph>

        <div className="space-y-2.5 my-3">
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              1. <strong>Đi bộ hoặc đi xe đạp?</strong> Bất khả thi với khoảng cách xa và thời tiết khắc nghiệt Hà Nội, hè thì nóng như cái lò, đông lạnh tựa Bắc Cực.
            </div>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              2. <strong>Đi xe buýt?</strong> Mạng lưới xe buýt không đủ bao phủ các ngõ nhỏ, và sẽ trở nên quá tải, kẹt cứng hơn khi lượng người dùng tăng đột biến.
            </div>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              3. <strong>Mua ô tô?</strong> Một ý tưởng điên rồ. Khu vực này không có chỗ để đỗ xe, và việc lái ô tô trong các con phố nhỏ chẳng khác nào tự sát.
            </div>
          </ArticleCard>
          <ArticleCard variant="amber">
            <div className="text-xs sm:text-sm text-foreground font-semibold">
              4. <strong>Chuyển sang xe máy điện:</strong> Đây chính là lối thoát duy nhất mà chính sách đang dồn người dân vào.
            </div>
          </ArticleCard>
        </div>

        <MermaidDiagram
          title="SƠ ĐỒ: MÊ CUNG VÀNH ĐAI 1 & BẪY CƯỠNG CHẾ 4 LỰA CHỌN"
          description="Chính sách dồn hàng triệu người dân vào ngõ cụt để buộc phải chọn hệ sinh thái VinFast"
          chart={`
graph TD
    Ban["LỆNH CẤM XE MÁY XĂNG VÀNH ĐAI 1 (2026)<br/>(Cắt đứt huyết mạch 36 phố phường)"] --> Trap{"Bẫy Cưỡng Chế 4 Lựa Chọn"}
    
    Trap --> C1["1. Đi bộ / Xe đạp<br/>❌ Hè nóng như lò, đông rét cắt da, khoảng cách xa"]
    Trap --> C2["2. Đi xe buýt<br/>❌ Kẹt cứng giờ cao điểm, không len lỏi vào ngõ nhỏ"]
    Trap --> C3["3. Mua ô tô cá nhân<br/>❌ Không có chỗ đỗ xe phố cổ, tự sát giao thông"]
    Trap --> C4["4. Chuyển sang Xe máy điện<br/>👉 LỐI THOÁT DUY NHẤT ĐƯỢC DỌN SẴN"]

    C4 --> Monopolist["RƠI VÀO HỆ SINH THÁI VINFAST / V-GREEN<br/>• Mua xe giá đắt + Trả phí thuê pin cố định hàng tháng<br/>• Độc quyền mạng lưới trạm sạc phủ sẵn trong từng con ngõ"]

    style Ban fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
    style Trap fill:#78350f,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style C1 fill:#1e293b,stroke:#64748b,color:#cbd5e1
    style C2 fill:#1e293b,stroke:#64748b,color:#cbd5e1
    style C3 fill:#1e293b,stroke:#64748b,color:#cbd5e1
    style C4 fill:#14532d,stroke:#22c55e,stroke-width:2px,color:#bbf7d0
    style Monopolist fill:#022c22,stroke:#10b981,stroke-width:2px,color:#a7f3d0
`}
        />

        <ArticleParagraph>
          Và khi người dân lao động từ chạy xe ôm, bán hàng rong, làm công sở bị buộc phải chuyển sang xe máy điện, họ nhìn ra thị trường và thấy một bức tranh đã được sắp đặt sẵn: <strong>VinFast</strong> sở hữu mạng lưới trạm đổi pin và trạm sạc dày đặc, độc quyền phủ sẵn trong từng con ngõ, từng khu chung cư, cửa hàng tiện lợi. Trong khi Honda, Yamaha vẫn loay hoay với bài toán pin thì VinFast đã có sẵn hệ sinh thái.
        </ArticleParagraph>

        <ArticleParagraph>
          Việc cấm xe máy chạy xăng trong Vành đai 1 không chỉ là chính sách môi trường. <strong>Chính sách này đem lợi ích của hàng triệu người để hy sinh cho lợi ích nhóm của một vài kẻ đầu sỏ.</strong> Nó là một hành động dọn sạch thị trường có chủ đích: tiêu diệt đối thủ lớn nhất là hàng triệu chiếc xe máy xăng đang hoạt động, tạo ra một thị trường bị cưỡng bức và chìa ra giải pháp duy nhất là VinFast.
        </ArticleParagraph>

        <ArticleParagraph>
          Cái &quot;đặc quyền&quot; ở đây là biến cả một trung tâm kinh tế - xã hội quan trọng nhất của thủ đô thành một <strong>phòng thí nghiệm xã hội</strong>. Người dân bước vào hệ sinh thái đó phải trả giá cắt cổ cho chiếc xe, hàng tháng cõng tiền thuê pin gặm thẳng vào thu nhập bấp bênh hàng ngày, chưa kể chi phí hành chính đăng ký xe mới.
        </ArticleParagraph>

        <ArticleParagraph>
          Lựa chọn xe điện giá rẻ Trung Quốc là cái bẫy còn tàn khốc hơn: pin sạc cố định 8 tiếng (mất 8 tiếng thu nhập), người ở trọ không có chỗ cắm sạc qua đêm, xe ọp ẹp nằm đường liên tục.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-26.png"
          alt="Hình ảnh người lao động nghèo và gánh nặng phương tiện"
          caption="Hình 26: Người lao động bị ép vứt bỏ tài sản đang hoạt động tốt để nộp 'tiền tô' cho hệ thống"
        />

        <ArticleParagraph>
          Một chế độ nhân danh công nông mà lại dùng chính sách đè nẹt giai cấp công nhân, tạo ra sự độc quyền và bất bình đẳng còn hơn cả những xã hội tư bản sơ khai thời Marx. Thay vì kiểm soát khí thải Euro 5/6 và cấm xe cũ nát, họ chọn căn bệnh <strong>&quot;quản không được thì cấm&quot;</strong>, xiết cổ luôn cả ông chú chạy xe ôm đầu đường.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-27.png"
          alt="Bất bình đẳng chính sách"
          caption="Hình 27: Căn bệnh quản không được thì cấm đè nặng lên vai người nghèo"
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 8: THỰC THI ANPR & BÓC LỘT XANH SM                  */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="giam-sat-anpr-hop-dong-no-le"
        title="8. UBND Hà Nội thực thi chính sách thế nào? Giám sát ANPR 2.100 tỷ và Hợp đồng nô lệ Xanh SM"
        subtitle="Mạng lưới camera nhận diện biển số tự động phạt nguội qua VNeID và cơ chế bào tiền tài xế công nghệ"
        badge="Thực thi & Bóc lột"
        icon={ScaleIcon}
      >
        <ArticleParagraph>
          Một người thợ xây ở Hà Đông sáng chạy xe máy vào công trình ở Hoàn Kiếm sẽ bị xử lý như thế nào? Bộ máy quyền lực kết hợp hai phương pháp: <strong>bạo lực kiểu cũ và giám sát công nghệ cao</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Ban đầu là lập chốt chặn bắt tại các cửa ngõ lớn (Xã Đàn, Đại Cồ Việt, Ô Chợ Dừa, Trần Khát Chân) để tạo hiệu ứng răn đe thị giác. Nhưng đòn chính, hiệu quả và tàn nhẫn hơn là <strong>&quot;chơi công nghệ rồi đớp tiền ngân sách&quot;</strong>:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-28.png"
          alt="Hệ thống camera giám sát thông minh ANPR"
          caption="Hình 28: Công cụ giám sát bằng công nghệ ANPR tự động quét biển số xe máy"
        />

        <ArticleParagraph>
          Mạng lưới camera nhận dạng biển số tự động (ANPR) kết nối trực tiếp với trung tâm dữ liệu. Xe máy xăng đi qua &quot;ranh giới ảo&quot; sẽ bị tự động ghi nhận và gửi phiếu phạt nguội về nhà, hoặc cưỡng ép trừ thẳng từ tài khoản ngân hàng liên kết số CCCD định danh mức 2. Không nộp phạt sẽ bị chặn đăng kiểm và gia hạn bằng lái.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-29.jpg"
          alt="Hệ thống VETC và thu phí phạt nguội tự động"
          caption="Hình 29: Cơ chế tự động trừ tiền tương tự hệ thống VETC trên các tuyến cao tốc"
        />

        <ArticleParagraph>
          Gói thầu mua sắm camera và phần mềm trị giá <strong>2.100 tỷ đồng ban đầu</strong> là miếng bánh béo bở rơi vào thế chân vạc quen mặt: <strong>Viettel, FPT, và VNPT</strong> cùng vô số công ty sân sau thầu phụ. Nguy cơ lớn là các hệ thống chắp vá không đồng bộ giữa Bộ Công an và Sở GTVT, trở thành hố đen ngân sách chi phí bảo trì và khiến dữ liệu cá nhân hàng triệu người bị rò rỉ ra ngoài.
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          So sánh với thế giới: Không có thành phố văn minh nào cấm xe xăng bất thình lình như Hà Nội
        </ArticleParagraph>

        <ArticleParagraph>
          - <strong>London:</strong> Công bố Vùng phát thải cực thấp (ULEZ) trước cả chục năm, đánh phí xe bẩn thay vì cấm tiệt, và đã có hệ thống tàu điện ngầm (Tube) tốt nhất thế giới hàng thập kỷ trước.<br />
          - <strong>Paris:</strong> Áp dụng hệ thống tem Crit&apos;Air với lộ trình dài hạn, dựa trên hệ thống Métro và RER dày đặc.<br />
          - <strong>Bắc Kinh:</strong> Không hề cấm ô tô xăng đột ngột. Về xe máy, họ mất hàng thập kỷ từ 1986 hạn chế VĐ3 rồi đến năm 2000 mở ra VĐ4. Về ô tô, họ dùng cơ chế quay xổ số biển số xe xăng và trợ cấp đổi xe điện để người dân tự nguyện chọn lựa.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-30.png"
          alt="Bản đồ tàu điện ngầm Bắc Kinh"
          caption="Hình 30: Hạ tầng Metro Bắc Kinh gồm 29 tuyến dài 880km, 523 nhà ga vận chuyển 10 triệu lượt người/ngày"
        />

        <ArticleParagraph>
          Bắc Kinh có hơn 2.200 tuyến xe buýt với gần 30.000 xe điện hóa, quy hoạch đô thị theo định hướng giao thông công cộng (TOD) — xây nhà xoay quanh ga tàu điện. Còn cách làm của Hà Nội là <strong>chặt chân người ta trước, rồi đưa cho cặp nạng ọp ẹp (xe buýt hiện tại) và bảo &quot;giờ thì đi đi&quot;</strong> để dọn đường cho một Chaebol đang thoi thóp.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-31.png"
            alt="Quy hoạch đô thị TOD Bắc Kinh"
            caption="Hình 31: Quy hoạch định hướng giao thông công cộng TOD tại Bắc Kinh"
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-32.png"
            alt="Sự tương phản hạ tầng giao thông"
            caption="Hình 32: Hà Nội chọn con đường cưỡng bức tắt để giải cứu doanh nghiệp thay vì đầu tư hạ tầng công cộng thực chất"
            containerClassName="my-0"
          />
        </div>

        <EvilTransitRadarChart />

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Sự thật doanh số VinFast và Bản hợp đồng nô lệ Xanh SM:
        </ArticleParagraph>

        <ArticleParagraph>
          VinFast công bố giao 36.330 xe điện toàn cầu trong Q1/2025. Nhưng phần rất lớn không phải bán cho khách cá nhân bên ngoài mà bán cho <strong>Xanh SM</strong> (công ty taxi điện của ông Phạm Nhật Vượng) — nghiệp vụ chuyển túi tay trái sang tay phải để làm đẹp báo cáo tài chính.
        </ArticleParagraph>

        <ArticleParagraph>
          Doanh số quốc tế chỉ là bánh vẽ PR:
        </ArticleParagraph>

        <div className="space-y-2.5 my-3">
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              - <strong>Indonesia:</strong> Xuất 2.500 xe tạm ra cảng để ghi nhận doanh số quốc tế rồi quay đầu ghi lỗ.<br />
              - <strong>Philippines:</strong> Mở 6 đại lý trưng bày kiểu tủ kính, không có doanh số thực.<br />
              - <strong>Mỹ:</strong> Đóng toàn bộ showroom trực tiếp D2C ở California vì chi phí vận hành quá cao, chuyển sang nhượng quyền đại lý cắt giảm biên lợi nhuận.<br />
              - <strong>Châu Âu:</strong> Xe VF8 bị truyền thông Mỹ và Đức bóc là thảm họa phần mềm, chi phí bảo hành và recall hàng triệu USD treo trên đầu.
            </div>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Trong nước, để đạt mục tiêu 200.000 xe/năm 2025 (chiếm 40% thị phần), VinFast bắt buộc phải ép cung qua fleet Xanh SM. Tháng 5/2025, các video của kênh Youtube &quot;Anh Síp&quot; (<em>Đừng dại dột vào chạy Xanh SM</em>, <em>Nghỉ Xanh SM là việc làm đúng đắn nhất của tôi</em>) đã phơi bày sự thật về thu nhập còm cõi của tài xế.
        </ArticleParagraph>

        <ArticleParagraph>
          Sau ngày 11/7/2025, Xanh SM áp dụng &quot;bộ quy tắc ứng xử&quot; mới với <strong>4 loại phạt tiền tàn nhẫn</strong>:
        </ArticleParagraph>

        <div className="space-y-3 my-4">
          <ArticleCard variant="red">
            <div className="font-bold text-rose-500 text-sm font-mono">1. Phạt tiền nếu không nghe lời</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Hủy cuốc vì xe hư/trễ giờ/khách nhầm bị phạt <strong>200.000đ/lần</strong>; 3 lần mất hết thưởng tuần. GPS sai, vuốt nhầm app, quên bảo dưỡng đúng hạn đều bị trừ tiền túi và khóa app.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="red">
            <div className="font-bold text-rose-500 text-sm font-mono">2. Tài xế bảo vệ xe như con ruột nhưng không được sở hữu</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Xe trầy móp, trễ bảo trì, sạc sai cách, pin dưới 20% tài xế phải tự đền. Bị cắt hợp tác phải chịu trừ tiền cọc và chi phí vận chuyển xe ngược về bãi.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="red">
            <div className="font-bold text-rose-500 text-sm font-mono">3. Chạy ít bị phạt, không năng suất là đuổi</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Tỷ lệ nhận cuốc phải trên 70%, dưới mức này bị trừ 100.000–200.000đ/tuần. Chạy dưới 5 cuốc/ngày 3 tuần liên tiếp bị đuổi khỏi hệ thống.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="red">
            <div className="font-bold text-rose-500 text-sm font-mono">4. Muốn hủy hợp đồng cũng phải nộp thêm tiền</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Không bàn giao đúng giờ phạt thêm 500.000đ, trừ thẳng vào ví điện tử. Không bảo hiểm, không công đoàn — tài xế là lao động số hóa bị bóc lột bằng hệ thống thưởng phạt tự động.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <MermaidDiagram
          title="SƠ ĐỒ: BẢN HỢP ĐỒNG NÔ LỆ & 4 ĐÒN PHẠT TIỀN XANH SM"
          description="Cơ chế bào tiền tài xế công nghệ bằng app, thuật toán và hệ thống phạt tự động trừ thẳng vào ví"
          chart={`
graph TD
    Driver["TÀI XẾ CÔNG NGHỆ XANH SM<br/>Lao động nghèo, gói vay mua xe 3.000 tỷ"] --> App["HỆ THỐNG APP VÀ THUẬT TOÁN ĐIỀU PHỐI"]
    
    App --> F1["1. Phạt Không Nghe Lời<br/>• Hủy cuốc: 200.000đ/lần<br/>• Lỗi GPS hoặc vuốt nhầm: Trừ tiền<br/>• 3 lần: Mất sạch thưởng tuần"]
    App --> F2["2. Đền Rủi Ro Xe Của Hãng<br/>• Trầy xước, móp xe: Tự bỏ tiền đền<br/>• Sạc sai hoặc pin dưới 20%: Phạt nặng<br/>• Cắt hợp tác: Trừ cọc + phí kéo xe"]
    App --> F3["3. Ép KPI Năng Suất<br/>• Nhận cuốc dưới 70%: Trừ 100-200k/tuần<br/>• Chạy dưới 5 cuốc/ngày: Đuổi việc<br/>• Chạy để sống sót khỏi bị xóa app"]
    App --> F4["4. Phạt Khi Rút Lui<br/>• Không đủ giấy tờ: Mất trắng cọc<br/>• Trả xe trễ: Phạt hơn 500.000đ<br/>• Cấn sạch tiền không cần ra tòa"]

    F1 --> Wallet["TỰ ĐỘNG TRỪ VÍ ĐIỆN TỬ HOẶC TÀI KHOẢN NGÂN HÀNG<br/>Đánh thuế trên sự nghèo khổ"]
    F2 --> Wallet
    F3 --> Wallet
    F4 --> Wallet

    style Driver fill:#1e293b,stroke:#64748b,stroke-width:2px,color:#cbd5e1
    style App fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f5d0fe
    style F1 fill:#450a0a,stroke:#ef4444,color:#fca5a5
    style F2 fill:#450a0a,stroke:#ef4444,color:#fca5a5
    style F3 fill:#450a0a,stroke:#ef4444,color:#fca5a5
    style F4 fill:#450a0a,stroke:#ef4444,color:#fca5a5
    style Wallet fill:#7f1d1d,stroke:#f43f5e,stroke-width:2px,color:#ffe4e6
`}
        />
      </ArticleSection>
    </div>
  );
}
