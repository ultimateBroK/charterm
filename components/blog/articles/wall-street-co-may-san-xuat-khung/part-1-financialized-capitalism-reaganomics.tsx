"use client";

import React, { useState } from "react";
import {
  CoinsIcon,
  FactoryIcon,
  ShieldAlertIcon,
  TrendingDownIcon,
  HistoryIcon,
  ScaleIcon,
  BuildingIcon,
  SkullIcon,
  FlameIcon,
  AlertTriangleIcon,
  BookOpenIcon,
  GlobeIcon,
  LandmarkIcon,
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
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";

export function Part1FinancializedCapitalismReaganomics() {
  return (
    <>
      {/* ------------------------------------------------------------ */}
      {/* EXECUTIVE SUMMARY / TLDR BANNER                             */}
      {/* ------------------------------------------------------------ */}
      <ArticleCard variant="emerald" className="border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.08] to-transparent">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-black uppercase tracking-wider">
          <ShieldAlertIcon className="size-4" />
          <span>TL;DR - Cốt Lõi Vấn Đề</span>
        </div>
        <ArticleParagraph className="font-semibold text-foreground/95 text-base sm:text-lg">
          Hãy tưởng tượng bạn đi bán 1 căn nhà với lời hứa không đổ sập trong 100 năm. Khi nó đổ sập vì bạn rút ruột công trình, bạn không bị bỏ tù mà còn được chính quyền rút tiền thuế của người dân để trả thưởng và trao hợp đồng xây lại tòa nhà to hơn. Đó chính là di sản của <strong>&quot;Too Big to Fail&quot;</strong> và Chủ nghĩa Tư bản Tài chính hóa (Financialized Capitalism).
        </ArticleParagraph>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Tỷ Lệ Thất Nghiệp 1933</div>
            <div className="text-base sm:text-lg font-black text-rose-500 dark:text-rose-400">24.9% (15 Triệu Người)</div>
            <div className="text-[10px] text-muted-foreground">9.000+ ngân hàng phá sản, bốc hơi 7 tỷ USD tiền gửi</div>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Giai Đoạn Ổn Định Vàng</div>
            <div className="text-base sm:text-lg font-black text-emerald-500 dark:text-emerald-400">1933 – 1980 (47 Năm)</div>
            <div className="text-[10px] text-muted-foreground">Đạo luật Glass-Steagall tách biệt hoàn toàn ngân hàng</div>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Sụp Đổ Chile 1982</div>
            <div className="text-base sm:text-lg font-black text-amber-500 dark:text-amber-400">GDP Giảm -14.3%</div>
            <div className="text-[10px] text-muted-foreground">Thí nghiệm Chicago Boys thất bại, nhà nước phải quốc hữu hóa</div>
          </div>
        </div>
      </ArticleCard>

      <ArticleParagraph>
        Tác giả: <strong>Bocchi981</strong> (r/VietTalk).
      </ArticleParagraph>

      <ArticleParagraph>
        Hãy thử tưởng tượng mày đi bán 1 căn nhà với lời hứa nó không đổ sập trong 100 năm và đùng phát nó đổ ngã và bị phát hiện mày đã rút ruột công trình để bán cho khách hàng một sản phẩm kém chất lượng.
      </ArticleParagraph>

      <ArticleParagraph>
        Đáng lẽ theo logic thông thường sẽ bị phạt thậm chí đi tù nhưng không, <strong>mày còn được thưởng và trả tiền để xây lại chính căn nhà đổ ngã đó.</strong>
      </ArticleParagraph>

      <ArticleParagraph>
        Nghịch lý không? Nhưng đó là cách thảm kịch 2008 diễn ra và đéo đứa nào chịu trách nhiệm và phải đi tù.
      </ArticleParagraph>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 my-4">
        <ArticleCard variant="default" className="border-border/60">
          <div className="flex items-center gap-2 text-primary font-mono text-xs font-bold uppercase">
            <BuildingIcon className="size-4" />
            <span>Thanh tra xây dựng = Cơ quan Xếp hạng Tín dụng (CRA)</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Kẻ cấp chứng nhận &quot;chống động đất cấp 9&quot; cho căn nhà bằng ván ép. Mày nhét tiền cho Moody&apos;s / S&amp;P, và nó đóng cho mày con dấu AAA an toàn nhất.
          </p>
        </ArticleCard>

        <ArticleCard variant="default" className="border-border/60">
          <div className="flex items-center gap-2 text-primary font-mono text-xs font-bold uppercase">
            <ScaleIcon className="size-4" />
            <span>Quan chức quy hoạch = Chính trị gia Phi điều tiết</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Xóa sổ quy chuẩn xây dựng và hô hào: &quot;Cứ xây tự do đi, thị trường sẽ tự điều tiết&quot; — dỡ bỏ Glass-Steagall và ban hành các đạo luật phi điều tiết.
          </p>
        </ArticleCard>

        <ArticleCard variant="default" className="border-border/60">
          <div className="flex items-center gap-2 text-primary font-mono text-xs font-bold uppercase">
            <CoinsIcon className="size-4" />
            <span>Cung cấp xi măng giá rẻ = FED (Alan Greenspan)</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Mở vòi cho vay vật liệu xây dựng gần như miễn phí, khuyến khích xây nhà càng nhanh càng tốt, bất kể chất lượng bằng chính sách tiền rẻ 1%.
          </p>
        </ArticleCard>

        <ArticleCard variant="default" className="border-border/60">
          <div className="flex items-center gap-2 text-primary font-mono text-xs font-bold uppercase">
            <TrendingDownIcon className="size-4" />
            <span>Môi giới bán hàng = Ngân hàng Cho vay &amp; Đầu tư</span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Nói dối khách hàng về chất lượng căn nhà để ăn hoa hồng. Bán xong &quot;căn nhà nợ&quot; là đút túi phí ngay lập tức (Originate-to-Distribute).
          </p>
        </ArticleCard>
      </div>

      <ArticleParagraph>
        Khi hàng loạt căn nhà sụp đổ và đè bẹp hàng triệu người dân, thằng chủ thầu xây dựng là mày không những không bị truy tố, không bị bỏ tù. Ngược lại, chính quyền thành phố (chính phủ) còn đến, rút tiền thuế của chính những người dân vừa bị nhà đè, và đưa cho mày một hợp đồng mới béo bở, không cần đấu thầu, để &quot;xây dựng lại&quot; cơ sở hạ tầng.
      </ArticleParagraph>

      <ArticleParagraph>
        Và mày xây lại một tòa nhà thậm chí còn to hơn trước, với lời hứa hẹn rằng &quot;lần này chúng tôi đã rút kinh nghiệm&quot;, trong khi vẫn dùng những thủ đoạn cũ. Lần này nó bán thứ áo mới mang tên <strong>CLO</strong> nhưng cũng sẽ đốt cháy hàng triệu căn nhà một lần nữa.
      </ArticleParagraph>

      <ArticleParagraph>
        Đó chính là di sản của <strong>&quot;Too Big to Fail&quot;</strong>.
      </ArticleParagraph>

      <ArticleQuote
        quote="Cái đéo gì thế này? Thằng này viết như một thằng du côn, giọng văn thì chợ búa, không có một cái mô hình toán học nào, không có một phương trình hồi quy nào cả. Toàn là lịch sử với chính trị. Cái này mà gọi là phân tích kinh tế à?"
        context="Phản biện quen thuộc của giới kinh tế học hàn lâm — Bocchi981 phản hồi về cách tiếp cận kinh tế học như một bãi chiến trường quyền lực"
      />

      <ArticleParagraph>
        Bởi vì nếu mày đã học qua hàng trăm tín chỉ ở FTU/NEU về những mô hình toán học phức tạp, lý thuyết thị trường hiệu quả, và các định lý kinh tế tân cổ điển phải tiếp cận kinh tế như một môn khoa học chính xác, khách quan, phi chính trị sẽ thấy xa lạ với cách tao <strong>hệ thống hoá và mổ xẻ kinh tế dưới góc độ một bãi chiến trường của quyền lực, lòng tham và ý thức hệ.</strong>
      </ArticleParagraph>

      <ArticleParagraph>
        Những cái tên như <em>Glass-Steagall, Nixon Shock, Paul Volcker, Robert Rubin...</em> được xâu chuỗi tất cả lại thành một câu chuyện duy nhất, một bản cáo trạng có logic nhân quả. Những công cụ tinh vi tối ưu hóa hoạt động của chính cỗ máy tham lam.
      </ArticleParagraph>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 1: FINANCIALIZED CAPITALISM                          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="financialized-capitalism"
        title="1. Financialized Capitalism (Chủ nghĩa Tư bản Tài chính hóa)"
        subtitle="Khi nền kinh tế Mỹ dịch chuyển từ sản xuất công nghiệp thực sang giao dịch nợ, rủi ro và phái sinh."
        icon={FactoryIcon}
        badge="Bản chất kinh tế thế kỷ 21"
      >
        <ArticleParagraph>
          Marx sống trong thời đại công nghiệp thế kỷ 19, viết nên <em>Das Kapital</em> (Tư bản luận) nhờ việc nhìn vào ống khói từ các nhà máy ở Manchester và dây chuyền sản xuất. Đối với ông, chủ nghĩa tư bản là về việc bóc lột giá trị thặng dư từ <strong>lao động sản xuất hàng hoá vật chất</strong> với mâu thuẫn cốt lõi nằm ở “phương thức sản xuất” — giữa thằng chủ xưởng và đứa công nhân.
        </ArticleParagraph>

        <ArticleParagraph>
          Nhưng chúng ta lại sống ở cái thời đại mà Marx dù thiên tài đến đâu cũng không thể hình dung ra được: một hệ thống nơi <strong>nhà máy quan trọng nhất lại là Wall Street.</strong>
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-5">
          <ArticleCard variant="default" className="border-border/70 bg-card/70">
            <div className="flex items-center gap-2 text-rose-500 font-mono text-xs font-bold uppercase">
              <FactoryIcon className="size-4" />
              <span>Chủ nghĩa tư bản công nghiệp (Thời Marx)</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Giống như mày mở một <strong>nhà hàng phở</strong>. Mày phải mua xương, mua thịt, thuê đầu bếp, nấu ra một bát phở ngon và bán nó để kiếm lời. Lợi nhuận của mày đến từ việc <strong>tạo ra một sản phẩm vật chất thật</strong> phục vụ người tiêu dùng.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald" className="border-emerald-500/30 bg-emerald-500/[0.05]">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-mono text-xs font-bold uppercase">
              <CoinsIcon className="size-4" />
              <span>Chủ nghĩa tư bản tài chính hóa (Thế kỷ 21)</span>
            </div>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Mày không mở nhà hàng nào cả. Mày tạo ra một cái <strong>app giao hàng</strong>. Mày không nấu bát phở nào, nhưng ngồi giữa thu phí trên mỗi giao dịch. Sau đó mày tạo ra sản phẩm phái sinh: hợp đồng cá cược tiệm nào hot nhất, bán &quot;bảo hiểm&quot; phở... Lợi nhuận đến từ <strong>luân chuyển và đánh cược vào dòng tiền</strong>, hoàn toàn tách rời khỏi bát phở.
            </p>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Trong Financialized Capitalism, lợi nhuận khổng lồ không còn đến từ việc tạo ra một chiếc xe hơi tốt hơn hay một chiếc tủ lạnh bền hơn, mà nó đến từ:
        </ArticleParagraph>

        <ul className="space-y-1.5 text-xs sm:text-sm text-foreground/90 pl-5 list-disc font-medium">
          <li>Việc tạo ra và mua bán <strong>nợ</strong>.</li>
          <li>Việc mua bán <strong>rủi ro</strong> của các món nợ đó.</li>
          <li>Việc <strong>đánh cược</strong> vào sự biến động của tất cả những thứ trên.</li>
        </ul>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 2: GREAT DEPRESSION & GLASS-STEAGALL                 */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="dai-suy-thoai-1929-glass-steagall"
        title="2. Đêm trường Mùa đông 1929 & Bức tường Lửa Glass-Steagall 1933"
        subtitle="Bức tường tách biệt ngân hàng thương mại nhận tiền gửi với ngân hàng đầu tư đầu cơ sau cú sụp đổ Phố Wall 1929."
        icon={HistoryIcon}
        badge="Bài học xương máu"
      >
        <ArticleParagraph>
          Thứ Ba Đen Tối năm 1929 chứng kiến chỉ số Dow Jones bốc hơi trong vòng hai tháng. Những kẻ không bao lâu trước còn mơ trở thành triệu phú thì đống cổ phiếu trong tay trở thành giấy lộn.
        </ArticleParagraph>

        <ArticleParagraph>
          Hơn <strong>9.000 nhà băng phá sản</strong>, cứ ba ngân hàng thì có một cái sập tiệm, làm <strong>7 tỷ đôla tiền gửi của người dân bốc hơi</strong> vì lúc bấy giờ chưa hề có bảo hiểm tiền gửi FDIC. Tiền tiết kiệm cả đời mất trắng ngay ở nơi họ nghĩ là an toàn nhất.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-02.jpg"
          alt="Nhà đầu tư Phố Wall cố gắng bán tháo xe hơi sau cú sụp đổ 1929"
          caption="Wall Street Investor Tries to Sell Automobile — Triệu phú phá sản chỉ sau một đêm, phải bán tống bán tháo tài sản cá nhân trên vỉa hè New York."
        />

        <ArticleParagraph>
          Cầu giảm → cung giảm đẩy hàng loạt nhà máy sa thải hàng loạt công nhân. Từ 1929 đến 1933, sản xuất công nghiệp của Mỹ tụt gần <strong>47%</strong>. 86.000 công ty đóng cửa. Gần 10% tổng số trang trại ở Great Plains phải đổi chủ do hạn hán và siết nợ.
        </ArticleParagraph>

        <ArticleParagraph>
          Ở đỉnh điểm năm 1933, cứ 4 người lao động Mỹ lại có 1 người thất nghiệp với <strong>tỷ lệ thất nghiệp chính thức là 24.9%</strong> (~13 đến 15 triệu người). Các khu ổ chuột mọc lên khắp nước Mỹ, bị mỉa mai gọi là <strong>&quot;Hoovervilles&quot;</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-03.jpg"
            alt="Hàng dài người xếp hàng xin súp từ thiện trong cuộc Đại Suy thoái"
            caption="Men Eating Soup During Great Depression — Hàng triệu người lao động bần cùng hóa, phải sống dựa vào các bữa ăn từ thiện của nhà nước."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-04.jpg"
            alt="Người vô gia cư sống dưới gầm cầu vượt thời kỳ Đại Suy thoái"
            caption="Hobos Sitting Under Overpass — Bi kịch của sự 'tự điều chỉnh thị trường' khi lòng tham đầu cơ vượt ngoài tầm kiểm soát."
            containerClassName="my-0"
          />
        </div>

        <ArticleCallout variant="success" title="Bức Tường Lửa: Đạo luật Glass-Steagall (Banking Act 1933)">
          <ArticleParagraph className="text-xs sm:text-sm">
            Để ngăn chặn thảm họa tái diễn, năm 1933 Tổng thống Roosevelt ký ban hành <strong>Đạo luật Glass-Steagall</strong>. Mục đích cốt lõi là dựng nên một bức tường lửa tuyệt đối tách biệt hai thế giới:
          </ArticleParagraph>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/50">
              <div className="font-bold text-xs text-emerald-600 dark:text-emerald-400">Ngân hàng Thương mại (Commercial Bank)</div>
              <div className="text-[11px] text-muted-foreground mt-1">
                Nơi nhận tiền gửi tiết kiệm của dân chúng, cho vay mua nhà, sản xuất kinh doanh thực. Được bảo hiểm bởi FDIC và kiểm soát trần lãi suất (Regulation Q).
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/50">
              <div className="font-bold text-xs text-rose-500">Ngân hàng Đầu tư (Investment Bank)</div>
              <div className="text-[11px] text-muted-foreground mt-1">
                Sòng bạc của giới tinh hoa: bảo lãnh phát hành cổ phiếu/trái phiếu (underwriting), tư vấn M&amp;A, tự doanh đầu cơ rủi ro. Tuyệt đối không được dùng tiền gửi của dân.
              </div>
            </div>
          </div>
        </ArticleCallout>

        <div className="my-6">
          <MermaidDiagram
            title="Cơ Chế Bức Tường Lửa Glass-Steagall 1933 (Banking Act)"
            chart={`flowchart TD
    subgraph COM["[COM] KHỐI NGÂN HÀNG THƯƠNG MẠI (AN TOÀN)"]
        D["Người Gửi Tiền (Dân chúng)"] -->|"Gửi tiết kiệm an toàn"| CB["Commercial Banks (Chase, Citibank...)"]
        FDIC["Bảo Hiểm Tiền Gửi FDIC"] -.->|"Bảo vệ tiền gửi"| CB
        CB -->|"Cho vay sản xuất & mua nhà thật"| RE["Nền Kinh Tế Thực (Công nhân, Doanh nghiệp)"]
    end

    WALL["[FIREWALL] BỨC TƯỜNG LỬA GLASS-STEAGALL 1933<br/>(CẤM TUYỆT ĐỐI DÙNG TIỀN GỬI ĐÁNH BẠC)"]

    subgraph INV["[INV] KHỐI NGÂN HÀNG ĐẦU TƯ (RỦI RO / SÒNG BẠC)"]
        HNW["Giới Đầu Tư Giàu Có & Định Chế"] -->|"Vốn mạo hiểm"| IB["Investment Banks (Goldman, Lehman, Morgan...)"]
        IB -->|"Tự doanh & Bảo lãnh phát hành"| MKT["Thị Trường Chứng Khoán & Đầu Cơ"]
        MKT -.->|"Thua lỗ tự chịu trách nhiệm"| HNW
    end

    COM x-.-x WALL
    WALL x-.-x INV

    classDef comStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    classDef invStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef wallStyle fill:#141417,stroke:#f59e0b,stroke-width:2px,color:#fbbf24;
    class COM,D,CB,FDIC,RE comStyle;
    class INV,HNW,IB,MKT invStyle;
    class WALL wallStyle;`}
          />
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-05.jpg"
          alt="Hàng dài khách hàng rút tiền tại ngân hàng thương mại trước khi có FDIC"
          caption="Bank Queue — Khủng hoảng niềm tin và hiện tượng Bank Run trước khi bức tường Glass-Steagall thiết lập trật tự an toàn vốn."
        />

        <ArticleParagraph>
          Hệ thống được giữ nguyên ổn định trong suốt 40 năm sau Thế chiến II cùng với hệ thống <strong>Bretton Woods (1944)</strong> neo giá trị đồng USD vào vàng ($35/ounce).
        </ArticleParagraph>

        <ArticleParagraph>
          Wall Street trong giai đoạn 1933–1980 là một ngành nghề tẻ nhạt, mẫn cán, phục vụ nền kinh tế thực. Những bộ óc sáng tạo nhất từ MIT hay Caltech không đến Wall Street; họ đến <strong>Bell Labs</strong> để phát minh bóng bán dẫn, đến <strong>Boeing</strong> thiết kế máy bay 747, hoặc đến <strong>IBM</strong> xây dựng máy tính mainframe.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-06.jpg"
          alt="Văn hóa làm việc chuẩn mực tại Phố Wall thời kỳ sau Thế chiến II"
          caption="CBS News Coverage — Phố Wall thời kỳ 1933-1980 đóng vai trò trung gian điều phối vốn an toàn, phục vụ trung thực nền kinh tế công nghiệp Mỹ."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 3: REAGANOMICS, HAYEK & FRIEDMAN                     */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="reaganomics-hayek-friedman"
        title="3. 'Reaganomics' & Tôn Giáo Thị Trường Tự Do: Milton Friedman & Friedrich Hayek"
        subtitle="Sự lên ngôi của hệ tư tưởng phi điều tiết, cắt thuế giới siêu giàu và niềm tin tuyệt đối vào thị trường tự sửa sai."
        icon={BookOpenIcon}
        badge="Cuộc cách mạng Tân tự do (Neoliberalism)"
      >
        <ArticleParagraph>
          Năm 1981, Ronald Reagan lên nắm quyền với khẩu hiệu nổi tiếng: <strong>&quot;Chính phủ không phải là giải pháp cho vấn đề của chúng ta; chính phủ chính là vấn đề.&quot;</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Triết lý này không tự nhiên sinh ra. Nó được tôi luyện trong lò lửa Chiến tranh Lạnh bởi hai bộ óc kinh tế học kiệt xuất nhưng cũng là kiến trúc sư ý thức hệ đầy tranh cãi: <strong>Friedrich Hayek</strong> và <strong>Milton Friedman</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticlePillarCard
            pillarNumber="1"
            title="Friedrich Hayek (Trường phái Áo)"
            badgeColor="emerald"
          >
            Tác giả &quot;The Road to Serfdom&quot; (1944). Cho rằng bất kỳ sự can thiệp hay kế hoạch hóa nào của nhà nước đều là con dốc trơn dẫn đến chế độ độc tài toàn trị. Thà để mặc thị trường tự thanh lý đau đớn chứ không chấp nhận bàn tay nhà nước can thiệp.
          </ArticlePillarCard>
          <ArticlePillarCard
            pillarNumber="2"
            title="Milton Friedman (Trường phái Chicago)"
            badgeColor="amber"
          >
            Tác giả &quot;Capitalism and Freedom&quot; (1962) &amp; &quot;Free to Choose&quot; (1980). Biến kinh tế học tân tự do thành tôn giáo đại chúng. Chủ trương tư nhân hóa toàn diện, cắt giảm phúc lợi, xóa bỏ công đoàn và phi điều tiết tối đa.
          </ArticlePillarCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-07.jpg"
            alt="Friedrich Hayek - Nhà kinh tế học trường phái Áo"
            caption="Friedrich Hayek — Tác giả cuốn 'The Road to Serfdom' (1944), người khởi xướng hệ tư tưởng chống can thiệp nhà nước cực đoan."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-08.jpg"
            alt="Cuốn sách Capitalism and Freedom của Milton Friedman"
            caption="Capitalism and Freedom (1962) — Bản tuyên ngôn kinh tế của Milton Friedman cổ xúy thị trường tự do tuyệt đối và tối đa hóa giá trị cổ đông."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-09.jpg"
            alt="Loạt chương trình truyền hình Free to Choose năm 1980 của Milton Friedman"
            caption="Free to Choose (1980) — Chiến dịch truyền thông đại chúng đưa học thuyết tân tự do thấm sâu vào tâm thức chính trị xã hội phương Tây."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-10.jpg"
            alt="National Labor Relations Act - Bộ luật lao động từng bảo vệ công đoàn Mỹ"
            caption="Labor Relations Act — Khế ước xã hội thời kỳ New Deal bảo vệ quyền lợi người lao động dần bị bóp nghẹt dưới làn sóng phi điều tiết."
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Từ câu lạc bộ học thuật <strong>Mont Pelerin Society (1947)</strong> gồm 39 thành viên, trong 30 năm đã mọc lên hơn <strong>400 think tank tại 70 quốc gia</strong> (như Heritage Foundation, Cato Institute, IEA). Họ biến Neoliberalism thành &quot;thần thoại giải phóng&quot;: chính phủ là kẻ áp bức, thị trường là cứu tinh.
        </ArticleParagraph>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 4: CHILE SHOCK THERAPY & 1982 CRASH                  */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="lieu-phap-soc-chile-1982"
        title="4. 'Liệu Pháp Sốc' ở Chile: Thí Nghiệm Đẫm Máu của Chicago Boys & Cú Sụp Đổ 1982"
        subtitle="Thí nghiệm tháo bỏ kiểm soát tài chính dưới chế độ Pinochet và hệ quả phá sản hàng loạt ngân hàng năm 1982."
        icon={FlameIcon}
        badge="Phòng thí nghiệm Tân tự do"
      >
        <ArticleParagraph>
          Năm 1970, Tổng thống thiên tả Salvador Allende lên nắm quyền tại Chile, quốc hữu hóa mỏ đồng và hệ thống ngân hàng. Cuộc khủng hoảng lạm phát 500% và đình công xe tải do CIA tài trợ đã tạo cớ cho cuộc đảo chính đẫm máu ngày 11/9/1973 của tướng <strong>Augusto Pinochet</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-11.jpg"
            alt="Tổng thống Salvador Allende trong những giờ phút cuối cùng tại dinh Moneda"
            caption="Salvador Allende: Last Words — Cuộc đảo chính quân sự năm 1973 mở đường cho thí nghiệm kinh tế học tân tự do đầu tiên trên thế giới."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-12.jpg"
            alt="Bối cảnh bất ổn kinh tế Chile thời kỳ Allende"
            caption="Chilean Economic Crisis — Tình trạng siêu lạm phát và khan hiếm hàng hóa trước cuộc đảo chính của Pinochet."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-13.jpg"
            alt="Nhà độc tài quân sự Augusto Pinochet"
            caption="Augusto Pinochet — Kẻ trao toàn quyền kiểm soát kinh tế Chile cho nhóm 'Chicago Boys'."
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Pinochet trao toàn quyền điều hành kinh tế cho nhóm 25 nhà kinh tế học được đào tạo tại Đại học Chicago dưới trướng Milton Friedman, gọi là <strong>&quot;The Chicago Boys&quot;</strong> (đứng đầu bởi Sergio de Castro, Rolf Lüders, José Piñera, Hernán Büchi, Miguel Kast).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-14.jpg"
          alt="Nhóm The Chicago Boys - Các nhà kinh tế học Chile từ Đại học Chicago"
          caption="The Chicago Boys — Nhóm kỹ trị mang bản thảo 'El Ladrillo' (Cục Gạch) áp dụng triệt để: tư nhân hóa, dỡ bỏ thuế quan, cắt giảm ngân sách công và phi điều tiết tài chính."
        />

        <ArticleCallout variant="warning" title="Diễn biến 'Liệu pháp sốc' và Kết quả">
          <ul className="space-y-2 text-xs sm:text-sm pl-4 list-disc">
            <li><strong>Tư nhân hóa ồ ạt:</strong> Bán tháo hàng trăm doanh nghiệp nhà nước, ngân hàng, viễn thông và tư nhân hóa hoàn toàn hệ thống hưu trí.</li>
            <li><strong>Mở toang thị trường:</strong> Cắt giảm thuế quan từ 94% xuống 10%, giết chết các ngành sản xuất nội địa không cạnh tranh nổi hàng nhập khẩu.</li>
            <li><strong>Đàn áp công đoàn:</strong> Cấm đình công, đóng băng tiền lương thực tế để tạo ra lực lượng lao động giá rẻ phục vụ tư bản.</li>
            <li><strong>Neo cứng tỷ giá:</strong> Năm 1979 neo tỷ giá Peso/USD ở mức 39 peso/USD, biến Chile thành nam châm hút dòng tiền nóng đầu cơ bất động sản.</li>
          </ul>
        </ArticleCallout>

        <ArticleParagraph>
          Khi Paul Volcker tại FED nâng lãi suất lên 21.5% ở Mỹ để dập lạm phát, dòng vốn nóng rút chạy khỏi Chile. Giá đồng sụp đổ. Các tập đoàn tài phiệt thân hữu (grupos económicos) vỡ nợ hàng loạt.
        </ArticleParagraph>

        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/[0.05] my-4 space-y-2">
          <div className="flex items-center gap-2 text-rose-500 font-bold text-sm">
            <SkullIcon className="size-4" />
            <span>Thảm họa Khủng hoảng Tài chính Chile 1982</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            GDP giảm sốc <strong>-14.3%</strong>, tỷ lệ thất nghiệp tăng vọt lên <strong>hơn 20% (thậm chí 30%)</strong>. Toàn bộ hệ thống ngân hàng tư nhân sụp đổ. Gần 50% dân số rơi xuống dưới mức nghèo khổ.
          </p>
        </div>

        <ArticleParagraph>
          Đối mặt với nguy cơ sụp đổ toàn diện, chính quyền Pinochet đã phải <strong>phản bội lại toàn bộ giáo điều của Chicago Boys</strong>:
        </ArticleParagraph>

        <ol className="space-y-2 text-xs sm:text-sm text-foreground/90 pl-5 list-decimal font-medium">
          <li><strong>Quốc hữu hóa khẩn cấp (&quot;Intervención&quot;):</strong> Tiếp quản các ngân hàng lớn nhất (Banco de Chile, Banco de Santiago) và thanh lý các công ty tài chính thối nát.</li>
          <li><strong>Xã hội hóa nợ xấu (&quot;Cartera Vencida&quot;):</strong> Ngân hàng Trung ương mua lại toàn bộ danh mục nợ xấu, chuyển gánh nặng sang người dân nộp thuế gánh chịu qua nhiều thập kỷ (&quot;Deuda Subordinada&quot;).</li>
          <li><strong>Tái áp đặt kiểm soát:</strong> Nâng thuế quan trở lại 35%, kiểm soát dòng vốn và phá giá đồng Peso để cứu vãn xuất khẩu (cá hồi, rượu vang, lâm sản).</li>
        </ol>

        <div className="my-6">
          <MermaidDiagram
            title="Vòng Lặp Thí Nghiệm 'Liệu Pháp Sốc' Chile (1973 – 1982)"
            chart={`flowchart TD
    A["[1973] Đảo Chính Quân Sự 1973<br/>(Augusto Pinochet)"] --> B["Nhóm 'Chicago Boys' Áp Đặt Giáo Điều<br/>(Tư nhân hóa ồ ạt + Cắt giảm thuế + Neo tỷ giá 39 Peso/USD)"]
    B --> C["Dòng Vốn Nóng Chảy Vào Đầu Cơ<br/>(Bong bóng bất động sản + Grupos Económicos nợ đầm đìa)"]
    C --> D["[SHOCK] Cú Sốc Lãi Suất Paul Volcker (FED 21.5%)<br/>(Dòng tiền tháo chạy + Giá đồng sụt giảm thê thảm)"]
    D --> E["[1982] Khủng Hoảng Toàn Diện 1982<br/>(GDP -14.3%, Thất nghiệp >20%, Ngân hàng sụp đổ)"]
    E --> F["Nhà Nước Can Thiệp Ngược Giáo Điều<br/>(Quốc hữu hóa ngân hàng + Xã hội hóa nợ xấu cho dân gánh)"]
    F --> G["[FORMULA] Công Thức Wall Street Thế Kỷ 21:<br/>'Tư nhân hóa Lợi nhuận — Xã hội hóa Thua lỗ'"]

    classDef stepStyle fill:#141417,stroke:#52525b,stroke-width:1.5px,color:#f4f4f5;
    classDef shockStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#fca5a5;
    classDef formulaStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#6ee7b7;
    class A,B,C,F stepStyle;
    class D,E shockStyle;
    class G formulaStyle;`}
          />
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-15.jpg"
          alt="Biểu tình phản đối bất bình đẳng và di sản kinh tế Pinochet tại Chile"
          caption="On the 'Miracle of Chile' — Cái gọi là 'Phép màu Chile' thực chất là sự can thiệp thô bạo của nhà nước dọn rác nợ cho tài phiệt, để lại hố sâu bất bình đẳng kéo dài đến tận ngày nay."
        />

        <ArticleParagraph>
          Thí nghiệm Chile là bài học vỡ lòng cho giới tài phiệt Wall Street: <strong>Tư nhân hóa lợi nhuận trong thời kỳ bong bóng, và Xã hội hóa thua lỗ khi bong bóng nổ tung.</strong> Một mô hình sẽ được nhân rộng ở quy mô toàn cầu trong 3 thập kỷ tiếp theo.
        </ArticleParagraph>
      </ArticleSection>
    </>
  );
}
