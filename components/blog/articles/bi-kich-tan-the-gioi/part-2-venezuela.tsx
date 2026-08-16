"use client";

import Image from "next/image";
import {
  AnchorIcon,
  CoinsIcon,
  SkullIcon,
  ScaleIcon,
  CrownIcon,
  FlameIcon,
  AlertTriangleIcon,
  SparklesIcon,
  ExternalLinkIcon,
  CheckCircle2Icon,
  DollarSignIcon,
  ShieldAlertIcon,
  MapPinIcon,
  HelpCircleIcon,
  FileTextIcon,
  SwordsIcon,
  Building2Icon,
  UserXIcon,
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

export function Part2Venezuela() {
  return (
    <>
      {/* ================================================================== */}
      {/* P2: VENEZUELA — TRÙM CACAO, BOLÍVAR & KỶ NGUYÊN LÃNH CHÚA          */}
      {/* ================================================================== */}
      <ArticleSection
        id="venezuela-cacao-bolivar"
        sectionBadge="P2.1"
        badge="Phần 2: Venezuela"
        title="Trùm Cacao, Simón Bolívar & Kỷ Nguyên Lãnh Chúa Caudillismo"
        subtitle="Từ 'Tiểu Venice' bùn lầy, quý tộc Grandes Cacaos khởi nghĩa vì túi tiền đến trăm năm nội chiến giành đặc quyền lãnh chúa."
      >
        {/* --- Ý 1: CHUYẾN ĐI THỨ 3 & THÀNH PHỐ MA ÁM LA ISABELA --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            1. Chuyến Đi Thứ Ba (1498): Trại Giam Nổi & Sự Sụp Đổ Của La Isabela
          </h3>
        </div>

        <ArticleParagraph>
          Ngày 30/5/1498, Columbus rời cảng Sanlúcar de Barrameda với vỏn vẹn <strong>6 con tàu và 226 người</strong>. Niềm tin của Hoàng gia Tây Ban Nha sụt giảm nghiêm trọng so với chuyến thứ hai (17 tàu, 1.200 người) vì những báo cáo đói khát, dịch bệnh giang mai và sự tàn bạo bị rò rỉ về châu Âu.
        </ArticleParagraph>

        <ArticleParagraph>
          Pháo đài La Navidad bị thổ dân tiêu diệt sạch vì tội cướp bóc. Thành phố nịnh nọt <strong>La Isabela</strong> do Columbus dựng lên nằm ở nơi không có nước ngọt, đất đai cằn cỗi, biến thành một nhà xác khổng lồ vì sốt rét và giang mai trước khi bị bỏ hoang. Để có người đi biển cho chuyến thứ 3, Columbus phải xin lệnh ân xá cho tội phạm trộm cướp, biến hạm đội thành một <strong>trại giam nổi</strong> trên đại dương.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-27.jpg"
                alt="Theodor de Bry Black Legend Spanish Atrocities"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Hệ thống cống nạp tàn khốc: Thổ dân Taino bị chặt đứt 2 bàn tay đeo lủng lẳng trước cổ nếu không nộp đủ bụi vàng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-28.jpg"
                alt="Black Legend Wikipedia"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              &quot;Huyền thoại đen&quot; (Black Legend): Dân số bản địa Taino lao dốc không phanh vì lao dịch cưỡng bức và chó săn xé xác.
            </div>
          </div>
        </div>

        <ArticleCard variant="red">
          <h4 className="mb-2 font-bold text-foreground">Hệ thống Cống nạp (Tribute System) & Buôn người bù lỗ</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Mỗi người Taino trên 14 tuổi cứ 3 tháng phải nộp một chuông diều hâu (<em>hawk&apos;s bell</em>) đầy bụi vàng. Ai không đủ liền bị chặt tay cho chảy máu đến chết. Năm 1495, để bù lỗ cho Hoàng gia, Columbus lùa 1.600 người Taino, chọn 550 người tống xuống hầm tàu chở về Tây Ban Nha bán làm nô lệ (200 người chết dọc đường bị ném xác xuống biển).
          </p>
        </ArticleCard>

        {/* --- Ý 2: THUYẾT QUẢ LÊ & THAO TÚNG TÂM LÝ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            2. Thuyết &quot;Trái Đất Hình Quả Lê / Bầu Ngực&quot; & Bức Thư Mị Dân 1498
          </h3>
        </div>

        <ArticleParagraph>
          Tháng 8/1498, Columbus mò đến cửa sông Orinoco (Venezuela). Thấy lượng nước ngọt khổng lồ đẩy lùi cả nước biển, trong cơn sốt bệnh gout hành hạ và mắt mờ gần như mù, ông ta gửi về bức thư dài lê thê biện minh cho việc không tìm thấy vàng:
        </ArticleParagraph>

        <ArticleQuote
          quote="Thế giới không tròn theo cách người ta vẫn viết, mà nó có hình dạng của một quả lê... hoặc giống như một quả bóng rất tròn nhưng ở một chỗ lại nhô lên như bầu ngực của người phụ nữ, và phần núm này là nơi cao nhất gần với bầu trời nhất... Đây là những dấu hiệu vĩ đại của Thiên đường nơi hạ giới (Paraíso Terrenal)!"
          context="Bản báo cáo Carta de Colón của Christopher Columbus gửi Quốc vương Ferdinand và Nữ hoàng Isabella ngày 18/10/1498"
        />

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-29.jpg"
              alt="Christopher Columbus Archives"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Columbus vẽ nên ảo tưởng &quot;Thiên đường nơi hạ giới&quot; và kẹp theo ngọc trai Paria để che giấu sự hỗn loạn và đói khát tại thuộc địa
          </div>
        </div>

        {/* --- Ý 3: PHÁN QUAN BOBADILLA & VỤ KIỆN 300 NĂM --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            3. Bobadilla Xích Cổ Columbus (1500) & Vụ Kiện 300 Năm &quot;Pleitos Colombinos&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Tháng 8/1500, Phán quan Hoàng gia <strong>Francisco de Bobadilla</strong> cập cảng Santo Domingo, bắt gặp 2 xác người Tây Ban Nha bị treo cổ trên bến cảng. Bobadilla lập tức chiếm pháo đài, tước quyền và tống giam anh em Columbus.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-30.jpg"
              alt="Christopher Columbus in chains"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Chính đầu bếp riêng của Columbus đã khóa còng số 8 vào tay chủ cũ; Columbus bị áp giải về Tây Ban Nha trong tủi nhục
          </div>
        </div>

        <ArticleCard variant="default">
          <div className="flex items-center gap-2 font-bold text-foreground mb-2">
            <ScaleIcon className="size-5 text-amber-400" />
            <h4 className="text-base font-bold text-foreground">Vụ kiện 300 năm Pleitos Colombinos: Luật pháp là mạng nhện của kẻ mạnh</h4>
          </div>
          <div className="space-y-2 text-xs sm:text-sm text-muted-foreground leading-relaxed">
            <p>
              Hoàng gia Tây Ban Nha xù hợp đồng <em>Capitulations of Santa Fe</em> (hứa cho Columbus làm Phó Vương trọn đời và hưởng 10% lợi nhuận mãi mãi). Viện cớ &quot;Lợi ích quốc gia&quot; và Columbus cai trị tồi tệ, triều đình phớt lờ các điều khoản.
            </p>
            <p>
              Con cháu Columbus đâm đơn kiện lên Hội đồng Ấn Độ (<em>Consejo de Indias</em>). Vụ kiện bị bộ máy quan liêu dây dưa kéo dài <strong>gần 300 năm (1508 đến 1790)</strong>, đến đời cháu nội Luis Colón phải đầu hàng nhận chức danh hữu danh vô thực <em>Công tước Veragua</em>.
            </p>
          </div>
        </ArticleCard>

        <ArticleQuote
          quote="Luật pháp giống như mạng nhện; nó bắt được những con ruồi nhỏ, nhưng lại để cho ve bắp cày và ong lớn xé toạc mà bay qua."
          context="Triết gia cổ đại Anacharsis — Bản chất của bộ máy tư pháp phục vụ kẻ thống trị"
        />

        {/* --- Ý 4: NGUỒN GỐC VENEZIOLA & BIÊN GIỚI NHÂN TẠO --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            4. Nguồn Gốc &quot;Veneziola&quot; (Tiểu Venice) & Bi Kịch Biên Giới Bằng Bút Chì
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1499, Amerigo Vespucci cùng Alonso de Ojeda nhìn thấy những ngôi nhà sàn (<em>palafitos</em>) của thổ dân trên mặt nước Hồ Maracaibo, gợi nhớ thành phố quê hương nên đặt tên là <strong>&quot;Veneziola&quot;</strong>. Trong tiếng Tây Ban Nha, hậu tố <em>-uela</em> mang hàm ý châm biếm: <strong>&quot;Venice phiên bản lỗi / tồi tàn&quot;</strong>.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-32.jpg"
                alt="Amerigo Vespucci"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Amerigo Vespucci — Nhà hàng hải sành truyền thông, người đã đặt tên cho châu Mỹ và Venezuela.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-33.jpg"
                alt="Map that gave America its name"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Bản đồ Waldseemüller 1507 — Lần đầu tiên cái tên &quot;America&quot; và &quot;Venezuela&quot; xuất hiện trên bản đồ thế giới.
            </div>
          </div>
        </div>

        <ArticleCallout variant="danger" title="Chính sách 'Reducciones' & Quốc gia Nhân tạo (Artificial Nations)">
          <ArticleParagraph>
            Thực dân lùa hàng trăm bộ lạc thù địch vào các khu tập trung <em>Reducciones</em> để kiểm đếm thu thuế và phân phối lao động khổ sai. Biên giới các quốc gia Mỹ Latinh ngày nay thực chất là <strong>những nét vẽ bút chì tùy tiện trên bàn giấy ở Madrid</strong> của các quan lại chưa từng đặt chân đến đây, châm ngòi cho hàng thế kỷ nội chiến đẫm máu sau này.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-34.jpg"
              alt="Amerigo Vespucci Map"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Bản đồ Provincia de Venezuela 1528 — Phân định hành chính phục vụ mục tiêu duy nhất: Kiểm soát dòng tiền thuế chảy về chính quốc
          </div>
        </div>

        {/* --- Ý 5: GÁN NỢ CHO NGÂN HÀNG ĐỨC WELSER & EL DORADO --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.5
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            5. Gán Nợ Thuộc Địa Cho Ngân Hàng Đức Welser (1528-1546) & Ảo Ảnh El Dorado
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1519, Vua Charles I (Hoàng đế Karl V) nợ ngập đầu ngân hàng Đức của gia tộc <strong>Welser và Fugger</strong> để chạy đua chức vị Hoàng đế La Mã Thần thánh. Năm 1528, Charles ký hiệp ước <strong>&quot;Klein-Venedig&quot;</strong>, gán toàn bộ quyền cai trị và bóc lột Venezuela cho nhà Welser để trừ nợ!
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-36.jpg"
                alt="Nicolaus Federmann"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Nikolaus Federmann — Thống đốc Đức điều hành Venezuela theo tư duy chủ nợ siết nợ tàn khốc.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-37.jpg"
                alt="Hernando De Soto Spanish Conquistador"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Bọn chủ nợ Đức xích thổ dân thành hàng dài bắt làm nô lệ, ai đi chậm thì chặt đầu tại chỗ để khỏi tốn công tháo xích.
            </div>
          </div>
        </div>

        {/* Ảo ảnh El Dorado */}
        <ArticleCard variant="amber">
          <h4 className="mb-2 font-bold text-foreground">Huyền thoại Thành phố Vàng El Dorado: Cú lừa xuyên rừng rậm</h4>
          <ArticleParagraph>
            Bắt nguồn từ nghi lễ phủ bụi vàng lên người thủ lĩnh (<em>Zipa</em>) và ném ngọc lục bảo xuống hồ Guatavita của tộc <strong>Muisca</strong>, câu chuyện bị thổi phồng thành vương quốc dát vàng. Thổ dân khôn ngoan liên tục lừa đám thực dân: <em>&quot;Ở đây không có vàng, đi 10 ngày đường qua ngọn núi kia là có El Dorado!&quot;</em>. Hàng ngàn binh lính Đức và Tây Ban Nha đã phát điên, ăn thịt lẫn nhau và chết vì sốt rét trong rừng sâu.
          </ArticleParagraph>
        </ArticleCard>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-38.jpg"
              alt="Muisca Gold Raft"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Bè vàng Muisca Raft — Nghi thức tôn giáo bản địa bị đám thực dân biến tướng thành truyền thuyết El Dorado điên rồ
          </div>
        </div>

        <ArticleParagraph>
          Năm 1546, khi Tây Ban Nha phát hiện mỏ bạc Potosí giàu có, Charles V lật kèo đuổi bọn Đức. Quan chức Tây Ban Nha <strong>Juan de Carvajal</strong> mở tiệc phục kích, dùng dao rựa chặt đầu Thống đốc Đức Philipp von Hutten và Bartholomeus Welser VI tại El Tocuyo, gửi thông điệp đanh thép: <strong>&quot;Ở đây luật pháp là lưỡi kiếm của người Tây Ban Nha, không phải tờ giấy nợ của bọn Đức!&quot;</strong>.
        </ArticleParagraph>

        {/* --- Ý 6: GRANDES CACAOS & HỆ THỐNG CASTA --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.6
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            6. &quot;Grandes Cacaos&quot; (Trùm Cacao), Giới Mantuano & Hệ Thống Đẳng Cấp Casta
          </h3>
        </div>

        <ArticleParagraph>
          Venezuela chuyển sang kinh tế đồn điền độc canh Cacao. Giống cacao bản địa <strong>Criollo Porcelana</strong> là &quot;Rolls-Royce của thế giới Cacao&quot; — hạt trắng như sứ, thơm béo ngậy, biến xuất xứ <em>&quot;Caracas&quot;</em> thành thương hiệu xa xỉ phẩm toàn cầu.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-39.png"
                alt="Encomendero Abusing Labourer"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Hệ thống Encomienda (ủy thác): Đạo đức giả dưới danh nghĩa &quot;cải đạo cứu rỗi linh hồn&quot; để bóc lột thổ dân như nô lệ.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-40.jpg"
                alt="Chocolate in Painting"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Giáo hoàng phán &quot;Chất lỏng không phá vỡ quy tắc ăn chay&quot;, đưa sô-cô-la Caracas thành cứu tinh calo cho giới thượng lưu Công giáo.
            </div>
          </div>
        </div>

        {/* Mantuano & Absentee Landlord */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-foreground mb-1">Giới Mantuano (&quot;Địa chủ vắng mặt&quot;)</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tên gọi bắt nguồn từ khăn trùm đầu ren <em>Manta</em> đắt tiền. Họ giao việc đồn điền cho cai ký tàn bạo, rút hết về Caracas xây biệt thự ngàn mét vuông, sống đời xa hoa nhập khẩu rượu Pháp và lụa Ý.
            </p>
          </div>

          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-foreground mb-1">Ám ảnh &quot;Máu Tinh Khiết&quot; (Limpieza de Sangre)</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Giới Mantuano chỉ kết hôn cận huyết với nhau. Người lai giàu có muốn làm quan phải mua chứng chỉ <em>Cédula de Gracias al Sacar</em> của Vua để được công nhận là &quot;trắng về mặt pháp lý&quot;.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-41.jpg"
                alt="Mantilla Veil"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Khăn trùm ren Mantilla — Biểu tượng phân biệt đẳng cấp thượng lưu của giới phụ nữ Mantuano Caracas.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-42.jpg"
                alt="Casta System Painting"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Hệ thống đẳng cấp Casta: Peninsulares (TBN chính quốc) &gt; Criollos (Grandes Cacaos) &gt; Mestizos, Mulattos, Nô lệ da đen.
            </div>
          </div>
        </div>

        {/* --- Ý 7: ĐỘC QUYỀN GUIPUZCOANA & CÁCH MẠNG BOLÍVAR --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.7
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            7. Độc Quyền Guipuzcoana & Cuộc Đảo Chính 1810 Của Simón Bolívar
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1728, Tây Ban Nha cấp quyền độc quyền cho <strong>Công ty Guipuzcoana</strong> hoạt động như băng đảng mafia ép giá cacao xuống đáy. Tầng lớp Grandes Cacaos uất ức bắt tay buôn lậu với Anh và Hà Lan, biến bờ biển Venezuela thành điểm nóng xung đột thương mại.
        </ArticleParagraph>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-43.jpg"
              alt="Real Compania Guipuzcoana"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Công ty Hoàng gia Guipuzcoana — Độc quyền bóp nghẹt nông dân và kích ngòi cho các phong trào buôn lậu và nổi loạn
          </div>
        </div>

        <ArticleCard variant="default">
          <h4 className="mb-2 font-bold text-foreground">Cuộc cách mạng của những chiếc mặt nạ (19/4/1810)</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Năm 1808, Napoleon chiếm Tây Ban Nha. Nhân cơ hội triều đình tê liệt, ngày 19/4/1810, giới Mantuano (trong đó có thiếu gia giàu nứt đố đổ vách <strong>Simón Bolívar</strong>) làm đảo chính lật đổ Tổng trấn Tây Ban Nha với lý do mị dân: <em>&quot;Bảo vệ Vua Ferdinand VII chống Pháp&quot;</em>. Thực chất, việc đầu tiên họ làm là mở toang cửa khẩu bán cacao cho Anh và Mỹ!
          </p>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-45.png"
                alt="Simon Bolivar Portrait"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Simón Bolívar — Thiếu gia Mantuano sở hữu đồn điền cacao và mỏ đồng bạt ngàn, người khởi xướng cuộc cách mạng giải phóng.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-46.jpg"
                alt="Battle of Ibarra Simon Bolivar"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Chiến trường Nam Mỹ đẫm máu — Nơi xương máu của lính nghèo chăn bò Llaneros xây nên danh vọng cho các tướng lĩnh.
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Vì hiến pháp 1811 chỉ trao quyền cho người giàu, tướng bảo hoàng <strong>José Tomás Boves</strong> đã dẫn dắt đội kỵ binh chăn bò <em>Llaneros</em> nghèo đói nổi dậy tàn sát giới quý tộc Mantuano. Năm 1814, Bolívar thua chạy trối chết sang Haiti. Tổng thống da đen <strong>Alexandre Pétion</strong> cấp súng đạn cho Bolívar với điều kiện duy nhất: <strong>&quot;Mày phải giải phóng nô lệ ở Nam Mỹ!&quot;</strong>.
        </ArticleParagraph>

        {/* --- Ý 8: CÚ LỪA CHIA ĐẤT & CÁI CHẾT CỦA BOLÍVAR --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.8
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            8. Cú Lừa Chia Đất, Cái Chết Của Bolívar & Kỷ Nguyên Lãnh Chúa (Caudillismo)
          </h3>
        </div>

        {/* 2 Cú lừa lớn hậu độc lập */}
        <div className="my-6 space-y-3">
          <div className="rounded-xl border border-amber-500/30 bg-card/40 p-4">
            <div className="flex items-center gap-2 font-bold text-amber-400 mb-1">
              <CoinsIcon className="size-4" />
              <h5>Cú lừa &quot;Phiếu nợ đất đai&quot; (Land Bounty Bonds)</h5>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thay vì chia đất thật, chính phủ phát &quot;giấy nợ đất đai&quot;. Tướng <strong>José Antonio Páez</strong> ép lính nghèo mù chữ bán lại phiếu nợ với giá 5 xu đổi lấy rượu bánh mì, rồi mang giấy nợ lên đổi lấy các đại điền trang khổng lồ. Páez từ gã chăn bò biến thành địa chủ giàu nhất Venezuela.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="flex items-center gap-2 font-bold text-rose-400 mb-1">
              <UserXIcon className="size-4" />
              <h5>Cú lừa &quot;Luật về Tử Cung&quot; (Ley de Vientre 1821)</h5>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Quy định con nô lệ sinh ra được tự do nhưng phải phục vụ chủ đến 21 tuổi để &quot;trả công nuôi&quot;. Đến năm 1854 mới xóa bỏ chế độ nô lệ vì thuê nhân công tự do chết đói rẻ hơn nuôi nô lệ trọn đời!
            </p>
          </div>
        </div>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-50.jpg"
              alt="Death of Simon Bolivar 1830"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Cái chết thảm hại của Bolívar (17/12/1830) tại Santa Marta — Khi chết phải mượn áo sơ mi của thương nhân Tây Ban Nha để khâm liệm
          </div>
        </div>

        {/* 6 sự thật cay đắng của Bolívar */}
        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">6 Sự Thật Cay Đắng Bolívar để lại trước khi chết (Thư gửi Tướng Flores 1830):</h4>
          <ol className="list-inside list-decimal space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li><strong>Châu Mỹ là nơi không thể cai trị (ungovernable).</strong></li>
            <li><strong>Những kẻ phục vụ cách mạng đang &quot;cày bừa trên biển cả&quot;.</strong></li>
            <li><strong>Thứ duy nhất có thể làm ở châu Mỹ là di cư đi chỗ khác.</strong></li>
            <li><strong>Đất nước sẽ rơi vào tay đám đông cuồng loạn, sau đó là những tên bạo chúa vô hình.</strong></li>
            <li><strong>Bị tàn phá bởi tội ác đến mức châu Âu chẳng thèm quay lại xâm lược nữa.</strong></li>
            <li><strong>Nếu có thể quay ngược thời gian, ta thà không sinh ra trên đời.</strong></li>
          </ol>
        </ArticleCard>

        {/* 100 năm Caudillismo */}
        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-52.jpg"
                alt="Jose Antonio Paez"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              José Antonio Páez — &quot;Bố già&quot; cai trị Venezuela như một trang trại bò khổng lồ, khởi đầu chu kỳ Caudillismo chém giết.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-53.jpg"
                alt="Antonio Guzman Blanco"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Antonio Guzmán Blanco — Độc tài mê nước Pháp, biến ngân khố thành máy ATM cá nhân và dựng tượng chính mình khắp nơi.
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Thế kỷ 19 của Venezuela kết thúc trong đống tro tàn của <strong>Nội chiến Liên bang (Guerra Federal)</strong> khiến hơn 100.000 người chết (10% dân số). Quy luật &quot;mạnh được yếu thua&quot; đẩy đất nước vào tay các độc tài vùng Andes như <strong>Cipriano Castro</strong> và &quot;Caudillo Chúa&quot; <strong>Juan Vicente Gómez</strong> (cai trị 27 năm bằng nhà tù và tra tấn) — dọn đường cho kỷ nguyên dầu mỏ thế kỷ 20.
        </ArticleParagraph>
      </ArticleSection>
    </>
  );
}
