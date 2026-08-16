"use client";

import Image from "next/image";
import {
  CompassIcon,
  CoinsIcon,
  SkullIcon,
  ShipIcon,
  SparklesIcon,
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
} from "../../blog-article-shell";
import { Badge } from "@/components/ui/badge";

export function Part1TanTheGioi() {
  return (
    <>
      {/* ================================================================== */}
      {/* P1.1: TÂN THẾ GIỚI — SAI SỐ COLUMBUS & CUỘC SĂN HƯƠNG LIỆU         */}
      {/* ================================================================== */}
      <ArticleSection
        id="tan-the-gioi-columbus"
        sectionBadge="P1.1"
        badge="Phần 1: Tân thế giới"
        title="Sai số Columbus & Cuộc Săn Hương Liệu"
        subtitle="Hải trình 1492 gian khổ, sai số toán học 25% làm teo nhỏ Trái Đất và mở ra cuộc tranh giành thuộc địa đẫm máu."
      >
        {/* --- Ý 1: HIỆN THỰC TRẦN TRỤI DƯỚI BOONG TÀU 1492 --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            1. Hải Trình 1492: 90 Gã Đàn Ông & Những &quot;Cỗ Quan Tài&quot; Trôi Nổi
          </h3>
        </div>

        <ArticleParagraph>
          Ba chiếc tàu <strong>Santa Maria</strong>, <strong>Pinta</strong> và <strong>Niña</strong> trôi dạt trên biển hàng tháng trời chở theo 90 gã đàn ông lênh đênh giữa đại dương mênh mông không biết ngày về. Chiếc tàu đáng lẽ phải là nơi trú ẩn an toàn nhất giờ chẳng khác nào những cỗ quan tài gỗ chờ ngày chìm vào bụng cá.
        </ArticleParagraph>

        {/* Cover Image */}
        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/cover.jpg"
              alt="Santa Maria Cristoforo Colombo"
              fill
              className="object-cover transition-transform duration-500 hover:scale-105"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Santa Maria Cristoforo Colombo — Một trong những chiếc thuyền buồm (caravel) nổi tiếng nhất lịch sử nhân loại
          </div>
        </div>

        {/* 4 Cơn ác mộng sinh tử trên biển */}
        <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-amber-500/30 bg-card/50 p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2 font-bold text-amber-400">
              <FlameIcon className="size-4" />
              <h4>1. &quot;Nước lườn&quot; Độc Dược</h4>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mùi phân, nước tiểu, nước biển rò rỉ trộn máu súc vật và xác chuột chết tạo thành <em>bilge water</em> đặc quánh dưới đáy tàu, làm mờ mắt và ngất xỉu nếu hít phải.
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
            <div className="mb-2 flex items-center gap-2 font-bold text-blue-400">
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

        {/* --- Ý 2: CÚ LỪA TOÁN HỌC CỦA COLUMBUS --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            2. Cú Lừa Toán Học 25% & Ván Bài Tất Tay Tại Salamanca
          </h3>
        </div>

        <ArticleCard variant="amber">
          <div className="flex items-center gap-2 font-bold text-foreground mb-3">
            <CompassIcon className="size-5 text-amber-400" />
            <h4 className="text-base font-bold text-foreground">Bùa chú sổ sách: Xóa sổ cả Thái Bình Dương</h4>
          </div>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Để thuyết phục Nữ hoàng Isabella tài trợ ngân sách, Columbus dựa vào tính toán của nhà thiên văn học Hồi giáo thế kỷ thứ 9 <strong>Alfraganus</strong> rằng 1 độ kinh tuyến dài 56,6 dặm. Nhưng ông ta đã cố tình <strong>đổi từ &quot;dặm Ả Rập&quot; (~1.850m) sang &quot;dặm La Mã/Ý&quot; (~1.480m)</strong>.
            </p>
            <p>
              Hành vi tráo đổi đơn vị đo lường này đã làm Trái Đất <strong>&quot;teo nhỏ&quot; lại khoảng 25%</strong>. Kết hợp với bản đồ của Toscanelli và huyền thoại Marco Polo, Columbus tin sái cổ rằng khoảng cách từ Tây Ban Nha đến Nhật Bản (Cipangu) chỉ là <strong>3.700 km</strong> (trong khi thực tế là gần 20.000 km), qua đó <strong>xóa sổ hoàn toàn sự tồn tại của Thái Bình Dương</strong>!
            </p>
          </div>
        </ArticleCard>

        <ArticleQuote
          quote="Trái đất hình cầu (chúng tôi biết thừa nó tròn), nhưng chu vi của nó khoảng 40.000 km theo Eratosthenes. Nếu đi về phía Tây, quãng đường đến Ấn Độ là quá xa, không tàu nào chở đủ nước và thức ăn. Mày đi là chết."
          context="Hội đồng Thẩm định Hoàng gia Tây Ban Nha (The Talavera Commission) tại Đại học Salamanca năm 1486"
        />

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-02.jpg"
              alt="Hài cốt và thân thế bí ẩn của Christopher Columbus"
              fill
              className="object-cover transition-transform duration-500 hover:scale-105"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Hài cốt và thân thế bí ẩn của Christopher Columbus — Kẻ đánh bạc bằng mạng sống của thủy thủ đoàn
          </div>
        </div>

        {/* 3 ngày sinh tử */}
        <div className="my-6 rounded-xl border border-border/40 bg-muted/20 p-5">
          <h4 className="mb-2 font-bold text-foreground">Canh bạc 3 ngày cuối cùng (10/10/1492 &rarr; 12/10/1492)</h4>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Đến ngày 10/10/1492, thủy thủ đoàn nổi loạn đòi cắt cổ Columbus quay đầu về. Columbus phải cầu xin và cam kết: <em>&quot;Nếu trong 3 ngày không thấy đất liền sẽ quay về&quot;</em>. Đúng ngày 12/10, họ thấy bờ cát đảo Bahamas. Columbus cắm cờ xưng danh chủ quyền và nhầm tưởng đây là quần đảo hương liệu Ấn Độ, gọi người bản địa là <strong>&quot;Indios&quot; (người Ấn)</strong> — cái tên nhầm lẫn lưu truyền đến tận ngày nay.
          </p>
        </div>

        {/* --- Ý 3: ĐỘNG CƠ HƯƠNG LIỆU & BỐI CẢNH ĐÔ THỊ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            3. Động Cơ Thực Sự: &quot;Vì Cái Mồm&quot; — Cơn Khát Hương Liệu Cứu Rỗi
          </h3>
        </div>

        <ArticleCallout variant="warning" title="Vượt đại dương vì vinh quang hay vì cái bụng?">
          <ArticleParagraph>
            Sách sử ca tụng lòng quả cảm, nhưng động cơ thúc đẩy cả giới quý tộc lẫn đám thủy thủ liều mạng vượt biển chỉ có một: <strong>Hương liệu (Gia vị phương Đông)</strong> — thứ &quot;ma túy hợp pháp&quot; mang lại siêu lợi nhuận tính bằng <strong>hàng chục đến hàng trăm lần</strong>.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-03.jpg"
              alt="5 of the worst smells in medieval London"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Mùi hôi thối đặc trưng của đô thị châu Âu thời trung cổ: Rác rưởi, cống rãnh lộ thiên và thịt muối oi thiu
          </div>
        </div>

        {/* Bối cảnh 3 yếu tố dẫn tới cơn khát gia vị */}
        <div className="my-6 space-y-3">
          <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-card/40 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-bold text-amber-400 text-sm">
              1
            </span>
            <div>
              <h5 className="font-semibold text-foreground">&quot;Blood Month&quot; & Nỗi ám ảnh thịt muối oi thiu</h5>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Mùa đông cỏ chết không nuôi nổi gia súc, người ta phải giết thịt hàng loạt vào tháng 11 (<em>Blood Month</em>). Vì không có tủ lạnh, thịt được ướp muối mặn chát. Sau vài tuần, thịt bắt đầu có <strong>mùi &quot;oi&quot; (rancid)</strong> của xác phân hủy nhẹ. Gia vị phương Đông (tiêu, quế, hồi, nhục đậu khấu) chính là thứ thần dược <strong>đánh lừa vị giác</strong>, át đi mùi hôi thối và kích thích tiêu hóa để khỏi nôn mửa.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-card/40 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-bold text-amber-400 text-sm">
              2
            </span>
            <div>
              <h5 className="font-semibold text-foreground">Vệ sinh kinh hoàng & Hội chứng sợ tắm</h5>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Dân chúng và vua chúa châu Âu tin rằng tắm nước nóng làm giãn nở lỗ chân lông khiến dịch bệnh xâm nhập. <strong>Nữ hoàng Isabella</strong> tự hào cả đời chỉ tắm 2 lần (khi sinh ra và trước ngày cưới). Quý tộc phải dùng túi thơm <em>pomanders</em> chứa đầy đinh hương, quế để che đậy mùi cơ thể nồng nặc.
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
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-04.jpg"
                alt="Early Modern Political Satire and Sex"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Quý tộc châu Âu dùng túi thơm gia vị đeo bên người để át đi mùi hôi hám của quần áo len ẩm mốc.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-05.jpg"
                alt="Rat Plague Black Death"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Môi trường đô thị ngập rác rưởi nuôi dưỡng dịch hạch Cái Chết Đen cướp đi 1/3 dân số châu Âu.
            </div>
          </div>
        </div>

        <ArticleQuote
          quote="Sàn nhà của các ngôi nhà Anh được phủ bằng lau sậy, nhưng lớp dưới cùng thường không được thay đổi trong 20 năm, chứa đựng nhổ nhét, nôn mửa, nước tiểu của chó và người, bia đổ và các mảnh vụn cá không thể kể xiết."
          context="Học giả Erasmus miêu tả điều kiện vệ sinh kinh hoàng khi đến thăm London thế kỷ 15"
        />

        {/* --- Ý 4: KINH TẾ HỌC GIA VỊ & SIÊU LỢI NHUẬN --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.1.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            4. Kinh Tế Học Hạt Tiêu & Độ Điên Nhục Đậu Khấu (Lãi 60.000%)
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
              <span className="font-semibold text-foreground">4. Hải quân Venice:</span> Chở về châu Âu bán cho quý tộc Anh, Pháp, Đức <strong>(x50 - x100 lần)</strong>.
            </div>
          </div>
          <div className="mt-4 border-t border-border/30 pt-3 text-xs text-amber-300">
            &bull; Một thợ thủ công lành nghề phải làm việc quần quật <strong>2 đến 3 tuần</strong> chỉ để mua được 1 nắm hạt tiêu. Hạt tiêu được dùng để đóng thuế đất (<em>Peppercorn rent</em>) thay cho vàng ròng.
          </div>
        </ArticleCard>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-06.jpg"
                alt="Nutmeg Tree Myristica Sp"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Cây Nhục đậu khấu (Nutmeg) — Thứ hạt thần thánh chỉ mọc trên đảo Run nhỏ bé ở quần đảo Banda Indonesia.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-07.webp"
                alt="The Spice That Built Venice"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              The Spice That Built Venice — Độc quyền mậu dịch hương liệu Địa Trung Hải biến Venice thành siêu cường tài chính.
            </div>
          </div>
        </div>

        {/* Comparison: Nutmeg vs Cocaine vs Magellan */}
        <div className="my-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <ArticlePillarCard
            pillarNumber="1"
            title="Nhục Đậu Khấu: Lãi 60.000%"
            badgeColor="emerald"
          >
            <p className="text-xs text-muted-foreground leading-relaxed">
              Một túi nhục đậu khấu từ đảo Run về Amsterdam có giá bằng <strong>1 con bò sữa</strong>. Đế quốc Anh và Hà Lan sẵn sàng ký hiệp ước Breda đổi cả <strong>đảo Manhattan (New York)</strong> chỉ để lấy đảo Run!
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
              Khởi hành 5 tàu với 270 người &rarr; chỉ <strong>1 tàu và 18 người</strong> sống sót về đích. Nhưng 26 tấn đinh hương trong hầm đủ trả nợ cho cả 5 tàu, trả lương toàn bộ và vẫn lãi to!
            </p>
          </ArticlePillarCard>
        </div>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-08.jpg"
              alt="240 men started Magellans voyage Only 18 finished it"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Chuyến đi vòng quanh thế giới của Magellan: 270 người ra đi, chỉ 18 người sống sót trở về trên tàu Victoria với 26 tấn đinh hương
          </div>
        </div>
      </ArticleSection>

      {/* ================================================================== */}
      {/* P1.2: VÀNG BẠC, LƯƠNG THỰC & KHẾ ƯỚC NÔ LỆ                         */}
      {/* ================================================================== */}
      <ArticleSection
        id="vang-bac-va-no-le"
        sectionBadge="P1.2"
        badge="Phần 1: Tân thế giới"
        title="Vàng Bạc, Lương Thực & Khế Ước Nô Lệ Đại Tây Dương"
        subtitle="Dòng thác bạc Potosí làm điên đảo châu Âu, cuộc trao đổi sinh học Columbian Exchange và cái giá diệt chủng người bản địa."
      >
        {/* --- Ý 5: OTTOMAN & SỰ BẾ TẮC CỦA BÁN ĐẢO IBERIA --- */}
        <div className="mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.1
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            5. Cú Sốc 1453: Mehmed II Đóng Sập Cửa & Đẩy Châu Âu Ra Biển
          </h3>
        </div>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-09.jpg"
              alt="1453 The Fall of Constantinople"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            1453: Sultan Mehmed II của Ottoman đánh sập thành Constantinople, đóng sập con đường tơ lụa bộ hành
          </div>
        </div>

        <ArticleParagraph>
          Năm 1453, Sultan Mehmed II đánh chiếm Constantinople, đóng sập Con đường Tơ lụa trên bộ. Hàng hóa phương Đông như <strong>Tơ lụa (Silk)</strong> và <strong>Đồ sứ hoa lam thời Minh (Vàng Trắng - Blue & White Porcelain)</strong> bị tắc nghẽn, giá vọt lên ngang với vàng ròng.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-10.jpg"
                alt="Imperial Blue and White Porcelain"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Đồ sứ hoa lam thời Minh — &quot;Vàng trắng&quot; mỏng như vỏ trứng, vang tiếng như chuông mà châu Âu suốt 3 thế kỷ không thể làm nhái được.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-11.png"
                alt="Ottomans block of the Silk Road"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Bản đồ phong tỏa Con đường Tơ lụa của đế quốc Ottoman buộc bán đảo Iberia phải lao ra Đại Tây Dương tìm đường mới.
            </div>
          </div>
        </div>

        {/* Thế kẹt của Bán đảo Iberia */}
        <div className="my-6 rounded-xl border border-border/40 bg-card/40 p-5">
          <h4 className="font-bold text-foreground mb-2">Thế kẹt địa chính trị &quot;Chó cùng rứt giậu&quot; của Bán đảo Iberia</h4>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              Tây Ban Nha và Bồ Đào Nha nằm ở rìa thế giới (<em>finis terrae</em>): Phía Đông bị chặn bởi Ottoman và Venice, phía Nam là Bắc Phi Hồi giáo Moors, phía Bắc là Pháp và băng tuyết.
            </p>
            <p>
              Bị dồn vào chân tường, họ chọn 2 chiến lược sống còn: <strong>Bồ Đào Nha (Vasco da Gama)</strong> kiên trì men theo bờ biển châu Phi qua Mũi Hảo Vọng; <strong>Tây Ban Nha (Columbus)</strong> chơi canh bạc tất tay đâm thẳng sang phía Tây vượt Đại Tây Dương.
            </p>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-12.webp"
                alt="Map of Iberian Peninsula"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Bán đảo Iberia ở rìa tận cùng thế giới bị dồn vào thế phải tìm đường biển vượt đại dương.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-13.webp"
                alt="Vasco da Gama at Cape of Good Hope"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Vasco da Gama vượt Mũi Hảo Vọng sang Ấn Độ Dương mở đường cho đế quốc Bồ Đào Nha.
            </div>
          </div>
        </div>

        <ArticleQuote
          quote="Phải tìm cách đi vòng sau lưng thằng Thổ, đâm một phát vào sườn nó, cướp nguồn hàng của nó, vừa để làm giàu, vừa để triệt hạ nguồn tài chính của kẻ thù."
          context="Tư duy chiến lược của các vương triều Iberia sau khi Constantinople thất thủ"
        />

        {/* --- Ý 6: MỎ BẠC POTOSÍ & CÁCH MẠNG GIÁ CẢ --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.2
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            6. Mỏ Bạc Potosí, Cách Mạng Giá Cả & Tuyến Đường Manila Galleon
          </h3>
        </div>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-14.jpg"
              alt="Story of Potosi silver mine"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Mỏ bạc Potosí (Cerro Rico - Núi Giàu) ở Bolivia — 60% lượng bạc thế giới được đào bởi xương máu nô lệ
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-15.jpg"
                alt="Potosi Silver Mine 1590"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Địa ngục bên trong mỏ bạc Potosí năm 1590: Nô lệ lao động khổ sai trong hầm tối đầy khói độc thủy ngân.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-16.jpg"
                alt="Spanish Treasure Fleet Galleons"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Hạm đội tàu kho báu Galleon chở hàng ngàn tấn bạc vượt Đại Tây Dương về cảng Seville.
            </div>
          </div>
        </div>

        {/* Nghịch lý Bạc Tây Ban Nha */}
        <ArticleCard variant="default">
          <h4 className="mb-2 font-bold text-foreground">Nghịch lý Bạc: Kẻ cướp không phải là kẻ giàu</h4>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              Hàng ngàn tấn bạc đổ về Seville gây ra <strong>Cách Mạng Giá Cả (The Price Revolution)</strong>. Nhưng Vua Philip II dùng bạc để đánh nhau khắp châu Âu và vay nóng ngân hàng Đức (nhà Fugger) cùng ngân hàng Genova (Ý). Bạc vừa cập cảng đã bị chuyển thẳng đi trả nợ.
            </p>
            <p>
              Dân Tây Ban Nha ỷ lại không thèm sản xuất: <em>&quot;Cần vải? Mua của Anh. Cần súng? Mua của Đức. Cần lúa mì? Mua của Pháp.&quot;</em> Bạc châu Mỹ chảy qua Tây Ban Nha như nước qua kẽ tay rồi đọng lại ở kho tiền Anh, Hà Lan, tạo nền móng cho cuộc Cách Mạng Công Nghiệp.
            </p>
          </div>
        </ArticleCard>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-17.jpg"
              alt="The Manila Galleon Trade"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            The Manila Galleon — Tuyến đường huyết mạch nối bạc châu Mỹ với thị trường tơ lụa gốm sứ Trung Hoa nhà Minh
          </div>
        </div>

        {/* --- Ý 7: CÁCH MẠNG LƯƠNG THỰC KHOAI TÂY --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.3
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            7. Khoai Tây & Đường Mía: &quot;Ngân Hàng Calo&quot; Chạy Cỗ Máy Vô Sản
          </h3>
        </div>

        <ArticleCallout variant="info" title="Khoai tây: Nhiên liệu cho Cách Mạng Công Nghiệp">
          <ArticleParagraph>
            Nếu bạc là <strong>máu (tiền tệ)</strong> thì khoai tây và ngô chính là <strong>xăng (năng lượng)</strong> chạy cỗ máy giai cấp vô sản châu Âu. Trồng trên cùng diện tích, khoai tây Andes cung cấp lượng calo <strong>gấp 2 đến 4 lần lúa mì</strong>, lại mọc dưới đất tránh được bão gió và tàn phá chiến tranh.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-18.jpg"
                alt="The Potato Eaters Van Gogh"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              &quot;Những người ăn khoai&quot; (Van Gogh) — Bữa ăn cứu đói kinh điển của tầng lớp lao động bần cùng châu Âu.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-19.jpg"
                alt="Der Konig uberall Frederick the Great"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Frederick Đại đế của Phổ cho lính canh cánh đồng khoai tây hoàng cung giả vờ ngủ gật để dân chúng vào ăn trộm về trồng.
            </div>
          </div>
        </div>

        <ArticleParagraph>
          Khoai tây dồi dào Vitamin C giúp trẻ sơ sinh sống sót qua tuổi lên 5, khiến dân số châu Âu tăng gấp đôi (1750-1850). Tại Anh, địa chủ thông qua <strong>Đạo luật Rào Đất (Enclosure Acts)</strong> cướp ruộng nuôi cừu, đuổi hàng triệu nông dân dồn về các khu ổ chuột Manchester, Birmingham làm công nhân nhà máy dệt với tuổi thọ trung bình chỉ <strong>17-20 tuổi</strong>.
        </ArticleParagraph>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-20.jpg"
                alt="An Irish Eviction Great Famine"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Nông dân Ireland bị đuổi khỏi đất canh tác trong nạn đói khoai tây Great Famine do chính sách bóc lột của Anh.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-21.webp"
                alt="Slums in London Gustave Dore"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Khu ổ chuột London thế kỷ 19 qua nét vẽ Gustave Doré — Nơi hàng vạn nhân công sống lay lắt nhờ khoai tây giá rẻ.
            </div>
          </div>
        </div>

        <ArticleQuote
          quote="Khoai tây là thứ vũ khí của giai cấp tư sản dùng để hạ thấp mức sống của giai cấp vô sản."
          context="Friedrich Engels — Khảo cứu về điều kiện sống của giai cấp công nhân Anh"
        />

        {/* --- Ý 8: MẬU DỊCH TAM GIÁC & CHỦ NGHĨA THỰC DÂN MỚI --- */}
        <div className="mt-12 mb-6 border-b border-border/40 pb-3">
          <Badge variant="outline" className="mb-2 border-amber-500/40 text-amber-400">
            Khảo Cứu 1.2.4
          </Badge>
          <h3 className="text-lg font-bold text-foreground sm:text-xl">
            8. Mậu Dịch Tam Giác & Sự Chuyển Hóa Sang Thực Dân Mới (Neocolonialism)
          </h3>
        </div>

        <div className="my-8 overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-xl backdrop-blur-md">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src="/images/blog/bi-kich-tan-the-gioi/fig-22.jpg"
              alt="Slave Ship Middle Passage"
              fill
              className="object-cover"
            />
          </div>
          <div className="border-t border-border/30 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
            Sơ đồ khoang tàu buôn nô lệ: Hàng trăm người bị nhồi nhét dưới hầm với tỷ lệ tử vong 15-20% trong hải trình Middle Passage
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-23.jpg"
                alt="White Mans Burden Cartoon"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Mặt nạ &quot;Gánh nặng người da trắng&quot; (The White Man&apos;s Burden) che đậy bản chất cướp bóc thuộc địa.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-24.jpg"
                alt="Triangular Trade Map"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Mậu dịch tam giác Đại Tây Dương — Cỗ máy hút máu nuôi sống các đô thị Liverpool, Nantes, Amsterdam.
            </div>
          </div>
        </div>

        <div className="my-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-25.jpg"
                alt="Historical Handwashing"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Sự giàu có tột bậc của các đô thị London, Paris được đánh đổi bằng xương máu của hàng triệu nô lệ và quặng bạc thuộc địa.
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/40 shadow-lg">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/blog/bi-kich-tan-the-gioi/fig-26.png"
                alt="Neocolonialism Political Cartoon"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-4 text-xs text-muted-foreground">
              Chủ nghĩa Thực dân Mới (Neocolonialism): Xiềng xích thế kỷ 21 chuyển từ súng hỏa mai sang áo vest, cà vạt, bẫy nợ USD, xếp hạng tín nhiệm và ngắt van SWIFT.
            </div>
          </div>
        </div>

        <ArticleQuote
          quote="Tư bản sinh ra đã có máu và bùn nhơ ở mọi lỗ chân lông, từ đầu đến chân."
          context="Karl Marx — Tư Bản Luận (Das Kapital)"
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
              Mỹ và EU nắm chìa khóa hệ thống thanh toán; chỉ cần ngắt kết nối là cô lập nền kinh tế về thời đồ đá.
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
