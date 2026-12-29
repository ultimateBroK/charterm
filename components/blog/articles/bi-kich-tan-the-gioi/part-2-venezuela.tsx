"use client";

import {
  AnchorIcon,
  CoinsIcon,
  SkullIcon,
  ScaleIcon,
  CrownIcon,
  FlameIcon,
  AlertTriangleIcon,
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
  ArticleImage,
} from "../../blog-article-shell";
import { Badge } from "@/components/panelui/badge";

export function Part2Venezuela() {
  return (
    <>
      <ArticleSection
        id="venezuela-cacao-bolivar"
        badge="Phần 2: Venezuela"
        icon={AnchorIcon}
        title="Trùm Cacao, Simón Bolívar & Kỷ Nguyên Lãnh Chúa Caudillismo"
        subtitle="Từ 'Tiểu Venice' bùn lầy, quý tộc Grandes Cacaos khởi nghĩa vì túi tiền đến trăm năm nội chiến giành đặc quyền lãnh chúa."
      >
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Chuyến Đi Thứ Ba (1498): Trại Giam Nổi & Sự Sụp Đổ Của La Isabela
          </h3>
        </div>

        <ArticleParagraph>
          Ngày 30/5/1498, Columbus rời cảng Sanlúcar de Barrameda với vỏn vẹn <strong>6 con tàu và 226 người</strong>. Niềm tin của Hoàng gia Tây Ban Nha sụt giảm nghiêm trọng so với chuyến thứ hai (17 tàu, 1.200 người) vì những báo cáo đói khát, dịch bệnh giang mai và sự tàn bạo bị rò rỉ về châu Âu.
        </ArticleParagraph>

        <ArticleParagraph>
          Pháo đài La Navidad bị thổ dân xóa sổ vì tội cướp bóc. Thành phố nịnh nọt <strong>La Isabela</strong> do Columbus dựng lên không có nước ngọt, đất cằn, biến thành một nhà xác khổng lồ vì sốt rét và giang mai trước khi bị bỏ hoang.
        </ArticleParagraph>

        <ArticleParagraph>
          Thiếu người đi chuyến thứ ba, Columbus xin lệnh ân xá cho tội phạm trộm cướp để bổ sung thủy thủ đoàn. Hạm đội của ông thành một trại giam nổi trên đại dương.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-27.jpg"
          alt="Theodor de Bry Black Legend Spanish Atrocities"
          caption="Hệ thống cống nạp tàn khốc: Thổ dân Taino bị chặt đứt 2 bàn tay đeo lủng lẳng trước cổ nếu không nộp đủ bụi vàng." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-28.jpg"
          alt="Black Legend Wikipedia"
          caption="&quot;Huyền thoại đen&quot; (Black Legend): Dân số bản địa Taino lao dốc không phanh vì lao dịch cưỡng bức và chó săn xé xác." containerClassName="my-0"
        />
        </div>

        <ArticleCard variant="red">
          <h4 className="mb-2 font-bold text-foreground">Hệ thống Cống nạp (Tribute System) & Buôn người bù lỗ</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Mỗi người Taino trên 14 tuổi cứ 3 tháng phải nộp một chuông diều hâu (<em>hawk&apos;s bell</em>) đầy bụi vàng. Ai không đủ liền bị chặt tay cho chảy máu đến chết. Năm 1495, để bù lỗ cho Hoàng gia, Columbus lùa 1.600 người Taino, chọn 550 người tống xuống hầm tàu chở về Tây Ban Nha bán làm nô lệ (200 người chết dọc đường bị ném xác xuống biển).
          </p>
        </ArticleCard>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Thuyết &quot;Trái Đất Hình Quả Lê / Bầu Ngực&quot; & Bức Thư Mị Dân 1498
          </h3>
        </div>

        <ArticleParagraph>
          Tháng 8/1498, Columbus mò đến cửa sông Orinoco (Venezuela). Dòng nước ngọt khổng lồ đẩy lùi cả nước biển. Đang phát sốt vì bệnh gout và mắt mờ gần như mù, ông viết thư về triều đình biện minh cho chuyện không tìm thấy vàng:
        </ArticleParagraph>

        <ArticleQuote
          quote="Thế giới không tròn theo cách người ta vẫn viết, mà nó có hình dạng của một quả lê... hoặc giống như một quả bóng rất tròn nhưng ở một chỗ lại nhô lên như bầu ngực của người phụ nữ, và phần núm này là nơi cao nhất gần với bầu trời nhất... Đây là những dấu hiệu vĩ đại của Thiên đường nơi hạ giới (Paraíso Terrenal)!"
          context="Bản báo cáo Carta de Colón của Christopher Columbus gửi Quốc vương Ferdinand và Nữ hoàng Isabella ngày 18/10/1498"
        />

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-29.jpg"
          alt="Christopher Columbus Archives"
          caption="Columbus vẽ nên ảo tưởng &quot;Thiên đường nơi hạ giới&quot; và kẹp theo ngọc trai Paria để che giấu sự hỗn loạn và đói khát tại thuộc địa"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Bobadilla Xích Cổ Columbus (1500) & Vụ Kiện 300 Năm &quot;Pleitos Colombinos&quot;
          </h3>
        </div>

        <ArticleParagraph>
          Tháng 8/1500, Phán quan Hoàng gia <strong>Francisco de Bobadilla</strong> cập cảng Santo Domingo, bắt gặp 2 xác người Tây Ban Nha bị treo cổ trên bến cảng. Bobadilla lập tức chiếm pháo đài, tước quyền và tống giam anh em Columbus.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-30.jpg"
          alt="Christopher Columbus in chains"
          caption="Chính đầu bếp riêng của Columbus đã khóa còng số 8 vào tay chủ cũ; Columbus bị áp giải về Tây Ban Nha trong tủi nhục"
        />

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
          context="Triết gia cổ đại Anacharsis"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Nguồn Gốc &quot;Veneziola&quot; (Tiểu Venice) & Bi Kịch Biên Giới Bằng Bút Chì
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1499, Amerigo Vespucci cùng Alonso de Ojeda thấy những ngôi nhà sàn (<em>palafitos</em>) của thổ dân trên mặt hồ Maracaibo. Cảnh tượng gợi nhớ quê hương, nên họ đặt tên vùng đất là <strong>Veneziola</strong>. Trong tiếng Tây Ban Nha, hậu tố <em>-uela</em> mang nghĩa châm biếm: Venice phiên bản lỗi.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-31.jpg"
          alt="Los Comuneros Rebellion"
          caption="Khởi nghĩa Los Comuneros: Dân bản địa và người lai nổi dậy chống lại thuế khóa bóc lột của thực dân Tây Ban Nha"
        />

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-32.jpg"
          alt="Amerigo Vespucci"
          caption="Amerigo Vespucci: Nhà hàng hải sành truyền thông, người đã đặt tên cho châu Mỹ và Venezuela." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-33.jpg"
          alt="Map that gave America its name"
          caption="Bản đồ Waldseemüller 1507: Lần đầu tiên cái tên &quot;America&quot; và &quot;Venezuela&quot; xuất hiện trên bản đồ thế giới." containerClassName="my-0"
        />
        </div>

        <ArticleCallout variant="danger" title="Chính sách 'Reducciones' & Quốc gia Nhân tạo (Artificial Nations)">
          <ArticleParagraph>
            Thực dân lùa hàng trăm bộ lạc vốn thù địch nhau vào các khu tập trung <em>Reducciones</em> để kiểm đếm, thu thuế và chia lao động khổ sai. Biên giới nhiều nước Mỹ Latinh hôm nay chỉ là những nét bút chì vạch tùy tiện trên bàn giấy ở Madrid bởi đám quan lại chưa từng đặt chân tới đây. Các nét vẽ ấy châm ngòi cho hàng thế kỷ nội chiến sau đó.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-34.jpg"
          alt="Amerigo Vespucci Map"
          caption="Bản đồ Provincia de Venezuela 1528: Phân định hành chính phục vụ mục tiêu kiểm soát dòng thuế về chính quốc." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-35.webp"
          alt="Spanish Conquistador Print"
          caption="Conquistadors từ vùng Extremadura: Đám lính đánh thuê thất nghiệp, đói khát và tàn bạo nhất đổ bộ vào Tân thế giới." containerClassName="my-0"
        />
        </div>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.5
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Gán Nợ Thuộc Địa Cho Ngân Hàng Đức Welser (1528-1546) & Ảo Ảnh El Dorado
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1519, Vua Charles I (Hoàng đế Karl V) nợ ngập đầu gia tộc ngân hàng Đức <strong>Welser và Fugger</strong> để chạy đua ngôi Hoàng đế La Mã Thần thánh. Năm 1528, ông ký hiệp ước <strong>Klein-Venedig</strong>, gán quyền cai trị và khai thác Venezuela cho nhà Welser trừ nợ.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-36.jpg"
          alt="Nicolaus Federmann"
          caption="Nikolaus Federmann: Thống đốc Đức điều hành Venezuela theo tư duy chủ nợ siết nợ tàn khốc." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-37.jpg"
          alt="Hernando De Soto Spanish Conquistador"
          caption="Bọn chủ nợ Đức xích thổ dân thành hàng dài bắt làm nô lệ, ai đi chậm thì chặt đầu tại chỗ để khỏi tốn công tháo xích." containerClassName="my-0"
        />
        </div>

        {/* Ảo ảnh El Dorado */}
        <ArticleCard variant="amber">
          <h4 className="mb-2 font-bold text-foreground">Huyền thoại Thành phố Vàng El Dorado: Cú lừa xuyên rừng rậm</h4>
          <ArticleParagraph>
            Truyền thuyết bắt nguồn từ nghi lễ phủ bụi vàng lên thủ lĩnh (<em>Zipa</em>) rồi ném ngọc lục bảo xuống hồ Guatavita của tộc <strong>Muisca</strong>. Thực dân thổi phồng nó thành một vương quốc dát vàng. Thổ dân liền tương kế tựu kế: <em>&quot;Ở đây không có vàng, đi 10 ngày đường qua ngọn núi kia là có El Dorado!&quot;</em>. Hàng ngàn lính Đức và Tây Ban Nha đã phát điên, ăn thịt nhau và chết vì sốt rét giữa rừng sâu.
          </ArticleParagraph>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-38.jpg"
          alt="Muisca Gold Raft"
          caption="Bè vàng Muisca Raft: Nghi thức tôn giáo bản địa bị đám thực dân biến tướng thành truyền thuyết El Dorado điên rồ"
        />

        <ArticleParagraph>
          Năm 1546, khi phát hiện mỏ bạc Potosí, Charles V lật kèo đuổi người Đức. Quan chức Tây Ban Nha <strong>Juan de Carvajal</strong> mở tiệc phục kích, dùng dao rựa chặt đầu Thống đốc Đức Philipp von Hutten và Bartholomeus Welser VI tại El Tocuyo, gửi thông điệp dứt khoát: <strong>&quot;Ở đây luật pháp là lưỡi kiếm của người Tây Ban Nha, không phải tờ giấy nợ của bọn Đức!&quot;</strong>
        </ArticleParagraph>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.6
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            &quot;Grandes Cacaos&quot; (Trùm Cacao), Giới Mantuano & Hệ Thống Đẳng Cấp Casta
          </h3>
        </div>

        <ArticleParagraph>
          Venezuela chuyển sang kinh tế đồn điền độc canh cacao. Giống bản địa <strong>Criollo Porcelana</strong> là Rolls-Royce của thế giới cacao: hạt trắng như sứ, thơm béo ngậy, biến nhãn xuất xứ <em>Caracas</em> thành hàng xa xỉ toàn cầu.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-39.png"
          alt="Encomendero Abusing Labourer"
          caption="Hệ thống Encomienda (ủy thác): Đạo đức giả dưới danh nghĩa &quot;cải đạo cứu rỗi linh hồn&quot; để bóc lột thổ dân như nô lệ." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-40.jpg"
          alt="Chocolate in Painting"
          caption="Giáo hoàng phán &quot;Chất lỏng không phá vỡ quy tắc ăn chay&quot;, đưa sô-cô-la Caracas thành cứu tinh calo cho giới thượng lưu Công giáo." containerClassName="my-0"
        />
        </div>

        {/* Mantuano & Absentee Landlord */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border/40 bg-card/40 p-4">
            <h5 className="font-bold text-foreground mb-1">Giới Mantuano (Địa chủ vắng mặt)</h5>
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
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-41.jpg"
          alt="Mantilla Veil"
          caption="Khăn trùm ren Mantilla: Biểu tượng phân biệt đẳng cấp thượng lưu của giới phụ nữ Mantuano Caracas." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-42.jpg"
          alt="Casta System Painting"
          caption="Hệ thống đẳng cấp Casta: Peninsulares (TBN chính quốc) &gt; Criollos (Grandes Cacaos) &gt; Mestizos, Mulattos, Nô lệ da đen." containerClassName="my-0"
        />
        </div>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.7
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Độc Quyền Guipuzcoana & Cuộc Đảo Chính 1810 Của Simón Bolívar
          </h3>
        </div>

        <ArticleParagraph>
          Năm 1728, Tây Ban Nha cấp quyền độc quyền cho <strong>Công ty Guipuzcoana</strong> hoạt động như băng đảng mafia ép giá cacao xuống đáy. Tầng lớp Grandes Cacaos uất ức bắt tay buôn lậu với Anh và Hà Lan, biến bờ biển Venezuela thành điểm nóng xung đột thương mại.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
            src="/images/blog/bi-kich-tan-the-gioi/fig-43.jpg"
            alt="Real Compania Guipuzcoana"
            caption="Công ty Hoàng gia Guipuzcoana: Độc quyền bóp nghẹt nông dân và kích ngòi cho các phong trào buôn lậu và nổi loạn"
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/bi-kich-tan-the-gioi/fig-44.jpg"
            alt="Napoleon Bonaparte chiếm Tây Ban Nha"
            caption="Napoleon Bonaparte chiếm Tây Ban Nha năm 1808: Khởi đầu chuỗi biến động chính trị dẫn đến làn sóng độc lập tại Nam Mỹ"
            containerClassName="my-0"
          />
        </div>

        <ArticleCard variant="default">
          <h4 className="mb-2 font-bold text-foreground">Cuộc cách mạng của những chiếc mặt nạ (19/4/1810)</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Năm 1808, Napoleon chiếm Tây Ban Nha. Chớp cơ hội triều đình tê liệt, ngày 19/4/1810 giới Mantuano (có cả thiếu gia giàu nứt đố đổ vách <strong>Simón Bolívar</strong>) làm đảo chính lật Tổng trấn Tây Ban Nha dưới chiêu bài: <em>&quot;Bảo vệ Vua Ferdinand VII chống Pháp&quot;</em>. Việc đầu tiên họ làm lại là mở toang cảng biển bán cacao cho Anh và Mỹ.
          </p>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-45.png"
          alt="Simon Bolivar Portrait"
          caption="Simón Bolívar: Thiếu gia Mantuano sở hữu đồn điền cacao và mỏ đồng bạt ngàn, người khởi xướng cuộc cách mạng giải phóng." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-46.jpg"
          alt="Battle of Ibarra Simon Bolivar"
          caption="Chiến trường Nam Mỹ đẫm máu: Nơi xương máu của lính nghèo chăn bò Llaneros xây nên danh vọng cho các tướng lĩnh." containerClassName="my-0"
        />
        </div>

        <ArticleParagraph>
          Vì hiến pháp 1811 chỉ trao quyền cho người giàu, tướng bảo hoàng <strong>José Tomás Boves</strong> đã kéo đội kỵ binh chăn bò <em>Llaneros</em> nghèo đói nổi dậy tàn sát giới quý tộc Mantuano.
        </ArticleParagraph>

        <ArticleParagraph>
          Năm 1814, Bolívar thua chạy sang Haiti. Tổng thống da đen <strong>Alexandre Pétion</strong> cấp súng đạn cho ông với một điều kiện duy nhất: <strong>&quot;Mày phải giải phóng nô lệ ở Nam Mỹ!&quot;</strong>
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-47.jpg"
          alt="Simón Bolívar Legendary Liberator"
          caption="Bolívar rút ra bài học: Không thể thắng nếu đa số dân nghèo và nô lệ đứng về phía kẻ thù." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-48.jpg"
          alt="Simon Bolivar British Legion"
          caption="Lính đánh thuê Anh (British Legions) &amp; kỵ binh Llaneros: Lực lượng xoay chuyển thế trận giúp Bolívar lật ngược tình thế." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-49.jpg"
          alt="Simon Bolivar Liberated Six Countries"
          caption="Giải phóng 6 quốc gia Nam Mỹ nhưng thất bại trong việc thực thi lời hứa chia đất công bằng cho người nghèo." containerClassName="my-0"
        />
        </div>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 2.8
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Cú Lừa Chia Đất, Cái Chết Của Bolívar & Kỷ Nguyên Lãnh Chúa (Caudillismo)
          </h3>
        </div>

        {/* 2 Cú lừa lớn hậu độc lập */}
        <div className="my-6 space-y-3">
          <div className="rounded-xl border border-amber-500/30 bg-card/40 p-4">
            <div className="flex items-center gap-2 font-bold text-amber-400 mb-1">
              <CoinsIcon className="size-4" />
              <h5>Phiếu nợ đất đai (Land Bounty Bonds)</h5>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thay vì chia đất thật, chính phủ phát giấy nợ đất đai. Tướng <strong>José Antonio Páez</strong> ép lính nghèo mù chữ bán lại phiếu với giá 5 xu lấy rượu và bánh mì, rồi gom giấy đổi đại điền trang. Từ gã chăn bò, Páez hóa thành địa chủ giàu nhất Venezuela.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/40 p-4">
            <div className="flex items-center gap-2 font-bold text-rose-400 mb-1">
              <ScaleIcon className="size-4" />
              <h5>Luật về Tử Cung (Ley de Vientre 1821)</h5>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Luật ghi con của nô lệ sinh ra được tự do nhưng phải hầu hạ chủ đến năm 21 tuổi để trả công nuôi. Mãi đến năm 1854 chế độ nô lệ mới chấm dứt, vì thuê lao động tự do đang chết đói rẻ hơn nuôi nô lệ cả đời.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-50.jpg"
          alt="Death of Simon Bolivar 1830"
          caption="Cái chết thảm hại của Bolívar (17/12/1830) tại Santa Marta: khi chết phải mượn áo sơ mi của thương nhân Tây Ban Nha để khâm liệm." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-51.jpg"
          alt="Simon Bolivar in Santa Marta"
          caption="Những ngày cuối cùng ở trang trại San Pedro Alejandrino: bị đám tướng lĩnh phản bội và ruồng bỏ trong nghèo đói cùng cực." containerClassName="my-0"
        />
        </div>

        {/* 6 sự thật cay đắng của Bolívar */}
        <ArticleCard variant="default">
          <h4 className="font-bold text-foreground mb-2">6 Sự Thật Cay Đắng Bolívar để lại trước khi chết (Thư gửi Tướng Flores 1830):</h4>
          <ol className="list-inside list-decimal space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>Châu Mỹ là nơi không thể cai trị (<em>ungovernable</em>).</li>
            <li>Những kẻ phục vụ cách mạng đang cày bừa trên biển cả.</li>
            <li>Thứ duy nhất có thể làm ở châu Mỹ là di cư đi chỗ khác.</li>
            <li>Đất nước sẽ rơi vào tay đám đông cuồng loạn, rồi đến những tên bạo chúa vô hình.</li>
            <li>Tội ác tàn phá nặng nề đến mức châu Âu chẳng còn muốn quay lại xâm lược.</li>
            <li>Nếu quay ngược được thời gian, ông thà không sinh ra trên đời.</li>
          </ol>
        </ArticleCard>

        {/* 100 năm Caudillismo */}
        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-52.jpg"
          alt="Jose Antonio Paez"
          caption="José Antonio Páez: &quot;Bố già&quot; cai trị Venezuela như một trang trại bò khổng lồ, khởi đầu chu kỳ Caudillismo chém giết." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-53.jpg"
          alt="Antonio Guzman Blanco"
          caption="Antonio Guzmán Blanco: Độc tài mê nước Pháp, biến ngân khố thành máy ATM cá nhân và dựng tượng chính mình khắp nơi." containerClassName="my-0"
        />
        </div>

        <ArticleParagraph>
          Thế kỷ 19 của Venezuela khép lại trong đống tro tàn <strong>Nội chiến Liên bang (Guerra Federal)</strong> với hơn 100.000 người chết, tương đương 10% dân số. Quy luật mạnh được yếu thua đẩy đất nước vào tay các độc tài vùng Andes: từ <strong>Cipriano Castro</strong> tới <strong>Juan Vicente Gómez</strong>, kẻ cai trị suốt 27 năm bằng nhà tù và tra tấn, mở đường cho kỷ nguyên dầu mỏ thế kỷ 20.
        </ArticleParagraph>
      </ArticleSection>
    </>
  );
}
