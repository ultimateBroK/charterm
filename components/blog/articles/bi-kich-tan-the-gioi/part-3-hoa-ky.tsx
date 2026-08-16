"use client";

import Image from "next/image";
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
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
} from "../../blog-article-shell";
import { Badge } from "@/components/ui/badge";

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
        title="Sự Trỗi Dậy Hoa Kỳ & Học Thuyết Monroe 'Sân Sau'"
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

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-54.webp"
                alt="Immigrants on Steerage Deck 1887"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Khoang hầm Steerage: Dân nghèo Ireland và Đức bán cả gia tài mua vé tàu giá 5 bảng Anh vượt Đại Tây Dương.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-56.jpg"
                alt="Immigrant Ship Coffin Ships"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              &quot;Coffin Ships&quot; (Tàu quan tài): Hàng ngàn người chết vì dịch bệnh trên biển trong Nạn đói Ireland (1845-1852).
            </div>
          </div>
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

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-57.jpg"
                alt="Pioneer Family Sod House"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Gia đình khai hoang bên căn nhà cỏ Sod House ở Kansas — Bão tuyết mùa đông và bầy châu chấu ăn sạch mùa màng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-60.jpg"
                alt="John Deere Steel Plow"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Cày thép đánh bóng John Deere 1837 — Phát minh cứu cánh cắt rễ cỏ dai như da trâu của vùng Đại Bình Nguyên.
            </div>
          </div>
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

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-64.jpg"
                alt="Samuel Slater Father of American Manufactures"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Samuel Slater — Bị Anh Quốc coi là kẻ phản quốc, nhưng được Tổng thống Jackson xưng tụng là &quot;Cha đẻ công nghiệp Mỹ&quot;.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-66.jpg"
                alt="Child Labor Cotton Mill Lewis Hine"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Lao động trẻ em trong xưởng dệt Slater Mill: Ngón tay nhỏ đứng máy nối chỉ suốt 12-14 tiếng mỗi ngày.
            </div>
          </div>
        </div>

        <ArticleCard variant="amber">
          <h4 className="font-bold text-foreground mb-2">Mô hình Company Town & Bẫy nợ phiếu mua hàng (Scrip)</h4>
          <ArticleParagraph>
            Slater không trả tiền mặt mà trả bằng <strong>Phiếu mua hàng (Scrip)</strong> chỉ có giá trị tại cửa hàng công ty do chính hắn làm chủ. Tiền lương công nhân lại chui tọt vào túi chủ xưởng. Khi tiêu quá tay, công nhân nợ công ty và bị luật pháp bảo vệ chủ nợ trói chặt cả gia đình vào nhà máy suốt đời.
          </ArticleParagraph>
        </ArticleCard>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-67.jpg"
              alt="Lowell Mill Girls Massachusetts"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Hệ thống Waltham-Lowell: Hàng ngàn cô gái &quot;Mill Girls&quot; vận hành máy dệt chạy điện, khai sinh ngành hàng may sẵn (Ready-made clothing)
          </div>
        </div>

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

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-68.jpg"
                alt="Baring Brothers Bank London"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Baring Brothers — Cường quốc thứ 6 của châu Âu, ngân hàng bơm máu tài chính xây dựng hạ tầng kênh đào và đường sắt Mỹ.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-70.jpg"
                alt="Erie Canal 1829 Watercolor"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Kênh đào Erie 1825 — Tuyến đường huyết mạch nối Ngũ Đại Hồ với Đại Tây Dương đưa Phố Wall lên đỉnh cao tài chính.
            </div>
          </div>
        </div>

        {/* Vòng tròn ma quỷ */}
        <ArticleCard variant="red">
          <h4 className="font-bold text-foreground mb-2">Dòng tiền 4 bước của Vòng Tròn Ma Quỷ (The Devil&apos;s Circle)</h4>
          <ol className="list-inside list-decimal space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li><strong>London (Baring):</strong> Bơm vàng và tín dụng sang các ngân hàng New York và Boston.</li>
            <li><strong>New York / Phố Wall:</strong> Cho chủ đồn điền Miền Nam vay tiền để mua thêm đất và nô lệ da đen.</li>
            <li><strong>Miền Nam (Plantations):</strong> Nô lệ vắt kiệt sức trồng Bông (&quot;Vàng Trắng&quot; thanh khoản cao nhất thế giới).</li>
            <li><strong>Liverpool / Manchester:</strong> Bông chở sang xưởng dệt Anh; tiền bán bông trả nợ gốc và lãi ngược về London.</li>
          </ol>
        </ArticleCard>

        {/* --- Ý 4: NỘI CHIẾN 1861 & KHỦNG HOẢNG THỪA 1893 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            4. Cỗ Xe Tam Mã, Nội Chiến 1861 & Khủng Hoảng Thừa (Panic of 1893)
          </h3>
        </div>

        <ArticleParagraph>
          Nước Mỹ nửa đầu TK 19 vận hành như cỗ xe tam mã giằng co: <strong>Miền Bắc</strong> (Tư bản công nghiệp đòi bảo hộ thuế quan), <strong>Miền Nam</strong> (Chủ nô King Cotton muốn tự do buôn bán với Anh), và <strong>Miền Tây</strong> (Nông dân khai hoang căm ghét ngân hàng trung ương).
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-72.jpg"
                alt="Differences Between North and South"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Khe nứt sâu sắc giữa Miền Bắc công nghiệp và Miền Nam nô lệ dẫn tới Đạo luật thuế quan ghê tởm 1828.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-77.jpg"
                alt="American Civil War 1861-1865"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Nội chiến 1861-1865: Cuộc thôn tính thù địch (Hostile Takeover) đưa tư bản miền Bắc lên nắm độc quyền quyền lực quốc gia.
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Khi miền Bắc chiến thắng năm 1865, rào cản nông nghiệp bị dẹp bỏ. Nền công nghiệp sản xuất thép Carnegie và đường sắt bùng nổ dẫn tới <strong>Đại khủng hoảng thừa năm 1893 (Panic of 1893)</strong>. Năm 1890, Mỹ tuyên bố đóng cửa biên giới miền Tây (<em>Closing of the Frontier</em>) $\rightarrow$ Lối thoát duy nhất là <strong>Bành trướng ra Biển</strong>. Đô đốc <strong>Alfred Thayer Mahan</strong> vạch ra chiến lược: <em>&quot;Kẻ nào nắm biển, kẻ đó nắm thương mại toàn cầu!&quot;</em>, khai sinh Hạm đội Bạch Hạm (<em>Great White Fleet</em>).
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-80.jpg"
              alt="Great White Fleet US Navy Battleships"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Hạm đội Bạch Hạm (Great White Fleet) vòng quanh thế giới — Biểu tượng sức mạnh răn đe hải quân của Tổng thống Theodore Roosevelt
          </div>
        </div>

        {/* --- Ý 5: HỌC THUYẾT MONROE & ESEQUIBO 1895 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.5
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            5. Bản Chất Học Thuyết Monroe & Vụ Bán Đứng Vùng Mỏ Vàng Esequibo 1895
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1823, Tổng thống James Monroe tuyên bố: <em>&quot;Châu Mỹ không còn là đối tượng cho các cường quốc châu Âu tái lập thuộc địa&quot;</em>. Thực chất, khẩu hiệu <em>&quot;Châu Mỹ của người Mỹ&quot;</em> nên dịch chính xác là <strong>&quot;Châu Mỹ là sân sau độc quyền của Hoa Kỳ&quot;</strong>. Mỹ sợ Anh/Pháp chiếm Cuba chặn cửa sông Mississippi và ngăn chặn bức tường bành trướng Mexico.
        </ArticleParagraph>

        <ArticleQuote
          quote="Hoa Kỳ dường như được Số phận an bài để hành hạ châu Mỹ bằng sự khốn cùng nhân danh tự do."
          context="Simón Bolívar — Thư cảnh báo gửi Tướng Patrick Campbell năm 1829"
        />

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-85.webp"
                alt="Uncle Sam and the Monroe Doctrine"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Học thuyết Monroe: Uncle Sam vẽ lằn ranh đỏ biến toàn bộ Nam Mỹ thành khu vực bảo hộ kinh tế riêng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-86.jpg"
                alt="Keep off The Monroe Doctrine must be respected"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              &quot;Keep Off!&quot; — Thông điệp ngạo mạn của Ngoại trưởng Olney: &quot;Mệnh lệnh của Hoa Kỳ là luật pháp trên lục địa này&quot;.
            </div>
          </div>
        </div>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Bài học xương máu vụ Tranh chấp mỏ vàng Esequibo 1895</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Khi phát hiện vàng ở Esequibo, Anh lấn chiếm. Venezuela ngây thơ viết thư cầu cứu Mỹ. Tại Tòa án Paris 1899, chỉ có đại diện Mỹ và Anh ngồi chia bánh mà không có một đại diện Venezuela nào. <strong>Mỹ xử ép trao 90% vùng đất giàu mỏ vàng cho Anh</strong> để đổi lấy quan hệ ngoại giao hữu hảo, dạy cho Venezuela bài học: <em>Mỹ không bảo vệ đàn em, Mỹ chỉ giành quyền độc quyền xử lý đàn em!</em>
          </p>
        </ArticleCard>

        {/* --- Ý 6: KHỦNG HOẢNG 1902 & HỆ QUẢ ROOSEVELT --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.6
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            6. Khủng Hoảng Phong Tỏa 1902 & &quot;Hệ Quả Roosevelt&quot; (Big Stick Policy)
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1902, gã độc tài Venezuela <strong>Cipriano Castro</strong> tuyên bố quỵt khoản nợ 180 triệu Bolívares (vay ngân hàng Đức <em>Disconto-Gesellschaft</em> xây đường sắt và bồi thường chiến tranh). Anh, Đức, Ý cử hạm đội phong tỏa cảng biển. Tàu chiến Đức <em>SMS Panther</em> nã pháo san phẳng pháo đài San Carlos.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-91.jpg"
                alt="Venezuelan Crisis 1902-1903"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Khủng hoảng 1902: Pháo hạm liên quân Anh - Đức - Ý phong tỏa bờ biển Venezuela đòi nợ.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-92.jpg"
                alt="The Big Stick in the Caribbean Sea Roosevelt"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Chính sách &quot;Cây gậy lớn&quot; (Big Stick) của Teddy Roosevelt: Ngoại giao pháo hạm buộc Đức rút lui khỏi vùng biển Caribbean.
            </div>
          </div>
        </div>

        <ArticleCallout variant="warning" title="Hệ Quả Roosevelt (1904) & Chiêu bài 'Tiếp quản Hải quan' (Customs Receivership)">
          <ArticleParagraph>
            Roosevelt tự phong Mỹ làm &quot;Cảnh sát Quốc tế&quot;, trực tiếp cử quan chức sang kiểm soát Hải quan các nước con nợ: <strong>Thu giữ 55% thuế cảng biển để trả nợ cho Phố Wall và châu Âu, chỉ bố thí 45% cho chính phủ sở tại</strong>. Venezuela thoát họng súng Đức nhưng bị tròng sợi dây xích kinh tế vĩnh viễn của Mỹ.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P3.2: CƠN KHÁT DẦU MỎ TOÀN CẦU — ĐÈN CHIẾU ĐẾN ĐỘNG CƠ            */}
      {/* ================================================================== */}
      <ArticleSection
        id="con-khat-dau-mo"
        sectionBadge="P3.2"
        badge="Phần 3: Đế quốc Hoa Kỳ"
        title="Cơn Khát Dầu Mỏ Toàn Cầu — Từ Đèn Chiếu Đến Động Cơ Đốt Trong"
        subtitle="Cuộc săn lùng 'vàng đen' toàn cầu, Standard Oil, chính sách Cửa Mở Trung Đông và phòng tuyến dầu mỏ Mexico."
      >
        {/* --- Ý 7: KỶ NGUYÊN ÁNH SÁNG & GIẾNG DẦU EDWIN DRAKE --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.7
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            7. Kỷ Nguyên Ánh Sáng — Từ Dầu Cá Voi Đến Giếng Dầu Edwin Drake (1859)
          </h3>
        </div>

        <ArticleParagraph>
          Trước năm 1860, nhà máy phải dừng hoạt động khi mặt trời lặn. Dầu cá voi <em>Spermaceti</em> giá lên tới 2.50 USD/gallon (chỉ giới siêu giàu mới dám dùng), nến mỡ bò khét lẹt muội than và đèn khí than gây ngạt thở. Nhu cầu kéo dài ca làm việc 24/7 đòi hỏi một nguồn sáng mới.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-95.jpg"
                alt="Sperm Whales Hunting 19th Century"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Ngành săn cá voi kiệt quệ: Những chuyến hải trình 3-4 năm săn cá nhà táng đẩy loài này đến bờ vực tuyệt chủng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-98.jpg"
                alt="Kier Genuine Petroleum Rock Oil"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              &quot;Dầu đá chữa bách bệnh&quot; của Samuel Kier — Thứ thuốc dán nhãn lang băm khơi mào cho cuộc cách mạng chưng cất dầu hỏa.
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Giáo sư Yale <strong>Benjamin Silliman Jr.</strong> phát hiện quy trình chưng cất phân đoạn ra <strong>Dầu hỏa (Kerosene)</strong> cháy trong vắt. Ngày <strong>27/8/1859</strong> tại Titusville, &quot;Đại tá&quot; <strong>Edwin Drake</strong> cùng bác thợ rèn Billy Smith phát minh kỹ thuật ống dẫn (<em>Drive Pipe</em>) chạm tới túi dầu ở độ sâu 21 mét, khai sinh ngành công nghiệp dầu mỏ hiện đại.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-100.jpg"
                alt="Colonel Edwin Drake"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Edwin Drake — Gã soát vé tàu thất nghiệp làm nên lịch sử tại giếng dầu Titusville 1859 nhưng chết trong nghèo khó vì không đăng ký bản quyền.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-102.jpg"
                alt="Pithole Pennsylvania Oil Boomtown"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Thị trấn dầu Pithole City: Mọc lên 15.000 dân sau vài tháng và biến thành thị trấn ma hoang tàn chỉ sau 500 ngày khi giếng cạn.
            </div>
          </div>
        </div>

        {/* --- Ý 8: ĐẾ CHẾ STANDARD OIL & ĐỘNG CƠ ĐỐT TRONG --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.8
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            8. Đế Chế Bạch Tuộc Standard Oil & Bước Nhảy Sang Động Cơ Đốt Trong
          </h3>
        </div>

        <ArticleQuote
          quote="Khoan tìm dầu là đánh bạc, còn lọc dầu là kinh doanh chắc thắng."
          context="John D. Rockefeller — Triết lý xây dựng đế chế dầu mỏ Standard Oil"
        />

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-104.jpg"
              alt="Standard Oil Monopoly Octopus Cartoon"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Bạch tuộc độc quyền Standard Oil (1884) — Kiểm soát 90% công suất lọc dầu và bóp nghẹt mọi đối thủ cạnh tranh bằng đòn giá cước đường sắt
          </div>
        </div>

        {/* Động cơ đốt trong & Model T */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-foreground mb-1">Động cơ 4 thì Otto & Karl Benz</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Xăng (Gasoline) từ thứ rác thải đổ trộm xuống sông Cuyahoga biến thành nhiên liệu hoàn hảo cho chu trình 4 thì: <em>Hút - Nén - Nổ - Xả</em> của Nikolaus Otto và bình xăng con Maybach.
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-foreground mb-1">Henry Ford Model T (1908) & Hóa Dầu</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dây chuyền lắp ráp Model T đưa hàng triệu ô tô ra đường. Dầu mỏ trở thành nguyên liệu cho Nhựa (Plastic), sợi tổng hợp Nylon, phân bón đạm — biến dầu thành &quot;Máu của nền văn minh&quot;.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-105.jpg"
                alt="Four stroke engine cycle diagram"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Nguyên lý động cơ 4 thì Otto: Sức nổ của xăng đẩy lùi động cơ hơi nước cồng kềnh vào dĩ vãng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-106.jpg"
                alt="Henry Ford Model T"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Henry Ford Model T — Chiếc xe bình dân đưa nhu cầu tiêu thụ xăng dầu bùng nổ trên quy mô toàn cầu.
            </div>
          </div>
        </div>

        {/* --- Ý 9: SĂN LÙNG DẦU TOÀN CẦU & RED LINE AGREEMENT --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 3.9
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            9. Cuộc Săn Lùng Dầu Toàn Cầu & Hiệp Định Đường Ranh Giới Đỏ 1928
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1920, báo cáo của USGS cảnh báo dầu Mỹ chỉ còn đủ dùng trong 9 năm. Giới tài phiệt Rockefeller (Standard Oil) và gia tộc Mellon (Gulf Oil) lập tức biến Washington thành công cụ bảo kê để đi chiếm mỏ dầu quốc tế theo chiến lược <strong>&quot;Mua để đấy&quot; nhằm kiểm soát nguồn cung toàn cầu</strong>.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-110.jpg"
                alt="Oil Refinery Factory"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Các tổ hợp lọc dầu khổng lồ — Nơi Mỹ kiểm soát chiếc van năng lượng điều tiết giá cả toàn cầu.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-111.jpg"
                alt="Robber Barons Gilded Age Tycoons"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Các ông trùm tài phiệt thời đại mạ vàng (Robber Barons) — Những kẻ định hình bàn cờ dầu mỏ thế kỷ 20.
            </div>
          </div>
        </div>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Bàn cờ Trung Đông & Sự chuyển hướng sang Venezuela</h4>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Tại Trung Đông, Mỹ ép Anh ký <strong>Hiệp định Đường ranh giới Đỏ (Red Line Agreement 1928)</strong> phân chia vựa dầu sụp đổ của Ottoman.
            </p>
            <p>
              Tại Mexico, Cách mạng 1917 ban hành Điều khoản 27 đe dọa quốc hữu hóa mỏ dầu. Cần một &quot;con bò sữa ngoan ngoãn&quot; ngay sát nách, các tập đoàn dầu khí Mỹ và châu Âu đã dồn toàn bộ họng khoan về phía mỏ dầu khổng lồ của <strong>Venezuela</strong> dưới thời độc tài thân Mỹ Juan Vicente Gómez.
            </p>
          </div>
        </ArticleCard>
      </ArticleSection>
    </>
  );
}
