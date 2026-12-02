"use client";

import {
  FactoryIcon,
  DropletsIcon,
  FlameIcon,
  CompassIcon,
  ScaleIcon,
  ShipIcon,
  DollarSignIcon,
  AlertTriangleIcon,
  SparklesIcon,
  ShieldAlertIcon,
  SwordsIcon,
  Building2Icon,
  UserCheckIcon,
  ZapIcon,
  GlobeIcon,
  LandmarkIcon,
  TrendingUpIcon,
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
import { Badge } from "@/components/panelui/badge";

export function Part3HoaKy() {
  return (
    <>
      {/* ================================================================== */}
      {/* P3.1: SỰ TRỖI DẬY CỦA ĐẾ QUỐC HOA KỲ — CÔNG NGHIỆP & HỌC THUYẾT MONROE */}
      {/* ================================================================== */}
      <ArticleSection
        id="troi-day-hoa-ky-monroe"
        sectionBadge="P3.1"
        badge="Phần 3: Đế quốc Hoa Kỳ"
        icon={FactoryIcon}
        title="3.1. Sự Trỗi Dậy Hoa Kỳ & Học Thuyết Monroe 'Sân Sau'"
        subtitle="Cỗ máy công nghiệp hóa không đối thủ, kiểm soát tài nguyên Nam Mỹ và các cuộc khủng hoảng pháo hạm 1895–1903."
      >
        {/* --- Ý 1: BA LÀN SÓNG NHẬP CƯ & MIỀN ĐẤT HỨA --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            1. Ba Làn Sóng Nhập Cư & Cái Bẫy Nợ &quot;Đất Miễn Phí&quot; Miền Viễn Tây
          </h3>
        </div>

        <ArticleParagraph>
          Trong khi Bolívar mài gươm đánh nhau ở dải Andes, phía bắc bán cầu một cỗ máy khổng lồ bắt đầu tăng tốc. Những lá thư <em>&quot;America Letters&quot;</em> gửi về các làng quê châu Âu đói rách mang theo tờ 5 đô la và lời nhắn ma mị: <strong>&quot;Ở đây anh ăn thịt 3 bữa một ngày, không phải ngả nón chào thằng bá tước nào cả!&quot;</strong> đã thổi bùng làn sóng di cư vô tiền khoáng hậu.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-54.webp"
          alt="Immigrants on Steerage Deck 1887"
          caption="Khoang hầm Steerage: Dân nghèo Ireland và Đức bán cả gia tài mua vé tàu giá 5 bảng Anh vượt Đại Tây Dương." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-55.jpg"
          alt="Steerage passengers America"
          caption="Hàng ngàn người chen chúc dưới boong tàu ẩm thấp, mang theo ước mơ đổi đời tại miền đất hứa." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-56.jpg"
          alt="Immigrant Ship Coffin Ships"
          caption="&quot;Coffin Ships&quot; (Tàu quan tài): Dịch sốt chấy rận và thương hàn cướp đi sinh mạng của hàng ngàn di dân trên biển." containerClassName="my-0"
        />
        </div>

        {/* 3 Thành phần nhập cư */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <div className="font-bold text-amber-400 text-sm mb-1">Loại 1: Tiểu Địa Chủ</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Theo <em>Homestead Act 1862</em> nhận 160 mẫu đất cằn cỗi Great Plains. Sống trong nhà hầm bằng cỏ (<em>Sod House</em>), đốt phân bò khô sưởi ấm, cắn răng vay nợ mua máy móc nông nghiệp.
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <div className="font-bold text-rose-400 text-sm mb-1">Loại 2: &quot;Nô Lệ Da Trắng&quot;</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Lao động khế ước (<em>Indentured Servants</em>) bán thân 5-7 năm không lương để trả tiền vé tàu. Làm phu đào kênh, lát đường sắt, gia công kéo sợi tại nhà (<em>Putting-out system</em>).
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <div className="font-bold text-sky-400 text-sm mb-1">Loại 3: Tư Bản & Cổ Cồn Trắng</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thương nhân hàng hải (<em>Merchant Princes</em>) kiếm tiền từ Tam giác Thương mại nô lệ, giới luật sư Phố Wall thiết kế hiến pháp và luật pháp bảo vệ tối đa quyền tư hữu tài sản.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-57.jpg"
          alt="Pioneer Family Sod House Kansas"
          caption="Gia đình người khai hoang bên căn nhà Sod House ở Kansas — Bão tuyết mùa đông và bầy châu chấu ăn sạch mùa màng." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-58.webp"
          alt="19th-Century Homesteader Sod House"
          caption="Căn nhà đất hầm Sod House: Nơi ở thô sơ dựng từ những tảng đất cỏ cắt vụn giữa đồng cỏ bạt ngàn." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-59.jpg"
          alt="Homestead Act Poster"
          caption="Áp phích quảng cáo Đạo luật Định cư Homestead Act 1862 — Mồi nhử đất miễn phí thu hút hàng triệu di dân." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-60.jpg"
          alt="John Deere Steel Plow"
          caption="Cày thép đánh bóng John Deere 1837 — Phát minh cứu cánh cắt đứt rễ cỏ dai như da trâu vùng Great Plains." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-61.jpg"
          alt="McCormick Reaper Machine"
          caption="Máy gặt cơ khí McCormick — Giải phóng sức lao động và đẩy năng suất thu hoạch lúa mì lên gấp 10 lần." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-62.jpg"
          alt="Sears Roebuck Catalogue 1897"
          caption="Danh mục bưu chính Sears, Roebuck & Co. — Cuốn &quot;kinh thánh tiêu dùng&quot; kết nối mọi trang trại hẻo lánh với công nghiệp." containerClassName="my-0"
        />
        </div>

        {/* Cưỡng bức công nghệ */}
        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Động cơ tiêu dùng cưỡng bức nuôi lớn nền công nghiệp Mỹ</h4>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Khác với tá điền Nam Mỹ không có tiền, tiểu địa chủ Mỹ buộc phải vay nợ mua <strong>cày thép John Deere, máy gặt cơ khí McCormick, súng lục Colt, và đặt hàng qua cuốn danh mục bưu chính khổng lồ của Sears Roebuck</strong>.
            </p>
            <p>
              Nông nghiệp nuôi sống công nghiệp, công nghiệp trang bị cho nông nghiệp. Áp lực trả nợ ngân hàng đã biến hàng triệu hộ nông dân thành thị trường tiêu thụ nội địa khổng lồ nhất hành tinh.
            </p>
          </div>
        </ArticleCard>

        {/* --- Ý 2: ĂN CẮP BẢN QUYỀN & NHÀ MÁY SLATER MILL --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            2. Vụ Trộm Công Nghệ Dệt Slater Mill & Thị Trấn Công Ty Khép Kín
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1789, nước Mỹ treo thưởng 100 bảng vàng và Alexander Hamilton tổ chức mạng lưới săn đầu người quốc tế để ăn cắp công nghệ dệt may Anh. <strong>Samuel Slater</strong> — một thợ dệt trẻ người Anh — đã ghi nhớ toàn bộ từng bánh răng của cỗ máy dệt <em>Arkwright Water Frame</em> trong đầu, cải trang thành nông dân trốn sang Mỹ để nhận lời mời chia sẻ cổ phần (<em>Equity</em>) từ nhà tư bản <strong>Moses Brown</strong>.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-64.jpg"
          alt="Samuel Slater Father of American Manufactures"
          caption="Samuel Slater — Bị Anh Quốc gọi là &quot;Kẻ phản bội Slater&quot;, nhưng Tổng thống Jackson tôn xưng là &quot;Cha đẻ công nghiệp Mỹ&quot;." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-65.jpg"
          alt="Inside Slater Mill"
          caption="Bên trong Slater Mill ở Rhode Island — Nhà máy kéo sợi bông chạy bằng sức nước đầu tiên của nước Mỹ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-66.jpg"
          alt="Child Labor Cotton Mill Lewis Hine"
          caption="Lao động trẻ em trong xưởng dệt: Ngón tay nhỏ bé của các em nhỏ làm việc đứng máy nối chỉ suốt 12-14 tiếng mỗi ngày." containerClassName="my-0"
        />
        </div>

        <ArticleCard variant="amber">
          <h4 className="font-bold text-foreground mb-2">Mô hình Company Town & Bẫy nợ phiếu mua hàng (Scrip)</h4>
          <ArticleParagraph>
            Slater không trả tiền mặt mà trả bằng <strong>Phiếu mua hàng (Scrip)</strong> chỉ có giá trị tại cửa hàng công ty do chính hắn làm chủ. Tiền lương công nhân lại chui tọt vào túi chủ xưởng. Khi tiêu quá tay, công nhân nợ công ty và bị luật pháp bảo vệ chủ nợ trói chặt cả gia đình vào nhà máy suốt đời.
          </ArticleParagraph>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-67.jpg"
          alt="Lowell Mill Girls Massachusetts"
          caption="Hệ thống Waltham-Lowell: Hàng ngàn cô gái &quot;Mill Girls&quot; vận hành máy dệt chạy điện, khai sinh ngành may mặc sẵn (Ready-made clothing)"
        />

        {/* --- Ý 3: NGÂN HÀNG BARING BROTHERS & VÒNG TRÒN MA QUỶ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            3. Ngân Hàng London Baring Brothers & Vòng Tròn Ma Quỷ (The Devil&apos;s Circle)
          </h3>
        </div>

        <ArticleParagraph>
          Sau chiến tranh 1812, gia tộc ngân hàng quyền lực nhất thế giới <strong>Baring Brothers (London)</strong> nhận ra &quot;Mỹ là con nợ ngon hơn là kẻ thù&quot;. Baring đứng ra bao tiêu trái phiếu xây dựng <strong>Kênh đào Erie (1817-1825)</strong>, kéo giảm chi phí vận chuyển từ 100 USD xuống còn 6 USD/tấn, biến New York thành phễu hứng tiền của cả lục địa.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-68.jpg"
          alt="Baring Brothers Bank London"
          caption="Baring Brothers — Cường quốc thứ 6 của châu Âu, ngân hàng bơm máu tài chính xây dựng hạ tầng kênh đào và đường sắt Mỹ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-69.jpg"
          alt="Building the Erie Canal"
          caption="Đại công trường Kênh đào Erie — Cắt xuyên qua rừng rậm và vách đá nối Ngũ Đại Hồ với Đại Tây Dương." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-70.jpg"
          alt="Erie Canal Watercolor Drawing 1829"
          caption="Kênh đào Erie năm 1829 — Dòng chảy hàng hóa đưa New York vượt qua Philadelphia để trở thành thủ phủ tài chính số 1 nước Mỹ." containerClassName="my-0"
        />
        </div>

        {/* Vòng tròn ma quỷ */}
        <ArticleCard variant="default">
          <div className="flex items-center gap-2 font-bold text-foreground mb-2">
            <TrendingUpIcon className="size-5 text-amber-400" />
            <h4 className="text-base font-bold text-foreground">Vòng tròn tài chính khép kín (The Devil&apos;s Circle)</h4>
          </div>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              1. <strong>Tài phiệt Anh (Baring Brothers)</strong> cho các chủ đồn điền miền Nam Mỹ vay tiền mua đất và mua nô lệ da đen.
            </p>
            <p>
              2. <strong>Miền Nam Mỹ</strong> dùng nô lệ trồng bông giá rẻ mạt, xuất khẩu sang các nhà máy dệt ở <strong>Manchester và Liverpool</strong>.
            </p>
            <p>
              3. <strong>Nhà máy Anh</strong> dệt vải bán đi khắp thế giới kiếm lời khổng lồ. Lợi nhuận tích lũy lại tái đầu tư mua <strong>trái phiếu đường sắt Mỹ</strong> do các ngân hàng Phố Wall (như J.P. Morgan) phát hành.
            </p>
            <p>
              4. <strong>Đường sắt Mỹ</strong> vận chuyển lúa mì miền Tây và bông miền Nam ra cảng New York để chở sang Anh!
            </p>
          </div>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-71.jpg"
          alt="New Orleans Paddle Boat"
          caption="Tàu hơi nước bánh guồng chở hàng ngàn kiện bông dọc sông Mississippi về cảng New Orleans." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-72.jpg"
          alt="Differences Between North and South"
          caption="Xung đột kinh tế hai miền: Miền Bắc công nghiệp bảo hộ thuế quan đối đầu Miền Nam nông nghiệp xuất khẩu bông." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-73.jpg"
          alt="Rehabilitating King Cotton"
          caption="&quot;Vua Bông&quot; (King Cotton) — Nền kinh tế bóc lột nô lệ cung ứng 80% sản lượng bông cho ngành dệt may toàn cầu." containerClassName="my-0"
        />
        </div>

        {/* --- Ý 4: NỘI CHIẾN HOA KỲ & KHỦNG HOẢNG 1893 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            4. Nội Chiến 1861–1865, Cuộc Đảo Chính Bạc & Khủng Hoảng 1893
          </h3>
        </div>

        <ArticleParagraph>
          Nội chiến Mỹ (1861-1865) thực chất là cuộc chiến giữa <strong>Tư bản công nghiệp Miền Bắc</strong> (muốn dựng hàng rào thuế quan bảo vệ thị trường nội địa) và <strong>Chủ nô nông nghiệp Miền Nam</strong> (muốn tự do mậu dịch bán bông cho Anh). Chiến thắng của Miền Bắc đã mở đường cho đồng đô la xanh <em>Greenback</em>, hệ thống ngân hàng quốc gia và sự bùng nổ của các tập đoàn độc quyền.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-4">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-74.jpg"
          alt="King Andrew and the Bank"
          caption="Cuộc chiến tiền tệ của Tổng thống Andrew Jackson chống lại Ngân hàng Đệ nhị Hoa Kỳ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-75.jpg"
          alt="Civil War to Early 1900s"
          caption="Chuyển mình sau Nội chiến: Biến nước Mỹ thành một pháo đài công nghiệp khổng lồ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-76.jpg"
          alt="Emerging Civil War"
          caption="Hỏa lực pháo binh và súng liên thanh — Cuộc chiến tranh công nghiệp hóa toàn diện đầu tiên." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-77.jpg"
          alt="American Civil War Soldier Artillery"
          caption="Pháo binh Liên minh Miền Nam — 620.000 lính thiệt mạng để xóa sổ chế độ đồn điền cũ." containerClassName="my-0"
        />
        </div>

        <ArticleCallout variant="danger" title="Cuộc Khủng Hoảng Kinh Hoàng 1893 (Panic of 1893)">
          <ArticleParagraph>
            Vụ vỡ nợ đường sắt <em>Philadelphia and Reading Railroad</em> và Đạo luật Bạc 1873 (&quot;Tội ác 1873&quot;) đã gây ra cuộc tháo chạy vàng sang London. Hơn 500 ngân hàng sụp đổ, 15.000 doanh nghiệp phá sản, tỷ lệ thất nghiệp vượt 20%. Giới tài phiệt Phố Wall nhận ra: <strong>Nước Mỹ đã sản xuất dư thừa quá nhiều so với sức mua trong nước — Bắt buộc phải bành trướng ra toàn cầu để tìm thị trường tiêu thụ và nguồn dầu mỏ sống còn!</strong>
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-63.jpg"
          alt="New York Stock Exchange Panic of 1893"
          caption="Khung cảnh hỗn loạn tại Sàn Giao Dịch Chứng Khoán New York trong Cơn Hoảng Loạn 1893." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-78.jpg"
          alt="Panic of 1893 Wikipedia Cartoon"
          caption="Tranh biếm họa thời Panic of 1893: Lạm phát và cạn kiệt dự trữ vàng đe dọa đánh sập đồng tiền quốc gia." containerClassName="my-0"
        />
        </div>

        {/* --- Ý 5: HỌC THUYẾT MONROE & ĐỘI TÀU BẠCH HẠM --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.5
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            5. Học Thuyết Monroe 1823, &quot;Sứ Mệnh Khai Sáng&quot; & Đội Tàu Bạch Hạm (Great White Fleet)
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1823, Tổng thống James Monroe tuyên bố: <strong>&quot;Châu Mỹ là của người Mỹ&quot;</strong> (ngầm hiểu: là sân sau của Hoa Kỳ). Từ học thuyết phòng thủ ban đầu, tư tưởng <em>Manifest Destiny</em> (Vận mệnh hiển nhiên) và chính sách <em>Big Stick</em> (Cây gậy lớn) của Theodore Roosevelt đã biến toàn bộ vùng biển Caribbean và Nam Mỹ thành khu vực bảo hộ độc quyền của Washington.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-82.jpg"
          alt="Constitutional Convention 1787"
          caption="Hội nghị Lập hiến Philadelphia 1787 — Thiết lập nền móng thể chế bảo vệ quyền sở hữu tư nhân tuyệt đối." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-83.jpg"
          alt="Voting in America"
          caption="Dân chủ đại nghị và cơ chế bầu cử minh bạch tạo sự ổn định chính trị dài hạn cho đầu tư tư bản." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-84.jpg"
          alt="American Progress John Gast painting"
          caption="Bức họa kinh điển &quot;American Progress&quot; (John Gast 1872) — Nữ thần mang ánh sáng văn minh và đường sắt đi khai phá miền Tây." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-79.jpg"
          alt="Theodore Roosevelt & the Great White Fleet"
          caption="Theodore Roosevelt & Đội tàu Bạch Hạm — Biểu dương sức mạnh hải quân Hoa Kỳ thị uy vòng quanh thế giới." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-80.jpg"
          alt="Great White Fleet Battleships 1907"
          caption="16 thiết giáp hạm vỏ thép sơn trắng muốt rời cảng Hampton Roads năm 1907 phô trương cơ bắp siêu cường." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-81.jpg"
          alt="The Great White Fleet during daytime"
          caption="Đội hình chiến hạm hùng hậu — Thông điệp đanh thép gửi tới các cường quốc thực dân châu Âu." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-85.webp"
          alt="Uncle Sam and Monroe Doctrine"
          caption="Chú Sam vạch lằn ranh đỏ Học thuyết Monroe: Cấm tiệt mọi can thiệp quân sự của châu Âu vào Tây bán cầu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-86.jpg"
          alt="Keep Off Monroe Doctrine Respected"
          caption="Tranh biếm họa 1896: &quot;Tránh xa ra! Học thuyết Monroe phải được tôn trọng!&quot; — Cảnh cáo các đế quốc châu Âu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-87.jpg"
          alt="The Plumb-pudding in danger"
          caption="Tranh kinh điển &quot;The Plumb-pudding in danger&quot; — Các cường quốc xâu xé và chia cắt bản đồ địa cầu." containerClassName="my-0"
        />
        </div>

        {/* --- Ý 6: KHỦNG HOẢNG PHÁO HẠM VENEZUELA 1902-1903 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.6
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            6. Độc Tài Cipriano Castro & Cuộc Phong Tỏa Pháo Hạm Venezuela 1902–1903
          </h3>
        </div>

        <ArticleParagraph>
          Độc tài <strong>Cipriano Castro</strong> lên nắm quyền ở Venezuela, cậy xa chính quốc đã quỵt toàn bộ các khoản nợ đường sắt khổng lồ của ngân hàng Anh, Đức và Ý. Tháng 12/1902, liên quân Anh - Đức - Ý xua 15 chiến hạm phong tỏa bờ biển, bắn phá các pháo đài Puerto Cabello và đánh chìm toàn bộ tàu chiến của Venezuela để xiết nợ!
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-88.jpg"
          alt="Monroe Doctrine Cartoon Live Wire"
          caption="&quot;That&apos;s a live wire, gentlemen!&quot; — Chú Sam cầm dây điện cao thế Học thuyết Monroe giật điện các ông vua châu Âu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-89.jpg"
          alt="La Guaira and Caracas Railway"
          caption="Tuyến đường sắt dốc đứng La Guaira - Caracas do tư bản Anh đầu tư bị Venezuela quỵt tiền nợ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-90.png"
          alt="Great Venezuela Railway"
          caption="Đường sắt Great Venezuela Railway của công ty Đức Krupp — Khởi nguồn xung đột dẫn tới cuộc phong tỏa pháo hạm." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-91.jpg"
          alt="Venezuelan Crisis Gunboat Blockade 1902"
          caption="Liên quân pháo hạm Anh - Đức - Ý dội bom san phẳng pháo đài Puerto Cabello và phong tỏa hải cảng Venezuela năm 1902." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-92.jpg"
          alt="The Big Stick in the Caribbean Sea 1904"
          caption="Theodore Roosevelt kéo lê hạm đội &quot;Cây Gậy Lớn&quot; qua biển Caribbean, biến Mỹ thành viên cảnh sát quốc tế tối cao." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-93.jpg"
          alt="Roosevelt Corollary"
          caption="Hệ luận Roosevelt (Roosevelt Corollary 1904): Mỹ tự cho mình quyền can thiệp vũ trang vào bất kỳ nước Mỹ Latinh nào lộn xộn." containerClassName="my-0"
        />
        </div>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P3.2: CƠN KHÁT DẦU MỎ TOÀN CẦU — TỪ ĐÈN CHIẾU ĐẾN ĐỘNG CƠ ĐỐT TRONG */}
      {/* ================================================================== */}
      <ArticleSection
        id="con-khat-dau-mo"
        sectionBadge="P3.2"
        badge="Phần 3: Đế quốc Hoa Kỳ"
        icon={DropletsIcon}
        title="3.2. Cơn Khát Dầu Mỏ Toàn Cầu — Từ Đèn Chiếu Đến Động Cơ Đốt Trong"
        subtitle="Cuộc săn lùng 'vàng đen' toàn cầu, Standard Oil, chính sách Cửa Mở Trung Đông và phòng tuyến dầu mỏ Mexico."
      >
        {/* --- Ý 7: KỶ NGUYÊN ÁNH SÁNG & GIẾNG DẦU EDWIN DRAKE --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.7
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            7. Kỷ Nguyên Ánh Sáng: Từ Dầu Cá Voi Đến Giếng Dầu Edwin Drake (1859)
          </h3>
        </div>

        <ArticleParagraph>
          Trước năm 1850, nhân loại chìm trong bóng tối. Nguồn ánh sáng duy nhất cho các thành phố công nghiệp là <strong>dầu cá voi (Sperm whale oil)</strong> giá đắt đỏ 2.5 USD/gallon (tương đương 80 USD ngày nay). Khi loài cá voi bị săn đến bờ tuyệt chủng, giá dầu cá voi tăng vọt đe dọa làm tê liệt các xưởng dệt chạy ca đêm.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-4">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-94.jpg"
          alt="Mill workers 19th century"
          caption="Công nhân xưởng dệt thế kỷ 19 làm việc thâu đêm dưới ánh đèn dầu leo lét." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-95.jpg"
          alt="Sperm Whales Hunting 19th Century"
          caption="Cuộc tàn sát cá voi nhà táng: Thủy thủ lênh đênh 3-4 năm săn cá voi lấy mỡ làm dầu thắp sáng và mỡ bôi trơn máy móc." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-96.jpg"
          alt="Oil Lamps 19th Century"
          caption="Đèn dầu hỏa cải tiến thắp sáng không gian sống của mọi tầng lớp xã hội." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-97.jpg"
          alt="Cotton Mill 19th century"
          caption="Xưởng dệt khổng lồ đòi hỏi hàng vạn gallon chất bôi trơn và nhiên liệu thắp sáng mỗi năm." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-4">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-98.jpg"
          alt="Samuel Kier Rock Oil Patent Medicine"
          caption="Samuel Kier chưng cất dầu mỏ tự nhiên đóng chai bán làm thuốc chữa bách bệnh trước khi nghĩ ra dầu hỏa thắp sáng." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-99.jpg"
          alt="Petroleum Distillation Apparatus"
          caption="Thử nghiệm chưng cất dầu mỏ đầu tiên cho ra dầu hỏa Kerosene rẻ bằng 1/5 dầu cá voi." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-100.jpg"
          alt="Colonel Edwin Drake"
          caption="&quot;Đại tá&quot; Edwin Drake — Cựu nhân viên soát vé xe lửa bị coi là kẻ điên trước khi khoan trúng túi dầu đầu tiên." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-101.jpg"
          alt="Edwin Drake Oil Pioneer Britannica"
          caption="Tháp khoan Titusville 1859 sâu 21m — Khai sinh ngành công nghiệp dầu mỏ hiện đại của nhân loại." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-102.jpg"
          alt="Pithole Pennsylvania Boomtown"
          caption="Thị trấn ma Pithole (Pennsylvania) — Từ bãi đất hoang mọc lên 15.000 dân với 54 khách sạn trong 9 tháng rồi sập sạch khi giếng cạn dầu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-103.jpg"
          alt="Oil Boom Era Museum"
          caption="Kỷ nguyên Cơn Sốt Vàng Đen — Hàng trăm tháp khoan san sát nhau biến vùng đồi núi Pennsylvania thành biển bùn lầy và lửa." containerClassName="my-0"
        />
        </div>

        {/* --- Ý 8: BẠCH TUỘC STANDARD OIL & JOHN D. ROCKEFELLER --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.8
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            8. Quái Vật Bạch Tuộc Standard Oil & Kỷ Nguyên Động Cơ Đốt Trong
          </h3>
        </div>

        <ArticleParagraph>
          <strong>John D. Rockefeller</strong> nhận ra khoan dầu là canh bạc đỏ đen, người nắm quyền kiểm soát thực sự là kẻ làm chủ khâu <strong>Lọc dầu và Vận chuyển</strong>. Bằng thỏa thuận bí mật hoàn tiền cước đường sắt (<em>South Improvement Company</em>) và thâu tóm tàn nhẫn các đối thủ, năm 1879 Standard Oil đã kiểm soát <strong>90% công suất lọc dầu và đường ống của nước Mỹ</strong>!
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-104.jpg"
          alt="Standard Oil Octopus Monopoly Cartoon"
          caption="Quái vật bạch tuộc Standard Oil vươn xúc tu siết chặt Quốc hội, Tòa án và toàn bộ các ngành công nghiệp." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-105.jpg"
          alt="Four Stroke Engine Cycle Diagram"
          caption="Động cơ đốt trong 4 kỳ (Nikolaus Otto 1876): Biến xăng (Gasoline) từ phế phẩm đổ bỏ thành máu nuôi nền văn minh." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-106.jpg"
          alt="Ford Model T Assembly Line"
          caption="Henry Ford và dây chuyền lắp ráp Model T — Hạ giá xe từ 850 USD xuống 260 USD, đưa 15 triệu ô tô ra đường và bùng nổ cơn khát xăng." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-107.jpg"
          alt="Night Shift 1941 Factory Workers"
          caption="Ca làm việc ban đêm trong các đại nhà máy cơ khí — Năng lượng dầu mỏ vận hành cỗ máy sản xuất 24/7." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-108.jpg"
          alt="Lewis Hine Girl Operating Machinery"
          caption="Bộ ảnh phóng sự xã hội của Lewis Hine — Ghi lại cái giá sinh mạng con người nuôi dưỡng guồng máy tư bản." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-109.jpg"
          alt="Electric Lighting Revolution"
          caption="Bóng đèn điện Thomas Edison đe dọa xóa sổ thị trường dầu hỏa thắp sáng, buộc Standard Oil chuyển hướng sang xăng và dầu diesel." containerClassName="my-0"
        />
        </div>

        {/* --- Ý 9: CỦ BẢN ROBBER BARONS & CUỘC CHIẾN TÀI NGUYÊN --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.9
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            9. Báo Cáo USGS 1920, Hiệp Định Red Line 1928 & Bức Tường Mexico 1917
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1920, Cục Khảo sát Địa chất Hoa Kỳ (USGS) tung ra báo cáo chấn động: <em>&quot;Dầu của nước Mỹ chỉ còn đủ dùng trong 9 năm nữa&quot;</em>. Dù đây là dự báo sai số lớn do chưa phát hiện mỏ Đông Texas, nhưng giới tài phiệt Rockefeller (Standard Oil) và Mellon (Gulf Oil) đã chớp lấy cơ hội để yêu cầu chính phủ bảo trợ cho chiến dịch <strong>săn lùng dầu toàn cầu</strong> với chiến lược thâm sâu: <strong>&quot;Mua để đấy&quot;</strong> — thà mua mỏ dầu rồi đắp chiếu nhằm độc quyền kiểm soát nguồn cung, ngăn đối thủ khai thác làm rớt giá.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-110.jpg"
          alt="Oil Refinery Factory River Reflection"
          caption="Tổ hợp lọc dầu ven sông của Standard Oil — Trái tim của đế chế năng lượng thống trị thương mại toàn cầu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-111.jpg"
          alt="Tycoons of the Gilded Age Robber Barons"
          caption="Giới tài phiệt &quot;Robber Barons&quot; thời Hoàng Kim (Gilded Age): Rockefeller, Morgan, Carnegie, Vanderbilt — Quyền lực vượt trên cả chính phủ." containerClassName="my-0"
        />
        </div>

        {/* 2 Mặt trận dầu mỏ: Trung Đông vs Mexico */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ArticleCard variant="default">
            <h4 className="font-bold text-foreground mb-2">1. Mặt trận Trung Đông: Hiệp định Lằn Ranh Đỏ (1928)</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sau khi Ottoman sụp đổ (Hiệp ước San Remo 1920), Mỹ dùng chiêu bài <strong>&quot;Chính sách Cửa Mở&quot; (Open Door Policy)</strong> ép Anh - Pháp chia phần tại Iraq. Năm 1928, Calouste Gulbenkian (&quot;Ngài 5%&quot;) khoanh bút chì đỏ toàn bộ lãnh thổ Ottoman thành <strong>Hiệp định Đường ranh giới Đỏ (Red Line Agreement)</strong> — liên minh độc quyền Cartel giữa BP, Shell, CFP và Standard Oil cam kết không đánh lẻ, kiểm soát chặt chẽ van dầu thế giới.
            </p>
          </ArticleCard>

          <ArticleCard variant="red">
            <h4 className="font-bold text-foreground mb-2">2. Mặt trận Mexico: Hiến Pháp 1917 & Lối Thoát Venezuela</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tại Mexico, Cách mạng 1910-1920 đẩy chủ nghĩa dân tộc lên cao. <strong>Hiến pháp Mexico 1917 (Điều khoản 27)</strong> tuyên bố: <em>&quot;Dầu trong lòng đất thuộc về quốc gia, không thuộc về bất kỳ thế lực ngoại quốc nào&quot;</em>. Các hợp đồng thời Porfirio Díaz bị đe dọa thành giấy lộn; ông trùm Edward Doheny phải thuê lính đánh thuê bảo vệ mỏ Tampico. Trước nguy cơ bị quốc hữu hóa, tư bản Mỹ hoảng sợ rút vốn và chuyển toàn bộ tầm ngắm sang <strong>Venezuela</strong> — mở đầu cho Part 4!
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>
    </>
  );
}
