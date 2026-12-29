"use client";

import {
  CompassIcon,
  CoinsIcon,
  SkullIcon,
  ShipIcon,
  TrendingUpIcon,
  FlameIcon,
  ScaleIcon,
  AlertCircleIcon,
  ExternalLinkIcon,
  CheckCircle2Icon,
  ArrowRightIcon,
  PercentIcon,
  DollarSignIcon,
  ShieldAlertIcon,
  MapPinIcon,
  HelpCircleIcon,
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

export function Part1TanTheGioi() {
  return (
    <>
      <ArticleSection
        id="tan-the-gioi-columbus"
        badge="Phần 1: Tân thế giới"
        icon={CompassIcon}
        title="Sai Số Columbus & Cuộc Săn Hương Liệu"
        subtitle="Hải trình 1492 gian khổ, sai số toán học 25% làm teo nhỏ Trái Đất và mở ra cuộc tranh giành thuộc địa đẫm máu."
      >
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Hải Trình 1492: 90 Gã Đàn Ông &amp; Những Cỗ Quan Tài Trôi Nổi
          </h3>
        </div>

        <ArticleParagraph>
          Ba chiếc tàu <strong>Santa Maria</strong>, <strong>Pinta</strong> và <strong>Niña</strong> lênh đênh nhiều tháng giữa Đại Tây Dương, chở theo 90 gã đàn ông không rõ ngày về. Nơi trú ẩn duy nhất của họ dần biến thành ba cỗ quan tài gỗ trôi giữa biển.
        </ArticleParagraph>

        {/* 4 Cơn ác mộng sinh tử trên biển */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-amber-500/30 bg-card/50 p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold text-amber-400">
              <FlameIcon className="size-4" />
              <h4>1. Nước lườn độc dược</h4>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Phân, nước tiểu, nước biển rò rỉ trộn máu súc vật và xác chuột chết đọng thành lớp <em>bilge water</em> đặc quánh dưới đáy tàu. Hít phải thứ hơi đó, thủy thủ mờ mắt rồi ngất xỉu.
            </p>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-card/50 p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold text-rose-400">
              <SkullIcon className="size-4" />
              <h4>2. Bánh Quy Giòi Mọt</h4>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Lương khô <em>hardtack</em> cứng như đá sau vài tuần mềm ra vì giòi mọt đục khoét. Thủy thủ phải nhắm mắt ăn trong bóng tối để khỏi nhìn thấy giòi bò lúc nhúc.
            </p>
          </div>

          <div className="rounded-xl border border-blue-500/30 bg-card/50 p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold text-sky-700 dark:text-sky-400">
              <ShipIcon className="size-4" />
              <h4>3. Nước Ngọt Nhớt Xanh</h4>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Nước ngọt trữ trong thùng gỗ sồi nhanh chóng chuyển sang màu xanh lè, bốc mùi hôi thối. Uống vào không chết khát thì cũng chết vì bệnh kiết lỵ.
            </p>
          </div>

          <div className="rounded-xl border border-purple-500/30 bg-card/50 p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold text-purple-400">
              <AlertCircleIcon className="size-4" />
              <h4>4. Bệnh Hoại Huyết (Scurvy)</h4>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thiếu Vitamin C làm nướu răng sưng vù, đen sì, răng rụng lả tả, các vết thương cũ toác miệng chảy máu ròng ròng khiến nhiều thủy thủ phát điên.
            </p>
          </div>
        </div>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Cú Lừa Toán Học 25% & Ván Bài Tất Tay Tại Salamanca
          </h3>
        </div>

        <ArticleCard variant="amber">
          <div className="flex items-center gap-2 font-bold text-foreground mb-3">
            <CompassIcon className="size-5 text-amber-400" />
            <h4 className="text-base font-bold text-foreground">Bùa chú sổ sách: Xóa sổ cả Thái Bình Dương</h4>
          </div>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Để thuyết phục Nữ hoàng Isabella xuất tiền, Columbus viện dẫn tính toán thế kỷ thứ 9 của nhà thiên văn học Hồi giáo <strong>Alfraganus</strong>: 1 độ kinh tuyến dài 56,6 dặm. Nhưng ông cố tình đổi từ dặm Ả Rập (~1.850m) sang dặm La Mã/Ý (~1.480m).
            </p>
            <p>
              Cú tráo đơn vị đo đó làm Trái Đất teo lại khoảng 25%. Ghép thêm bản đồ của Toscanelli với huyền thoại Marco Polo, Columbus tin chắc từ Tây Ban Nha sang Nhật Bản (Cipangu) chỉ dài <strong>3.700 km</strong> (thực tế gần 20.000 km). Bằng phép tính ấy, ông xóa sổ luôn cả Thái Bình Dương.
            </p>
          </div>
        </ArticleCard>

        <ArticleQuote
          quote="Trái đất hình cầu (chúng tôi biết thừa nó tròn), nhưng chu vi của nó khoảng 40.000 km theo Eratosthenes. Nếu đi về phía Tây, quãng đường đến Ấn Độ là quá xa, không tàu nào chở đủ nước và thức ăn. Mày đi là chết."
          context="Hội đồng Thẩm định Hoàng gia Tây Ban Nha (The Talavera Commission) tại Đại học Salamanca năm 1486"
        />

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-02.jpg"
          alt="Hài cốt và thân thế bí ẩn của Christopher Columbus"
          caption="Hài cốt và thân thế bí ẩn của Christopher Columbus: kẻ đánh bạc bằng mạng sống của thủy thủ đoàn"
        />

        {/* 3 ngày sinh tử */}
        <div className="my-6 rounded-xl border border-border/40 bg-muted/20 p-5">
          <h4 className="mb-2 font-bold text-foreground">Canh bạc 3 ngày cuối cùng (10/10/1492 &rarr; 12/10/1492)</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Đến ngày 10/10/1492, thủy thủ đoàn nổi loạn đòi cắt cổ Columbus để quay đầu. Columbus phải cầu xin và hứa: <em>&quot;Nếu trong 3 ngày không thấy đất liền sẽ quay về&quot;</em>.
          </p>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Đúng ngày 12/10, họ trông thấy bờ cát đảo Bahamas. Columbus cắm cờ nhận chủ quyền, đinh ninh đây là quần đảo hương liệu Ấn Độ nên gọi người bản địa là <strong>Indios (người Ấn)</strong>. Cái tên nhầm lẫn ấy bám theo cả châu lục đến tận hôm nay.
          </p>
        </div>

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Động Cơ Thực Sự: Cái Bụng &amp; Cơn Khát Hương Liệu
          </h3>
        </div>

        <ArticleCallout variant="warning" title="Vượt đại dương vì vinh quang hay vì cái bụng?">
          <ArticleParagraph>
            Sách sử ca tụng lòng quả cảm, nhưng thứ đẩy cả giới quý tộc lẫn đám thủy thủ liều mạng vượt biển chỉ có một: <strong>hương liệu phương Đông</strong>. Đây là thứ hàng gây nghiện hợp pháp mang lại lợi nhuận gấp hàng chục đến hàng trăm lần vốn bỏ ra.
          </ArticleParagraph>
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-03.jpg"
          alt="5 of the worst smells in medieval London"
          caption="Mùi hôi thối đặc trưng của đô thị châu Âu thời trung cổ: Rác rưởi, cống rãnh lộ thiên và thịt muối oi thiu"
        />

        {/* Bối cảnh 3 yếu tố dẫn tới cơn khát gia vị */}
        <div className="my-6 space-y-3">
          <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-card/40 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-bold text-amber-400 text-sm">
              1
            </span>
            <div>
              <h5 className="font-semibold text-foreground">Blood Month &amp; Nỗi ám ảnh thịt muối oi thiu</h5>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Mùa đông cỏ chết không nuôi nổi gia súc, dân châu Âu phải giết thịt hàng loạt vào tháng 11 (<em>Blood Month</em>). Không có tủ lạnh, họ ướp muối mặn chát. Sau vài tuần, thịt bốc mùi oi (<em>rancid</em>) của xác đang phân hủy nhẹ. Tiêu, quế, hồi, nhục đậu khấu đánh lừa vị giác, át mùi thối và kích thích tiêu hóa để khỏi nôn mửa.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-card/40 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-bold text-amber-400 text-sm">
              2
            </span>
            <div>
              <h5 className="font-semibold text-foreground">Vệ sinh tồi tệ &amp; Hội chứng sợ tắm</h5>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Từ dân thường đến vua chúa châu Âu đều tin rằng tắm nước nóng làm giãn lỗ chân lông, mở cửa cho dịch bệnh. Nữ hoàng Isabella tự hào cả đời chỉ tắm 2 lần: khi mới sinh và trước ngày cưới. Quý tộc đeo túi thơm <em>pomanders</em> nhồi đinh hương, quế bên người để át mùi cơ thể.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-card/40 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-bold text-amber-400 text-sm">
              3
            </span>
            <div>
              <h5 className="font-semibold text-foreground">Dịch hạch (Cái Chết Đen) & Niềm tin tâm linh</h5>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Chuột mang bọ chét truyền bệnh dịch hạch hoành hành khắp châu Âu. Nhục đậu khấu và đinh hương được đồn thổi là vị thuốc thần có thể xua đuổi khí độc và phòng chống dịch hạch, đẩy giá trị của chúng lên hàng tài sản hoàng gia.
              </p>
            </div>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-04.jpg"
          alt="Early Modern Political Satire and Sex"
          caption="Quý tộc châu Âu dùng túi thơm gia vị đeo bên người để át đi mùi hôi hám của quần áo len ẩm mốc." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-05.jpg"
          alt="Rat Plague Black Death"
          caption="Môi trường đô thị ngập rác rưởi nuôi dưỡng dịch hạch Cái Chết Đen cướp đi 1/3 dân số châu Âu." containerClassName="my-0"
        />
        </div>

        <ArticleQuote
          quote="Sàn nhà của các ngôi nhà Anh được phủ bằng lau sậy, nhưng lớp dưới cùng thường không được thay đổi trong 20 năm, chứa đựng nhổ nhét, nôn mửa, nước tiểu của chó và người, bia đổ và các mảnh vụn cá không thể kể xiết."
          context="Học giả Erasmus mô tả điều kiện vệ sinh khi đến thăm London thế kỷ 15"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Kinh Tế Học Hạt Tiêu & Độ Điên Nhục Đậu Khấu (Lãi 60.000%)
          </h3>
        </div>

        {/* Chuỗi cung ứng Hạt tiêu */}
        <ArticleCard variant="default">
          <h4 className="mb-3 font-bold text-foreground">Chuỗi trung gian đẩy giá Hạt tiêu (Black Pepper) lên mây xanh:</h4>
          <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">1. Nông dân Ấn Độ:</span> Hái tiêu tại Malabar &rarr; Bán cho thương buôn Ả Rập <strong>(x2 vốn)</strong>.
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">2. Thương buôn Ả Rập:</span> Chở qua Biển Đỏ &rarr; Bán cho triều Mamluk Ai Cập <strong>(x5 vốn)</strong>.
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">3. Sultan Mamluk:</span> Độc quyền bán cho thương nhân Cộng hòa Venice <strong>(x10 vốn)</strong>.
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">4. Hải quân Venice:</span> Chở về châu Âu bán cho quý tộc Anh, Pháp, Đức <strong>(x50 - x100)</strong>.
            </div>
          </div>
          <div className="mt-4 border-t border-border/30 pt-3 text-xs text-amber-800 dark:text-amber-300">
            Một thợ thủ công lành nghề phải làm việc quần quật <strong>2 đến 3 tuần</strong> chỉ để mua được 1 nắm hạt tiêu. Hạt tiêu được dùng để đóng thuế đất (<em>Peppercorn rent</em>) thay cho vàng ròng.
          </div>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-06.jpg"
          alt="Nutmeg Tree Myristica Sp"
          caption="Cây Nhục đậu khấu (Nutmeg): thứ hạt thần thánh chỉ mọc trên đảo Run nhỏ bé ở quần đảo Banda Indonesia." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-07.webp"
          alt="The Spice That Built Venice"
          caption="Venice dựng cơ đồ nhờ độc quyền mậu dịch hương liệu Địa Trung Hải." containerClassName="my-0"
        />
        </div>

        {/* Comparison: Nutmeg vs Cocaine vs Magellan */}
        <div className="my-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <ArticlePillarCard
            pillarNumber="1"
            title="Nhục Đậu Khấu: Lãi 60.000%"
            badgeColor="emerald"
          >
            <p className="text-xs text-muted-foreground leading-relaxed">
              Một túi nhục đậu khấu từ đảo Run về Amsterdam đổi được 1 con bò sữa. Đế quốc Anh và Hà Lan ký hiệp ước Breda, đổi cả <strong>đảo Manhattan (New York)</strong> lấy đảo Run.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="2"
            title="Vasco da Gama: Lãi 6.000%"
            badgeColor="blue"
          >
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dù một nửa thủy thủ đoàn chết vì bệnh tật và đắm tàu, khoang tàu hương liệu mang về cố quốc vẫn mang lại <strong>lợi nhuận ròng gấp 60 lần</strong> toàn bộ vốn đầu tư ban đầu.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="3"
            title="Tàu Victoria (Magellan)"
            badgeColor="amber"
          >
            <p className="text-xs text-muted-foreground leading-relaxed">
              Khởi hành 5 tàu với 270 người, chỉ <strong>1 tàu và 18 người</strong> sống sót quay về. Nhưng 26 tấn đinh hương trong hầm đủ trả nợ cả 5 tàu, trả đủ lương mà vẫn còn lãi lớn.
            </p>
          </ArticlePillarCard>
        </div>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-08.jpg"
          alt="240 men started Magellans voyage Only 18 finished it"
          caption="Chuyến đi vòng quanh thế giới của Magellan: 270 người ra đi, chỉ 18 người sống sót trở về trên tàu Victoria với 26 tấn đinh hương"
        />
      </ArticleSection>

      <ArticleSection
        id="vang-bac-va-no-le"
        badge="Phần 1: Tân thế giới"
        icon={CoinsIcon}
        title="Vàng Bạc, Lương Thực & Khế Ước Nô Lệ Đại Tây Dương"
        subtitle="Dòng thác bạc Potosí làm điên đảo châu Âu, cuộc trao đổi sinh học Columbian Exchange và cái giá diệt chủng người bản địa."
      >
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Cú Sốc 1453: Mehmed II Đóng Sập Cửa & Đẩy Châu Âu Ra Biển
          </h3>
        </div>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-09.jpg"
          alt="1453 The Fall of Constantinople"
          caption="1453: Sultan Mehmed II của Ottoman đánh sập thành Constantinople, đóng sập con đường tơ lụa bộ hành"
        />

        <ArticleParagraph>
          Năm 1453, Sultan Mehmed II đánh chiếm Constantinople, đóng sập Con đường Tơ lụa trên bộ. Hàng phương Đông như tơ lụa và đồ sứ hoa lam thời Minh (thứ châu Âu gọi là vàng trắng) lập tức tắc nghẽn, giá vọt lên ngang vàng ròng.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-10.jpg"
          alt="Imperial Blue and White Porcelain"
          caption="Đồ sứ hoa lam thời Minh: &quot;Vàng trắng&quot; mỏng như vỏ trứng, vang tiếng như chuông mà châu Âu suốt 3 thế kỷ không thể làm nhái được." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-11.png"
          alt="Ottomans block of the Silk Road"
          caption="Bản đồ phong tỏa Con đường Tơ lụa của đế quốc Ottoman buộc bán đảo Iberia phải lao ra Đại Tây Dương tìm đường mới." containerClassName="my-0"
        />
        </div>

        {/* Thế kẹt của Bán đảo Iberia */}
        <div className="my-6 rounded-xl border border-border/40 bg-card/40 p-5">
          <h4 className="font-bold text-foreground mb-2">Thế kẹt địa chính trị của bán đảo Iberia</h4>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              Tây Ban Nha và Bồ Đào Nha nằm ở rìa thế giới (<em>finis terrae</em>). Phía Đông bị Ottoman và Venice chặn, phía Nam là Bắc Phi Hồi giáo Moors, phía Bắc là Pháp và băng tuyết.
            </p>
            <p>
              Bị dồn vào chân tường, hai vương triều chọn hai hướng thoát hiểm: Bồ Đào Nha (Vasco da Gama) men theo bờ biển châu Phi vòng qua Mũi Hảo Vọng; Tây Ban Nha (Columbus) đánh cược thẳng sang phía Tây vượt Đại Tây Dương.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-12.webp"
          alt="Map of Iberian Peninsula"
          caption="Bán đảo Iberia ở rìa tận cùng thế giới bị dồn vào thế phải tìm đường biển vượt đại dương." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-13.webp"
          alt="Vasco da Gama at Cape of Good Hope"
          caption="Vasco da Gama vượt Mũi Hảo Vọng sang Ấn Độ Dương mở đường cho đế quốc Bồ Đào Nha." containerClassName="my-0"
        />
        </div>

        <ArticleQuote
          quote="Phải tìm cách đi vòng sau lưng thằng Thổ, đâm một phát vào sườn nó, cướp nguồn hàng của nó, vừa để làm giàu, vừa để triệt hạ nguồn tài chính của kẻ thù."
          context="Tư duy chiến lược của các vương triều Iberia sau khi Constantinople thất thủ"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Mỏ Bạc Potosí, Cách Mạng Giá Cả & Tuyến Đường Manila Galleon
          </h3>
        </div>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-14.jpg"
          alt="Story of Potosi silver mine"
          caption="Mỏ bạc Potosí (Cerro Rico - Núi Giàu) ở Bolivia: 60% lượng bạc thế giới được đào bởi xương máu nô lệ"
        />

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-15.jpg"
          alt="Potosi Silver Mine 1590"
          caption="Địa ngục bên trong mỏ bạc Potosí năm 1590: Nô lệ lao động khổ sai trong hầm tối đầy khói độc thủy ngân." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-16.jpg"
          alt="Spanish Treasure Fleet Galleons"
          caption="Hạm đội tàu kho báu Galleon chở hàng ngàn tấn bạc vượt Đại Tây Dương về cảng Seville." containerClassName="my-0"
        />
        </div>

        {/* Vòng chảy bạc Tây Ban Nha */}
        <ArticleCard variant="default">
          <h4 className="mb-2 font-bold text-foreground">Kẻ cướp bạc không phải kẻ giàu</h4>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Hàng ngàn tấn bạc đổ về Seville gây ra <strong>Cách Mạng Giá Cả (The Price Revolution)</strong>. Nhưng Vua Philip II đốt sạch số bạc đó vào các cuộc chiến khắp châu Âu và vay nóng của ngân hàng Đức (nhà Fugger) lẫn ngân hàng Genova (Ý). Bạc vừa cập cảng đã chảy thẳng sang túi chủ nợ.
            </p>
            <p>
              Dân Tây Ban Nha quen thói ỷ lại, bỏ bê sản xuất: <em>&quot;Cần vải? Mua của Anh. Cần súng? Mua của Đức. Cần lúa mì? Mua của Pháp.&quot;</em> Bạc châu Mỹ chảy qua Tây Ban Nha như nước qua kẽ tay, rồi đọng lại ở kho tiền Anh và Hà Lan, đắp nền cho Cách Mạng Công Nghiệp.
            </p>
          </div>
        </ArticleCard>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-17.jpg"
          alt="The Manila Galleon Trade"
          caption="The Manila Galleon: tuyến đường huyết mạch nối bạc châu Mỹ với thị trường tơ lụa gốm sứ Trung Hoa nhà Minh"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Khoai Tây & Đường Mía: &quot;Ngân Hàng Calo&quot; Chạy Cỗ Máy Vô Sản
          </h3>
        </div>

        <ArticleCallout variant="info" title="Khoai tây: Nhiên liệu cho Cách Mạng Công Nghiệp">
          <ArticleParagraph>
            Nếu bạc là máu (tiền tệ), khoai tây và ngô là xăng (năng lượng) nuôi cỗ máy giai cấp vô sản châu Âu. Trên cùng một diện tích, khoai tây Andes cho lượng calo gấp 2 đến 4 lần lúa mì. Củ mọc dưới đất nên tránh được bão gió lẫn vó ngựa chiến tranh.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-18.jpg"
          alt="The Potato Eaters Van Gogh"
          caption="&quot;Những người ăn khoai&quot; (Van Gogh): bữa ăn cứu đói kinh điển của tầng lớp lao động bần cùng châu Âu." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-19.jpg"
          alt="Der Konig uberall Frederick the Great"
          caption="Frederick Đại đế của Phổ cho lính canh cánh đồng khoai tây hoàng cung giả vờ ngủ gật để dân chúng vào ăn trộm về trồng." containerClassName="my-0"
        />
        </div>

        <ArticleParagraph>
          Khoai tây giàu Vitamin C giúp trẻ sơ sinh sống sót qua tuổi lên 5, kéo dân số châu Âu tăng gấp đôi trong giai đoạn 1750-1850. Tại Anh, địa chủ thông qua <strong>Đạo luật Rào Đất (Enclosure Acts)</strong> chiếm ruộng nuôi cừu. Hàng triệu nông dân mất đất dồn về khu ổ chuột Manchester, Birmingham đứng máy dệt với tuổi thọ trung bình chỉ <strong>17-20 tuổi</strong>.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-20.jpg"
          alt="An Irish Eviction Great Famine"
          caption="Nông dân Ireland bị đuổi khỏi đất canh tác trong nạn đói khoai tây Great Famine do chính sách bóc lột của Anh." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-21.webp"
          alt="Slums in London Gustave Dore"
          caption="Khu ổ chuột London thế kỷ 19 qua nét vẽ Gustave Doré: nơi hàng vạn nhân công sống lay lắt nhờ khoai tây giá rẻ." containerClassName="my-0"
        />
        </div>

        <ArticleQuote
          quote="Khoai tây là thứ vũ khí của giai cấp tư sản dùng để hạ thấp mức sống của giai cấp vô sản."
          context="Friedrich Engels (Khảo cứu về điều kiện sống của giai cấp công nhân Anh)"
        />

        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            Mậu Dịch Tam Giác & Sự Chuyển Hóa Sang Thực Dân Mới (Neocolonialism)
          </h3>
        </div>

        <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-22.jpg"
          alt="Slave Ship Middle Passage"
          caption="Sơ đồ khoang tàu buôn nô lệ: Hàng trăm người bị nhồi nhét dưới hầm với tỷ lệ tử vong 15-20% trong hải trình Middle Passage"
        />

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-23.jpg"
          alt="White Mans Burden Cartoon"
          caption="Mặt nạ Gánh nặng người da trắng (The White Man's Burden) che đậy nạn cướp bóc thuộc địa." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-24.jpg"
          alt="Triangular Trade Map"
          caption="Mậu dịch tam giác Đại Tây Dương: cỗ máy hút máu nuôi sống các đô thị Liverpool, Nantes, Amsterdam." containerClassName="my-0"
        />
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-25.jpg"
          alt="Historical Handwashing"
          caption="Sự giàu có tột bậc của các đô thị London, Paris được đánh đổi bằng xương máu của hàng triệu nô lệ và quặng bạc thuộc địa." containerClassName="my-0"
        />

          <ArticleImage
          src="/images/blog/bi-kich-tan-the-gioi/fig-26.png"
          alt="Neocolonialism Political Cartoon"
          caption="Chủ nghĩa Thực dân Mới (Neocolonialism): Xiềng xích thế kỷ 21 chuyển từ súng hỏa mai sang áo vest, cà vạt, bẫy nợ USD, xếp hạng tín nhiệm và ngắt van SWIFT." containerClassName="my-0"
        />
        </div>

        <ArticleQuote
          quote="Tư bản sinh ra đã có máu và bùn nhơ ở mọi lỗ chân lông, từ đầu đến chân."
          context="Karl Marx, Tư Bản Luận (Das Kapital)"
        />

        {/* Tổng kết Thực dân mới */}
        <ArticleCard variant="purple">
          <div className="flex items-center gap-2 font-bold text-foreground mb-2">
            <ShieldAlertIcon className="size-5 text-purple-400" />
            <h4 className="text-base font-bold text-foreground">3 Công Cụ Cai Trị của Chủ Nghĩa Thực Dân Mới Thế Kỷ 21</h4>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-muted-foreground mt-3">
            <div className="rounded-lg border border-purple-500/20 bg-background/50 p-3">
              <strong className="text-purple-300 block mb-1">1. Bộ ba Tín nhiệm</strong>
              S&P, Moody&apos;s, Fitch hạ 1 bậc tín dụng có sức công phá kinh tế ngang một sư đoàn thủy quân lục chiến.
            </div>
            <div className="rounded-lg border border-purple-500/20 bg-background/50 p-3">
              <strong className="text-purple-300 block mb-1">2. Van Tổng SWIFT</strong>
              Mỹ và EU kiểm soát hệ thống thanh toán; chỉ cần ngắt kết nối là đẩy cả một nền kinh tế ra rìa như về thời đồ đá.
            </div>
            <div className="rounded-lg border border-purple-500/20 bg-background/50 p-3">
              <strong className="text-purple-300 block mb-1">3. Phong Tỏa Vàng Ký Gửi</strong>
              31 tấn vàng Venezuela gửi tại Ngân hàng Trung ương Anh (BoE) bị đóng băng làm con tin chính trị khi khủng hoảng nổ ra.
            </div>
          </div>
        </ArticleCard>
      </ArticleSection>
    </>
  );
}
