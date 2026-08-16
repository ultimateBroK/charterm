"use client";

import Image from "next/image";
import {
  FlameIcon,
  DropletsIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  SkullIcon,
  SparklesIcon,
  ScaleIcon,
  ZapIcon,
  DollarSignIcon,
  Building2Icon,
  SwordsIcon,
  UsersIcon,
  CoinsIcon,
  HelpCircleIcon,
  AwardIcon,
  GlobeIcon,
  TrendingDownIcon,
  LockIcon,
  CompassIcon,
  RadioIcon,
  FileTextIcon,
  TrendingUpIcon,
  LandmarkIcon,
  QrCodeIcon,
  WalletIcon,
  LayersIcon,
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

export function Part4DauMoVenezuela() {
  return (
    <>
      {/* ================================================================== */}
      {/* P4.1: DẦU MỎ VENEZUELA — ASPHALT COUP & LỜI NGUYỀN TÀI NGUYÊN       */}
      {/* ================================================================== */}
      <ArticleSection
        id="dau-mo-venezuela-asphalt"
        sectionBadge="P4.1"
        badge="Phần 4: Dầu mỏ Venezuela"
        title="Asphalt Coup, Barroso II & Căn Bệnh Hà Lan Dame Dos"
        subtitle="Trầm tích Faja del Orinoco 1.200 tỷ thùng, giếng Barroso II phun trào và sự sụp đổ của hiệp ước Punto Fijo."
      >
        {/* --- Ý 1: ĐỊA CHẤT ORINOCO & HỒ NHỰA ĐƯỜNG GUANOCO --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            1. Địa Chất Orinoco, Dầu Siêu Nặng & Hồ Nhựa Đường Guanoco
          </h3>
        </div>

        <ArticleParagraph>
          Lý do Venezuela sở hữu trữ lượng dầu mỏ lớn nhất hành tinh (vượt cả Ả Rập Xê Út) bắt nguồn từ lịch sử kiến tạo địa chất kỷ Phấn Trắng (Cretaceous) tại <strong>Vành đai Dầu khí Orinoco (Faja Petrolífera del Orinoco)</strong>. Vốn là một vùng biển nông ấm áp, xác của hàng tỷ tỷ sinh vật phù du và tảo biển bị vùi lấp dưới hàng km trầm tích. Khi mảng kiến tạo Nam Mỹ và Caribbean va chạm, nhiệt độ và áp suất cực lớn đã nung chín lượng hữu cơ này thành dầu mỏ.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-112.jpg"
                alt="Faja del Orinoco Venezuela Oil Belt"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Vành đai Orinoco — Bể dầu khổng lồ với trữ lượng được chứng minh lớn nhất thế giới, kéo dài dọc bờ sông Orinoco.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-113.jpg"
                alt="Orinoco Belt Geologic Map"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Bản đồ địa chất Vành đai Orinoco — Nơi dầu di cư lên tầng nông và bị vi khuẩn phân hủy sinh học thành dầu nặng.
            </div>
          </div>
        </div>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Đặc tính &quot;Dầu chua siêu nặng&quot; (Extra-Heavy & Sour Crude)</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Do nằm nông (vài trăm mét đến hơn 1km), vi khuẩn dưới lòng đất đã ăn mất các phân tử hydrocarbon nhẹ qua hàng triệu năm hiện tượng <strong>phân hủy sinh học (biodegradation)</strong>. Thứ còn lại là hỗn hợp đặc quánh như mật rỉ đường hoặc nhựa đường đặc sệt, chứa hàm lượng lưu huỳnh và kim loại nặng (Vanadium, Nickel) cực cao. Để khai thác, bắt buộc phải bơm hơi nước nóng (Thermal Injection) hoặc pha loãng với dung môi Naphtha thì mới bơm qua đường ống được.
          </p>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-114.jpg"
                alt="Heavy Oil comparison"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Dầu siêu nặng Orinoco đặc quánh như mật rỉ đường, đòi hỏi các nhà máy Upgrader chuyên dụng tỷ đô mới xử lý nổi.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-115.webp"
                alt="Lago de asfalto Guanoco"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Hồ Guanoco — Hồ nhựa đường tự nhiên lộ thiên khổng lồ, bằng chứng sống cho áp suất địa chất ngầm của Venezuela.
            </div>
          </div>
        </div>

        {/* Tiên phong Manuel Antonio Pulido */}
        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-116.jpg"
              alt="Compañía Minera Petrolia del Táchira 1878"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            12/10/1878: Manuel Antonio Pulido thành lập Petrolia del Táchira — Công ty dầu mỏ đầu tiên của Venezuela với giếng khoan Eureka (1883) sâu 60 mét
          </div>
        </div>

        {/* --- Ý 2: ASPHALT COUP & ĐẠO LUẬT DẦU KHÍ 1922 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            2. &quot;Cuộc Đảo Chính Nhựa Đường&quot; (1908) & Đạo Luật Dầu Khí 1922 Dâng Cho Mỹ
          </h3>
        </div>

        <ArticleParagraph>
          Đầu thế kỷ 20, tập đoàn <em>New York & Bermudez (NY&B)</em> — một nhánh thuộc &quot;Asphalt Trust&quot; của nhà tài phiệt John M. Mack — kiểm soát việc khai thác hồ nhựa đường tự nhiên Bermudez để chở về Mỹ rải đường cho làn sóng xe hơi. Khi Tổng thống <strong>Cipriano Castro</strong> phát hiện công ty này bí mật bơm tiền tài trợ vũ khí cho quân nổi dậy của tướng Matos nhằm lật đổ chính phủ, Castro lập tức kiện ra tòa đòi bồi thường 50 triệu USD và tịch thu toàn bộ tài sản NY&B năm 1904.
        </ArticleParagraph>

        <ArticleCard variant="red">
          <h4 className="font-bold text-foreground mb-2">Đảo chính bằng Pháo hạm USS Des Moines & Ngoại giao Đô La (1908)</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Tháng 11/1908, lợi dụng lúc Castro sang Berlin mổ thận, Ngoại trưởng Mỹ <strong>Philander Knox</strong> (cha đẻ chính sách &quot;Ngoại giao Đô la&quot;) đã móc nối với Phó Tổng thống <strong>Juan Vicente Gómez</strong>. Mỹ cam kết đưa chiến hạm <em>USS Des Moines và USS North Carolina</em> neo đậu phong tỏa cảng La Guaira để bảo kê, đồng thời cấm các hãng tàu bán vé cho Castro trở về. Gómez lên nắm quyền, lập tức hủy bỏ vụ kiện NY&B và mở toang cánh cửa dầu mỏ cho Phố Wall.
          </p>
        </ArticleCard>

        <ArticleCard variant="amber">
          <h4 className="font-bold text-foreground mb-2">Đạo luật Dầu khí 1922: Giấy trắng mực đen trao cho luật sư New York tự viết</h4>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Khi Bộ trưởng Gumersindo Torres đề xuất tăng thuế theo gương Mexico, Gómez sa thải ông ngay lập tức và tuyên bố câu nói nhục nhã: <em>&quot;Các ông hãy tự lập ủy ban viết ra luật mà các ông muốn, rồi mang đến đây tôi ký!&quot;</em>.
            </p>
            <p>
              Đạo luật 1922 thiết lập 4 đặc quyền vô tiền khoáng hậu: <strong>Thuế tài nguyên siêu rẻ chỉ 10%</strong>; <strong>Miễn 100% thuế nhập khẩu</strong> máy móc thiết bị; Nhượng địa kéo dài <strong>40-50 năm</strong>; và <strong>Hủy bỏ quyền xét xử</strong> của tòa án địa phương với công ty nước ngoài.
            </p>
          </div>
        </ArticleCard>

        {/* --- Ý 3: CÚ NỔ BARROSO II & BỘ BA BỐ GIÀ DẦU KHÍ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            3. Cú Nổ Giếng Barroso II (1922) & Bộ Ba &quot;Bố Già&quot; Hút Máu Dầu Mỏ
          </h3>
        </div>

        <ArticleParagraph>
          Ngày 14/12/1922, tại mỏ La Rosa bên hồ Maracaibo, giếng <strong>Barroso II</strong> do Shell khoan bất ngờ phát nổ như sấm rền. Cột dầu đen ngòm bắn phụt lên trời cao 40 mét, trút xuống <strong>100.000 thùng dầu mỗi ngày</strong> suốt 9 ngày liên tiếp. Tin tức làm rung chuyển sàn chứng khoán New York và London, mở màn cho cuộc xâu xé của bộ ba &quot;Bố Già&quot;: <strong>Standard Oil (Creole), Royal Dutch Shell, và Gulf Oil</strong>.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-117.jpg"
              alt="Life in a Venezuelan Oil Camp"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Các trại dầu khép kín (Oil Camp) rào thép gai giữa rừng nhiệt đới: Bên trong là &quot;tiểu bang Texas&quot; có sân golf, rạp chiếu phim, máy lạnh; bên ngoài là khu ổ chuột lụp xụp của công nhân bản địa
          </div>
        </div>

        {/* Chiêu trò chuyển giá Aruba & Curaçao */}
        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Thủ đoạn trốn thuế &quot;Chuyển giá&quot; (Transfer Pricing) tại Aruba & Curaçao</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Chi phí khai thác một thùng dầu ở hồ Maracaibo chỉ khoảng <strong>10 đến 20 xu</strong>. Bộ ba Big Oil dùng chiêu chuyển giá: Công ty con tại Venezuela bán dầu thô cho công ty mẹ ở hai đảo thuộc địa Hà Lan là <strong>Aruba và Curaçao</strong> với giá rẻ mạt sát giá vốn để né thuế Venezuela. Tại Aruba, các nhà máy lọc dầu khổng lồ chế biến thành xăng bán ra thế giới với giá 1.50 - 2.00 USD/thùng, giữ lại toàn bộ hàng tỷ USD lợi nhuận sạch ở New York và London.
          </p>
        </ArticleCard>

        {/* --- Ý 4: CĂN BỆNH HÀ NÀN & VĂN HÓA DAME DOS --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            4. Căn Bệnh Hà Lan (Dutch Disease) & Ảo Ảnh Văn Hóa &quot;Dame Dos&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Theo <em>Thuyết Lựa chọn Lãnh đạo (Selectorate Theory)</em>: Khi ngân khố ngập tràn Petrodollars từ dưới đất chui lên, kẻ cai trị không còn cần đến tiền thuế của dân đen để nuôi quân đội. Dân chúng trở thành kẻ thừa thãi, mất quyền lực chính trị. Trong giai đoạn 1934-1960, tỷ giá cố định <strong>1 USD = 3.35 Bolívar</strong> suốt 25 năm tạo ra ảo tưởng giàu có tột độ.
        </ArticleParagraph>

        {/* Văn hóa Dame Dos & Phân lô bán nền */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-amber-400 mb-1">Văn hóa &quot;Dame Dos&quot; (Cho tôi hai cái!)</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Giới trung lưu Venezuela bay sang Miami ăn sáng, mua sắm không thèm nhìn giá. Rượu Whisky Scotland nhập khẩu uống thay nước lọc, biến Venezuela thành quốc gia tiêu thụ rượu ngoại bình quân đầu người cao nhất thế giới.
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-rose-400 mb-1">Bê tông hóa & Khu ổ chuột Ranchos</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dưới thời Marcos Pérez Jiménez, Caracas biến thành công trường chọc trời bóng lộn; trong khi trên các sườn đồi bao quanh, hàng triệu nông dân mất đất chen chúc trong các lều tôn <em>Ranchos</em> không có điện nước.
            </p>
          </div>
        </div>

        {/* --- Ý 5: HIỆP ƯỚC PUNTO FIJO & THẢM SÁT CARACAZO 1989 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.5
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            5. Hiệp Ước Punto Fijo (1958) & Thảm Sát Caracazo (1989)
          </h3>
        </div>

        <ArticleParagraph>
          Rạng sáng 23/1/1958, độc tài Pérez Jiménez ôm vali tiền trốn sang Mỹ trên chuyên cơ mang biệt danh <em>&quot;Vaca Sagrada&quot; (Con Bò Thiêng)</em>. Ba đảng lớn AD, COPEI và URD ký <strong>Hiệp ước Punto Fijo (1958)</strong> loại trừ Đảng Cộng sản PCV, thiết lập nền &quot;dân chủ có kiểm soát&quot; (Partyarchy) biến nhà nước thành cái máy rút tiền dầu mỏ để chia chác ghế bổng lộc.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-118.jpg"
              alt="General Marcos Perez Jimenez"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Độc tài kỹ trị Marcos Pérez Jiménez — Biến Caracas thành đại công trường chọc trời trước khi ôm tiền đào tẩu sang Mỹ
          </div>
        </div>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">&quot;Quốc hữu hóa Nhung lụa&quot; (1976) & Tập đoàn PDVSA</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Năm 1976, Tổng thống Carlos Andrés Pérez (CAP) quốc hữu hóa ngành dầu khí, thành lập <strong>PDVSA</strong> và chồng đủ <strong>hơn 1 tỷ USD tiền bồi thường</strong> cho các tập đoàn Mỹ. Sáng hôm đó, các kỹ sư Mỹ tháo biển hiệu Exxon/Shell xuống, treo biển PDVSA lên, nhưng vẫn ngồi đúng chiếc ghế đó nhận lương tư vấn cao ngất ngưởng.
          </p>
        </ArticleCard>

        <ArticleCallout variant="danger" title="Thảm Sát Caracazo (27/2/1989) — Bản án tử hình của Punto Fijo">
          <ArticleParagraph>
            Khi giá dầu sụp đổ và chính phủ CAP vay tiền IMF thắt lưng buộc bụng, <strong>giá xăng tăng dẫn tới giá vé xe buýt tăng 30%</strong>. Hàng triệu người từ các khu ổ chuột Ranchos tràn xuống cướp phá Caracas. CAP kích hoạt &quot;Kế hoạch Avila&quot;, xua quân đội chính quy nổ súng tàn sát làm <strong>hơn 3.000 người chết</strong>. Trong số sĩ quan bị bắt chứng kiến cảnh tượng này có viên thiếu tá dù Hugo Chávez.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P4.2: HUGO CHÁVEZ — CÚ LỪA HIẾN PHÁP & ẢO ẢNH THỊNH VƯỢNG         */}
      {/* ================================================================== */}
      <ArticleSection
        id="hugo-chavez-cach-mang-bolivar"
        sectionBadge="P4.2"
        badge="Phần 4: Dầu mỏ Venezuela"
        title="Hugo Chávez — Cú Lừa Hiến Pháp & Ảo Ảnh Thịnh Vượng"
        subtitle="Đảo chính 1992, triết luận Luật của kẻ cai trị, Hiến pháp 1999 và đòn thanh trừng 18.000 chuyên gia PDVSA."
      >
        {/* --- Ý 6: XUẤT THÂN, MBR-200 & ĐẢO CHÍNH 1992 --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.6
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            6. Xuất Thân &quot;El Arañero&quot;, MBR-200 & Bài Diễn Thuyết 72 Giây &quot;Por Ahora&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Hugo Chávez sinh năm 1954 tại Sabaneta (vùng đồng bằng Llanos), tuổi thơ đi bán kẹo đu đủ dạo <em>&quot;El Arañero&quot;</em>. Mang dòng máu lai da màu Zambo, Chávez vào trường sĩ quan nhờ mê bóng chày, tiếp thu tư tưởng cách mạng từ anh trai Adán và nhà sử học Ruiz Guevara. Ngày 17/12/1982, Chávez cùng 3 sĩ quan lập hội kín <strong>MBR-200</strong>, quỳ dưới gốc cây cổ thụ Samán de Güere thề phá vỡ xiềng xích áp bức theo học thuyết <em>&quot;Cây Ba Rễ&quot; (Simón Bolívar, Simón Rodríguez, Ezequiel Zamora)</em>.
        </ArticleParagraph>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Đảo chính 4/2/1992 & Bài phát biểu 72 giây làm nên lịch sử</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Vụ đảo chính <em>Chiến dịch Zamora</em> bị bao vây tại Bảo tàng Lịch sử Quân sự La Planicie. Được phép lên truyền hình 72 giây kêu gọi lính buông súng, Chávez đội chiếc mũ nồi đỏ (<em>boina roja</em>), dõng dạc nhận toàn bộ trách nhiệm và cài cắm cụm từ then chốt: <strong>&quot;Por ahora&quot; (Tạm thời bây giờ mục tiêu chưa đạt được...)</strong>. Cụm từ biến một kẻ thất bại quân sự thành người hùng cứu quốc trong mắt hàng triệu dân nghèo.
          </p>
        </ArticleCard>

        {/* --- Ý 7: TRIẾT HỌC CHÍNH TRỊ 'LUẬT CỦA KẺ CAI TRỊ' --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.7
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            7. Triết Học Chính Trị: &quot;Con Người Muốn Được Cai Trị Hơn Là Tự Do Chết Đói&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Sự trỗi dậy của Chávez minh chứng cho quy luật muôn đời của trò chơi quyền lực: Con người luôn sợ hãi gánh nặng tự do và trách nhiệm hiện sinh (<em>Escape from Freedom</em> của Erich Fromm). Khi nền dân chủ rơi vào tê liệt <em>&quot;cha chung không ai khóc&quot;</em>, đám đông sẽ tự nguyện trao quyền cho một gã độc tài đứng lên đập bàn hứa hẹn dọn dẹp đống rác rưởi.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-120.jpg"
              alt="Lionel Royer - Vercingetorix Surrenders to Julius Caesar"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Vercingetorix đầu hàng Julius Caesar — Nền dân chủ La Mã tự sát để trao quyền lực tuyệt đối cho Caesar trở thành Dictator perpetuo
          </div>
        </div>

        <ArticleQuote
          quote="Kẻ có quyền lực tối cao là kẻ có quyền quyết định trạng thái ngoại lệ (The sovereign is he who has absolute control over the juridical order itself)."
          context="Carl Schmitt — Nhà lý luận chính trị pháp lý"
        />

        {/* --- Ý 8: CHIẾN DỊCH LA YABA & CÚ LỪA HIẾN PHÁP 1999 --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.8
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            8. Chiến Dịch &quot;Las Catacumbas del Pueblo&quot; & Cú Lừa Hiến Pháp 1999
          </h3>
        </div>

        <ArticleParagraph>
          Được Tổng thống Rafael Caldera ân xá năm 1994, Chávez cùng cáo già cánh tả <strong>Luis Miquilena</strong> phát động chiến dịch <em>&quot;Đi vào những hầm mộ của nhân dân&quot;</em> trên chiếc xe tải cũ nát, đánh vào 60% dân số nghèo cùng cực bị lãng quên. Năm 1998, khi giá dầu chạm đáy 8 USD/thùng, Chávez thắng cử áp đảo 56%.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-121.jpg"
              alt="Venezuela anti-capitalist constitution"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Quốc hội Lập hiến 1999 (Constituyente) — Cú lừa pháp lý viết lại toàn bộ luật chơi, xóa bỏ Thượng viện và vô hiệu hóa Tam quyền phân lập
          </div>
        </div>

        <ArticleCard variant="red">
          <h4 className="font-bold text-foreground mb-2">Đảo chính 47 giờ (11/4/2002) & Thanh trừng 18.000 kỹ sư PDVSA</h4>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Sau 49 sắc lệnh Luật Đất đai 2001, giới chủ Fedecámaras (Pedro Carmona) làm đảo chính bắt giam Chávez. Nhưng Carmona xé bỏ hiến pháp khiến hàng triệu dân nghèo tràn xuống đồi và quân đội trung thành giải cứu Chávez chỉ sau 47 giờ.
            </p>
            <p>
              Sau cuộc đình công dầu khí 2002-2003, Chávez lên truyền hình huýt còi <strong>sa thải tại chỗ 18.000 kỹ sư, nhà địa chất và chuyên gia dầu khí đầu ngành của PDVSA</strong>, thay bằng đảng viên trung thành mù tịt về kỹ thuật. Đây là phát súng tự sát hủy diệt cỗ máy in tiền của quốc gia.
            </p>
          </div>
        </ArticleCard>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P4.3: CƠN ĐIÊN 'EXPROPIESE' & TẬN DIỆT DOANH NGHIỆP TƯ NHÂN        */}
      {/* ================================================================== */}
      <ArticleSection
        id="expropiese-quoc-huu-hoa"
        sectionBadge="P4.3"
        badge="Phần 4: Dầu mỏ Venezuela"
        title="Cơn Điên 'Expropiese' & Tận Diệt Doanh Nghiệp Tư Nhân"
        subtitle="Quốc hữu hóa toàn diện, tư bản đỏ Boligarchs, bẫy tỷ giá CADIVI và cái chết bi tráng của Franklin Brito."
      >
        {/* --- Ý 9: CƠN MƯA TIỀN 140 USD & CÁC CHƯƠNG TRÌNH MISIONES --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.9
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            9. Cơn Mưa Tiền Dầu Mỏ 140 USD & Các Chương Trình Dân Túy Misiones
          </h3>
        </div>

        <ArticleParagraph>
          Giai đoạn 2004-2008, giá dầu phi mã lên đỉnh lịch sử <strong>140 USD/thùng</strong>, rót vào ngân khố Venezuela hơn <strong>1.000 tỷ USD</strong>. Chávez tung tiền mua lòng dân qua các chương trình phúc lợi <em>Misiones</em>:
        </ArticleParagraph>

        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/30 bg-card/40 p-4">
            <div className="font-bold text-emerald-400 text-sm mb-1">Misión Barrio Adentro</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Đổi 100.000 thùng dầu/ngày lấy 20.000 bác sĩ Cuba cắm chốt tại các khu ổ chuột cung cấp y tế miễn phí cho hàng triệu người nghèo.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-card/40 p-4">
            <div className="font-bold text-amber-400 text-sm mb-1">Misión Mercal</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mạng lưới siêu thị nhà nước bán lương thực nhập khẩu trợ giá rẻ hơn 40-50% so với giá thị trường bằng tiền dầu mỏ.
            </p>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-card/40 p-4">
            <div className="font-bold text-sky-400 text-sm mb-1">Ngoại giao Petrocaribe</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Bán dầu chịu 25 năm lãi suất 1% cho 17 quốc gia Caribbean và Nam Mỹ để mua trọn phiếu ủng hộ tại OAS và Liên Hợp Quốc.
            </p>
          </div>
        </div>

        {/* --- Ý 10: TẬN DIỆT TỪNG NGÀNH CÔNG NGHIỆP --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.10
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            10. Cơn Điên &quot;Exprópiese!&quot; (Tịch Thu!) & Nền Kinh Tế &quot;Vua Midas Ngược&quot;
          </h3>
        </div>

        <ArticleQuote
          quote="Ở đây vẫn còn mùi lưu huỳnh. Hôm qua, con quỷ dữ đã đứng ở chỗ này!"
          context="Hugo Chávez — Diễn văn tại Đại hội đồng Liên Hợp Quốc New York (2006) công kích Tổng thống Mỹ George W. Bush"
        />

        <ArticleParagraph>
          Trong chương trình truyền hình <em>Aló Presidente số 351 (7/2/2010)</em> tại Quảng trường Bolívar, Chávez đi dạo và chỉ tay hô to khẩu hiệu: <strong>&quot;¡Exprópiese!&quot; (Tịch thu!)</strong>, quốc hữu hóa hơn <strong>1.000 tập đoàn và doanh nghiệp tư nhân</strong>:
        </ArticleParagraph>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ArticlePillarCard pillarNumber="1" title="Dầu Khí Orinoco (2007)" badgeColor="red">
            <p className="text-xs text-muted-foreground">
              Đuổi ExxonMobil và ConocoPhillips. Mất công nghệ Upgrader, Venezuela phải nhập Naphtha pha loãng, bị tòa quốc tế xử phạt 8.7 tỷ USD.
            </p>
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber="2" title="Điện Lực EdC / AES (2007)" badgeColor="amber">
            <p className="text-xs text-muted-foreground">
              Đông lạnh giá điện khiến CORPOELEC không có doanh thu. Bỏ mặc nhà máy nhiệt điện Tacoa $\rightarrow$ Thảm họa Blackout toàn quốc 2019.
            </p>
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber="3" title="Xi Măng CEMEX & Thép Sidor" badgeColor="indigo">
            <p className="text-xs text-muted-foreground">
              CEMEX sụt 60% sản lượng phải nhập xi măng Cuba. Thép Sidor từ 4.3 triệu tấn rớt xuống 50.000 tấn thành lãnh địa băng đảng Pranes.
            </p>
          </ArticlePillarCard>
          <ArticlePillarCard pillarNumber="4" title="Viễn Thông CANTV (Verizon)" badgeColor="blue">
            <p className="text-xs text-muted-foreground">
              Internet rơi từ vị trí dẫn đầu xuống bét thế giới (1-2 Mbps), biến thành công cụ kiểm duyệt CONATEL và nghe lén SEBIN.
            </p>
          </ArticlePillarCard>
        </div>

        {/* Franklin Brito & Boligarchs */}
        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-122.jpg"
                alt="Franklin Brito hunger strike"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Franklin Brito — Nhà sinh học, nông dân tuyệt thực đến chết năm 2010 (nặng chưa đầy 35kg) bảo vệ quyền tư hữu đất đai bị nhà nước cướp bóc.
            </div>
          </div>

          <ArticleCard variant="default">
            <h4 className="font-bold text-foreground mb-2">Tài phiệt &quot;Boligarchs&quot; & Trò ma thuật Container Rỗng CADIVI</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Kiểm soát tỷ giá CADIVI đẻ ra chênh lệch tỷ giá chính thức (10 Bs/USD) và chợ đen (1.000 Bs/USD). Tầng lớp quý tộc đỏ <strong>&quot;Boligarchs&quot;</strong> (như tướng thủ quỹ Alejandro Andrade nhận hối lộ 1 tỷ USD) lập công ty ma nhập container rỗng để mua USD giá rẻ rồi bán chợ đen, <strong>rút ruột hơn 300 tỷ USD</strong> ra bất động sản Miami và tài khoản Thụy Sĩ.
            </p>
          </ArticleCard>
        </div>

        {/* --- Ý 11: ĐẢNG TOÀN TRỊ PSUV & VAY NỢ TRUNG QUỐC --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.11
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            11. Đảng Toàn Trị PSUV (2007) & Vay Nợ Trung Quốc &quot;Loans-for-Oil&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Năm 2007, theo lời khuyên của Fidel Castro, Chávez giải tán các đảng nhỏ để lập <strong>Đảng Xã hội Chủ nghĩa Thống nhất Venezuela (PSUV)</strong>, hợp nhất Đảng - Nhà nước - Quân đội. Khi giá dầu rơi từ $147 xuống $32 cuối năm 2008 (khủng hoảng Lehman Brothers), quỹ bình ổn FEM cạn kiệt, Chávez vay Trung Quốc hơn <strong>60 tỷ USD dưới dạng &quot;Loans-for-Oil&quot; (Vay tiền trả bằng dầu)</strong> và ép Ngân hàng Trung ương in tiền ảo vô tội vạ vào quỹ đen FONDEN.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-123.jpg"
              alt="Wall Street Crisis 2008"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Khủng hoảng Phố Wall 2008 — Cú sập giá dầu bóc trần sự thật Venezuela là &quot;Hoàng đế cởi truồng&quot; không có một xu dự trữ
          </div>
        </div>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P4.4: TRIỀU ĐẠI MADURO — MA TÚY, VÀNG MÁU & LỆNH TRỪNG PHẠT        */}
      {/* ================================================================== */}
      <ArticleSection
        id="trieu-dai-maduro-sup-do"
        sectionBadge="P4.4"
        badge="Phần 4: Dầu mỏ Venezuela"
        title="Triều Đại Maduro — Ma Túy, Vàng Máu Arco Minero & Cấm Vận Dầu Mỏ"
        subtitle="Siêu lạm phát xóa 14 số 0, Cartel de los Soles, Quốc hội bù nhìn ANC và 7.7 triệu người dân đào tẩu."
      >
        {/* --- Ý 12: MADURO LÊN NGÔI & GIÁ DẦU SẬP 2014 --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.12
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            12. Maduro Kế Vị, Giá Dầu Sập 2014 & Siêu Lạm Phát Triệu Phần Trăm
          </h3>
        </div>

        <ArticleParagraph>
          Sau khi Chávez qua đời vì ung thư ngày 5/3/2013, cựu tài xế xe buýt được đào tạo tại Cuba <strong>Nicolás Maduro</strong> kế vị. Năm 2014, sự bùng nổ của dầu đá phiến Mỹ (Fracking) cộng với việc Saudi Arabia xả van đã dìm giá dầu từ hơn 100 USD xuống dưới 30 USD/thùng. Cỗ máy bao cấp sụp đổ tan tành.
        </ArticleParagraph>

        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="font-bold text-rose-400 text-sm mb-1">Siêu Lạm Phát & Xóa 14 Số 0</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tiền Bolívar thành rác cân theo kg. Maduro liên tục đổi tiền xóa 14 số 0 trong chưa đầy 15 năm, lương bác sĩ chỉ còn 2-3 USD/tháng.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="font-bold text-rose-400 text-sm mb-1">&quot;Chế độ ăn kiêng Maduro&quot;</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Khảo sát ENCOVI ghi nhận trung bình mỗi người dân mất 11kg trọng lượng cơ thể năm 2017 vì đói khát, người nghèo phải bới rác kiếm ăn.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="font-bold text-rose-400 text-sm mb-1">7.7 Triệu Người Di Tản</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Hơn 25% dân số bỏ xứ đi bộ vượt rừng rậm Darién Gap — Cuộc khủng hoảng tị nạn lớn nhất lịch sử Tây Bán Cầu.
            </p>
          </div>
        </div>

        {/* --- Ý 13: MUD THẮNG CỬ 2015, VÀNG MÁU ARCO MINERO & NARCO-STATE --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.13
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            13. Phe Đối Lập MUD Thắng 2/3 Quốc Hội (2015) & Cơn Sốt &quot;Vàng Máu&quot; Arco Minero
          </h3>
        </div>

        <ArticleParagraph>
          Tháng 12/2015, liên minh đối lập <strong>MUD (Bàn tròn Thống nhất Dân chủ)</strong> giành chiến thắng lịch sử với 112/167 ghế (2/3 Quốc hội), đe dọa mở hồ sơ thanh tra PDVSA và khóa van tiền của chính phủ. Bị dồn vào chân tường, Maduro dùng Tòa án Tối cao tuyên bố Quốc hội &quot;coi thường pháp luật&quot; (*desacato*) và mở chiến dịch khai thác tài nguyên phi pháp để kiếm nguồn tiền đen.
        </ArticleParagraph>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">Vùng Mỏ Arco Minero del Orinoco (2016) & Công ty Quân Đội CAMIMPEG</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Maduro dâng <strong>111.000 km² rừng Amazon (12% diện tích đất nước)</strong> cho giới tướng lĩnh quân đội qua công ty <em>CAMIMPEG</em>, bắt tay với phiến quân Colombia (ELN, FARC) và các băng đảng tội phạm <em>Sindicatos</em> để khai thác &quot;Vàng Máu&quot; (Blood Gold). Hàng tấn vàng được đãi bằng thủy ngân, hủy diệt môi trường, rồi chở bằng máy bay bí mật sang Thổ Nhĩ Kỳ (vụ công ty Sardes) và UAE để đổi lấy Euro tiền mặt nuôi sống bộ máy an ninh và tài trợ các hộp cứu trợ <strong>CLAP</strong> mị dân của Alex Saab (chứa sữa bột giả pha đá vôi).
          </p>
        </ArticleCard>

        {/* --- Ý 14: NARCO-STATE, CARTEL DE LOS SOLES & LỆNH TRỪNG PHẠT MỸ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.14
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            14. Nhà Nước Narco-State, Quốc Hội Lập Hiến ANC 2017 & Đòn Khóa Sổ Của Mỹ (2019)
          </h3>
        </div>

        <ArticleParagraph>
          Từ dữ liệu laptop của trùm FARC Raúl Reyes (2008), các tướng lĩnh quân đội Venezuela đã cấu kết buôn lậu ma túy lập nên <strong>Cartel de los Soles (Băng đảng Những Mặt Trời)</strong>. Vụ bắt giữ 1.3 tấn cocaine trên chuyến bay Air France sang Paris (2013) và vụ bắt hai cháu ruột của vợ Maduro (<em>Narco-Nephews</em>) tại Haiti (2015) đã phơi bày một nhà nước biến chất hoàn toàn.
        </ArticleParagraph>

        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-rose-400 mb-1">Trò Hề Quốc Hội Lập Hiến ANC (2017)</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Maduro tổ chức bầu cử gian lận (Smartmatic tố cáo thổi phồng hơn 1 triệu phiếu), lập ra ANC 545 thành viên 100% người của PSUV để tước toàn bộ quyền lực của Quốc hội hợp hiến và sa thải Tổng chưởng lý Luisa Ortega Díaz.
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-amber-400 mb-1">Cấm Vận Dầu Mỏ PDVSA & Juan Guaidó (2019)</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mỹ và 60 quốc gia công nhận Chủ tịch Quốc hội Juan Guaidó là Tổng thống lâm thời. Mỹ áp lệnh trừng phạt toàn diện PDVSA (28/1/2019), buộc Maduro phải dùng đội tàu ma tắt định vị AIS và đổi vàng lấy xăng với Iran.
            </p>
          </div>
        </div>

        <ArticleCallout variant="danger" title="Tòa án Tối cao Vương quốc Anh phong tỏa 31 tấn vàng dự trữ (1.95 tỷ USD)">
          <ArticleParagraph>
            Tòa án Tối cao Anh phán quyết <strong>đóng băng 31 tấn vàng dự trữ của Ngân hàng Trung ương Venezuela</strong> gửi tại hầm ngầm Bank of England, từ chối trao trả cho Maduro vì London chỉ công nhận tính chính danh của chính phủ lâm thời, đẩy chế độ Caracas vào cảnh cô lập tuyệt đối trên thị trường tài chính quốc tế.
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P4.5: LỜI KẾT — TRIẾT LUẬN THỊ TRƯỜNG & DONATE CRYPTO              */}
      {/* ================================================================== */}
      <ArticleSection
        id="loi-ket-bai-hoc-lich-su"
        sectionBadge="P5.1"
        badge="Tổng kết & Bài học"
        title="Chu Kỳ Bi Kịch 500 Năm, Triết Luận Thị Trường & Tài Nguyên Kỷ Nguyên AI"
        subtitle="Lịch sử lặp lại lần đầu là bi kịch, lần thứ hai là trò hề. Bài học xương máu về thể chế và thị trường tự do."
      >
        <ArticleQuote
          quote="Hegel từng nhận xét rằng tất cả các sự kiện và nhân vật vĩ đại trong lịch sử thế giới xuất hiện hai lần. Nhưng ông đã quên nói thêm: Lần đầu là bi kịch, lần thứ hai là trò hề."
          context="Karl Marx — Ngày 18 tháng Sương Mù của Louis Bonaparte (1852)"
        />

        {/* --- Ý 15: BẢN CHẤT THỊ TRƯỜNG, TIỀN TỆ & TÀI NGUYÊN MỚI AI --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 4.15
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            15. Bản Chất Của &quot;Thị Trường&quot;, Sự Mù Lòa Có Hệ Thống & Tài Nguyên Mới (AI / Dữ Liệu)
          </h3>
        </div>

        <ArticleParagraph>
          Từ thời Columbus đi săn hương liệu cho đến thế kỷ 21 săn dầu mỏ và các cuộc thanh trừng chính trị, quy luật muôn đời vẫn bất biến: <strong>Nhu cầu tạo ra Thị trường, và Thị trường tạo ra Quái vật.</strong>
        </ArticleParagraph>

        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">&quot;Phân công lao động&quot; &amp; Sự Mù Lòa Có Hệ Thống</h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Phân công lao động đã dựng lên bức tường ngăn cách giữa người tiêu dùng và nỗi đau của người sản xuất. Một quý tộc ở Paris uống cốc sô-cô-la ngọt ngào mà không ngửi thấy mùi máu của nô lệ da đen; một CEO ở New York ký lệnh sa thải hàng ngàn người hay đẩy trẻ em châu Phi vào hầm mỏ khai thác Cobalt bằng một cú nhấp chuột. <strong>Tiền bạc</strong> ra đời như một công cụ trừu tượng hóa và tẩy trắng giá trị, biến máu, mồ hôi và tài nguyên hữu hạn thành những con số vô cảm trên màn hình máy tính.
          </p>
        </ArticleCard>

        <ArticleQuote
          quote="Với lợi nhuận 10%, tư bản sẽ đảm bảo có mặt ở khắp mọi nơi; 20% sẽ tạo ra sự hăm hở; 50% sẽ gây ra sự táo bạo rõ rệt; 100% sẽ khiến nó sẵn sàng chà đạp lên mọi luật lệ của loài người; và với 300%, thì không còn tội ác nào mà nó không dám phạm phải, ngay cả khi chủ nhân của nó có nguy cơ bị treo cổ."
          context="Karl Marx — Tư Bản (Das Kapital), Tập 1"
        />

        <ArticleParagraph>
          Đến thế kỷ 21, khi dầu mỏ đang dần thoái trào, nhân loại lại bước vào cơn khát tài nguyên mới: <strong>Dữ liệu (Data) và Trí tuệ Nhân tạo (AI)</strong>. Chúng ta lại còng lưng cống hiến dữ liệu miễn phí cho các tập đoàn Big Tech công nghệ, tiếp tục một vòng lặp Ouroboros bất tận của lịch sử văn minh nhân loại.
        </ArticleParagraph>

        {/* 3 Chu kỳ lịch sử 500 năm */}
        <div className="my-8 space-y-3">
          <div className="rounded-xl border border-amber-500/30 bg-card/40 p-4">
            <div className="font-bold text-amber-400 text-sm mb-1">Chu kỳ 1: Bạc Potosí & Ngọc Trai Thế kỷ 16</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Cơn cuồng bạc Potosí và ảo ảnh El Dorado $\rightarrow$ Thực dân cướp bóc, bóc lột thổ dân $\rightarrow$ Đế quốc Tây Ban Nha vỡ nợ 4 lần vì lạm phát bạc, đất nước chìm trong nghèo đói.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="font-bold text-rose-400 text-sm mb-1">Chu kỳ 2: Cacao Criollo & Lãnh Chúa Thế kỷ 18-19</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Độc quyền Cacao đưa Mantuano lên đỉnh giàu sang $\rightarrow$ Độc canh giết chết sản xuất nội địa $\rightarrow$ Giá Cacao sập, đất nước nát bét trong 100 năm nội chiến Caudillismo.
            </p>
          </div>

          <div className="rounded-xl border border-purple-500/30 bg-card/40 p-4">
            <div className="font-bold text-purple-400 text-sm mb-1">Chu kỳ 3: Dầu Mỏ & XHCN Thế kỷ 20-21</div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Petrodollar 140 USD nuôi dưỡng ảo tưởng bao cấp và cướp bóc Expropiese $\rightarrow$ Tận diệt sản xuất tư nhân $\rightarrow$ Giá dầu sập, siêu lạm phát và thảm họa di tản 7.7 triệu người.
            </p>
          </div>
        </div>

        {/* --- PHẦN DONATE CRYPTO & LỜI BẠT CỦA TÁC GIẢ BOCCHI981 --- */}
        <div className="my-10 rounded-2xl border border-border/60 bg-card/60 p-6 shadow-2xl backdrop-blur-lg">
          <div className="mb-4 flex items-center gap-3">
            <WalletIcon className="h-6 w-6 text-amber-400" />
            <h4 className="text-lg font-bold text-foreground sm:text-xl">
              Ủng Hộ Tác Giả (Crypto Donation) — Bocchi 981
            </h4>
          </div>

          <ArticleParagraph>
            Viết những bài phân tích chuyên sâu dài kỳ (*long-form analysis*) đòi hỏi hàng trăm giờ nghiên cứu độc lập không bị kiểm duyệt và không nhận tiền của bất kỳ thế lực tài trợ nào. Nếu bạn trân trọng những giá trị tri thức chân thực này, hãy ủng hộ tác giả qua cổng tiền mã hóa:
          </ArticleParagraph>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* ETH / USDT / USDC */}
            <div className="flex flex-col items-center rounded-xl border border-border/40 bg-background/50 p-5 text-center">
              <Badge className="mb-3 bg-indigo-500/20 text-indigo-300 border-indigo-500/30">
                Ethereum / BSC / Polygon (ERC20 / BEP20)
              </Badge>
              <div className="relative mb-3 aspect-square w-44 overflow-hidden rounded-lg border border-border/50 bg-white p-2">
                <Image
                  src="/images/blog/bi-kich-tan-the-gioi/fig-124.png"
                  alt="ETH USDT Donation QR Code"
                  fill
                  className="object-contain p-2"
                />
              </div>
              <div className="font-mono text-xs text-muted-foreground break-all select-all bg-muted/40 p-2 rounded border border-border/30 w-full">
                0x4bDaa98D697021e1820501aF8710D65f82eec04b
              </div>
            </div>

            {/* BITCOIN */}
            <div className="flex flex-col items-center rounded-xl border border-border/40 bg-background/50 p-5 text-center">
              <Badge className="mb-3 bg-amber-500/20 text-amber-300 border-amber-500/30">
                Bitcoin (BTC Native SegWit)
              </Badge>
              <div className="relative mb-3 aspect-square w-44 overflow-hidden rounded-lg border border-border/50 bg-white p-2">
                <Image
                  src="/images/blog/bi-kich-tan-the-gioi/fig-125.png"
                  alt="Bitcoin Donation QR Code"
                  fill
                  className="object-contain p-2"
                />
              </div>
              <div className="font-mono text-xs text-muted-foreground break-all select-all bg-muted/40 p-2 rounded border border-border/30 w-full">
                bc1qeexcm9u43tmm5dwc6q4vk0ggevwk29w8g3k6s3
              </div>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-muted-foreground italic">
            Tác giả: <strong>Bocchi 981</strong> (15–29/1/2026)
          </div>
        </div>
      </ArticleSection>
    </>
  );
}
