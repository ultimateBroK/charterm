"use client";

import React from "react";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  FlameIcon,
  SkullIcon,
  ShieldAlertIcon,
  BuildingIcon,
  CoinsIcon,
  UsersIcon,
  DollarSignIcon,
  LandmarkIcon,
  VoteIcon,
  AlertOctagonIcon,
  HandshakeIcon,
  ShieldCheckIcon,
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
import { EvilWallstreetLeverageChart } from "../../diagrams/evil-charts/evil-wallstreet-leverage-chart";

export function Part3LehmanBrothersCollapseBailout() {
  return (
    <>
      {/* ------------------------------------------------------------ */}
      {/* SECTION 11: FED CHEAP MONEY & CANTILLON EFFECT              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="tien-re-fed-cantillon"
        title="11. Dòng Sông 'Tiền Rẻ' của FED & Hiệu Ứng Bất Bình Đẳng Cantillon"
        subtitle="Lãi suất 1% sau khủng hoảng dot-com bơm phồng giá tài sản và đẩy dòng tiền vào cơn sốt cho vay dưới chuẩn."
        icon={CoinsIcon}
        badge="Cội nguồn cơn say bất động sản"
      >
        <ArticleParagraph>
          Sau cú nổ bong bóng Dot-com năm 2001 và vụ khủng bố 11/9, nền kinh tế Mỹ rơi vào suy thoái. Để kích cầu, FED dưới sự chèo lái của Alan Greenspan đã liên tục cắt giảm lãi suất cơ bản (Federal Funds Rate) từ <strong>6.0% xuống mức thấp kỷ lục 1.0% vào năm 2003</strong>.
        </ArticleParagraph>

        <ArticleCallout variant="success" title="Cơ chế Hoạt động: Fed Bơm Tiền Rẻ Như Thế Nào?">
          <ArticleParagraph className="text-xs sm:text-sm">
            Luật bắt buộc các ngân hàng phải duy trì tỷ lệ dự trữ bắt buộc tại Fed vào cuối ngày. Ngân hàng thiếu tiền mặt sẽ vay của ngân hàng thừa qua thị trường <strong>Vay qua đêm (Overnight Lending)</strong>. Fed điều tiết lãi suất mục tiêu này bằng cách mua/bán Trái phiếu Chính phủ (Open Market Operations) — in tiền từ không khí để bơm thanh khoản vào hệ thống.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase font-mono">Thượng nguồn: Giới Tài phiệt &amp; Big Banks</div>
            <p className="text-xs text-muted-foreground mt-1">
              Được tiếp cận dòng tiền mới đầu tiên với chi phí gần bằng 0%. Họ dùng tiền này mua gom tài sản: cổ phiếu, bất động sản, trái phiếu... tạo ra <strong>Lạm phát Tài sản (Asset Inflation)</strong> làm người giàu càng giàu vượt bậc.
            </p>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-rose-500 uppercase font-mono">Hạ nguồn: Người Lao động Ăn lương</div>
            <p className="text-xs text-muted-foreground mt-1">
              Nhận được tiền trễ nhất khi giá cả tiêu dùng, nhà cửa, xăng xe, lương thực đã tăng vọt. Đây là <strong>Hiệu ứng Cantillon (Cantillon Effect)</strong>: cỗ máy bòn rút sức mua của người nghèo chuyển sang túi giới chủ tài sản.
            </p>
          </ArticleCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-56.png"
            alt="Biểu đồ minh họa Hiệu ứng Cantillon trong phân phối tiền tệ"
            caption="Cantillon Effect — Tiền mới tạo ra không phân phối đồng đều mà làm phình to tài sản của giới tinh hoa trước khi bào mòn tiền lương của người lao động."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-57.jpg"
            alt="Sự gia tăng bất bình đẳng tài sản sau các đợt nới lỏng định lượng của FED"
            caption="Wealth Inequality — Sự phân hóa giàu nghèo sâu sắc bắt nguồn từ chính sách tiền rẻ của Cục Dự trữ Liên bang."
            containerClassName="my-0"
          />
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 12: NINJA LOANS & THE HOUSING BUBBLE BURST           */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ninja-loans-vo-no-mbs"
        title="12. Quá Trình Bơm Bong Bóng: NINJA Loans, ARM 2/28 &amp; Cú Sụp Đổ Domino"
        subtitle="Khi các khoản vay không cần thu nhập lẫn tài sản hết thời hạn ưu đãi và kéo sập cả chuỗi MBS gắn nhãn AAA."
        icon={TrendingDownIcon}
        badge="Gãy dòng tiền thế chấp"
      >
        <ArticleParagraph>
          Theo Robert Shiller, giá nhà thực tế tại Mỹ trong suốt 100 năm (1895–1995) gần như đi ngang theo thu nhập. Nhưng từ 1995 đến 2005, giá nhà đã <strong>tăng hơn 30% sau khi điều chỉnh lạm phát</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-58.png"
          alt="Biểu đồ giá nhà lịch sử Mỹ từ 1895 đến 2008 của Robert Shiller"
          caption="Case-Shiller Home Price Index — Bong bóng nhà đất phình to với tốc độ phi mã chưa từng có trong lịch sử 100 năm."
        />

        <ArticleParagraph>
          Để duy trì cỗ máy tạo nợ MBS/CDO, các ngân hàng đã hạ chuẩn tín dụng xuống mức điên rồ:
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-4">
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-rose-500 font-mono">NINJA Loans (No Income, No Job, No Assets)</div>
            <p className="text-xs text-muted-foreground mt-1">
              Không cần chứng minh thu nhập, không cần việc làm, không cần tài sản đảm bảo. Điểm FICO dưới 620, tỷ lệ nợ/thu nhập trên 50% vẫn được vay tới 100–105% giá trị nhà.
            </p>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-amber-500 font-mono">Khoản vay ARM 2/28 (Teaser Rate)</div>
            <p className="text-xs text-muted-foreground mt-1">
              2 năm đầu hưởng lãi suất &quot;trăng mật&quot; 2.5% ($1.578/tháng). Sang năm thứ 3 lãi thả nổi theo Fed vọt lên 7.5%, tiền trả hàng tháng nhảy lên $2.797 (chiếm 93% thu nhập)!
            </p>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-59.png"
          alt="Quá trình cho vay thế chấp dưới chuẩn Subprime Mortgage bùng nổ"
          caption="Subprime Explosion — Hàng triệu khoản vay độc hại được cấp cho những người không có khả năng chi trả khi lãi suất tăng."
        />

        <ArticleParagraph>
          Từ tháng 6/2004 đến tháng 6/2006, FED nâng lãi suất từ <strong>1% lên 5.25%</strong>. Hàng triệu người vay mua nhà vỡ nợ. Làn sóng tịch thu nhà (foreclosure) tràn ngập nước Mỹ khiến giá nhà sập sàn.
        </ArticleParagraph>

        <ArticleParagraph>
          Đống MBS và CDO mất sạch dòng tiền, trở thành giấy lộn. Tập đoàn bảo hiểm khổng lồ <strong>AIG</strong>, sau khi bán hơn <strong>527 tỷ USD hợp đồng bảo hiểm CDS</strong>, bị các ngân hàng như Goldman Sachs và Societe Generale đòi nộp tiền ký quỹ (collateral call) lên tới hàng chục tỷ USD và đứng trước nguy cơ phá sản.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-60.jpg"
          alt="Sự sụp đổ của thị trường bất động sản và chuỗi nợ phái sinh CDO năm 2008"
          caption="The Meltdown — Cơn hoảng loạn thanh khoản lan rộng toàn cầu khi các định chế tài chính nhận ra đống tài sản AAA thực chất là rác rưởi."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 13: LEHMAN BROTHERS COLLAPSE                         */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="lehman-brothers-sup-do"
        title="13. Cơn Hấp Hối của Lehman Brothers: Vụ Phá Sản Lớn Nhất Lịch Sử Hoa Kỳ"
        subtitle="Cuối tuần định mệnh tháng 9/2008 khi đòn bẩy 31:1 mất thanh khoản qua đêm và làm đóng băng thị trường repo toàn cầu."
        icon={SkullIcon}
        badge="15/09/2008: Ngày định mệnh"
      >
        <ArticleParagraph>
          Không như ngân hàng thương mại có mỏ neo tiền gửi của dân, ngân hàng đầu tư <strong>Lehman Brothers</strong> sống hoàn toàn bằng đòn bẩy và vay nóng theo ngày:
        </ArticleParagraph>

        <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 pl-5 list-disc font-medium">
          <li><strong>Thị trường Repo qua đêm:</strong> Cầm cố đống MBS độc hại lấy tiền mặt hoạt động. Khi các đối tác nghi ngờ và từ chối nhận tài sản cầm cố, vòi oxy lập tức bị cắt đứt.</li>
          <li><strong>Thương phiếu (Commercial Paper):</strong> Giấy nợ ngắn hạn không bảo đảm bị thị trường tẩy chay hoàn toàn.</li>
          <li><strong>Đòn bẩy 31:1 (Leverage):</strong> Với mỗi 1 USD vốn chủ sở hữu mỏng như giấy, Lehman vay thêm 31 USD để đầu cơ. Chỉ cần tài sản giảm 3% giá trị là vốn chủ sở hữu bốc hơi 100%!</li>
        </ul>

        <ArticleCallout variant="danger" title="Cơ Hội Cuối Cùng Bị Bỏ Lỡ: KDB Hàn Quốc & Sự Kiêu Ngạo Của Dick Fuld">
          <ArticleParagraph className="text-xs sm:text-sm">
            Ngân hàng Phát triển Hàn Quốc (KDB) từng đề nghị mua 25% cổ phần Lehman với điều kiện bóc tách nợ xấu vào một &quot;Bad Bank&quot; riêng với giá $6.40/cổ phiếu. Nhưng CEO <strong>Dick Fuld</strong> với sự kiêu ngạo hoang tưởng đòi giá trên trời $17.50/cổ phiếu vì tin rằng Lehman &quot;quá lớn để sụp đổ&quot; và chính phủ Mỹ sẽ buộc phải cứu. Thương vụ đổ bể vào ngày 9/9/2008, mở đường cho vụ phá sản lịch sử ngày 15/9/2008.
          </ArticleParagraph>
        </ArticleCallout>

        <div className="my-6">
          <MermaidDiagram
            title="Hiệu Ứng Domino Sụp Đổ Của Lehman Brothers & Đóng Băng Hệ Thống (09/2008)"
            chart={`flowchart TD
    FED["[FED] Nâng Lãi Suất 1% → 5.25%"] --> SUB["Làn Sóng Vỡ Nợ Thế Chấp Dưới Chuẩn Subprime"]
    SUB --> SEC["Giá Trị MBS / CDO Lao Dốc → Không Có Người Mua"]
    SEC --> REPO["Thị Trường Repo Cắt Ký Quỹ & Cắt Vay Nóng"]
    REPO --> LEH["[LEHMAN] Cạn Thanh Khoản<br/>• Đòn bẩy 31:1 → Vốn tự có bốc hơi sạch<br/>• Phá sản ngày 15/09/2008 ($691 Tỷ Nợ)"]
    LEH --> RPF["Quỹ Tiền Tệ Reserve Primary Fund 'Break the Buck'<br/>(Thủng mốc 1 USD/cổ phiếu)"]
    RPF --> FREEZE["[FREEZE] Đóng Băng Toàn Bộ Thị Trường Commercial Paper Toàn Cầu"]
    FREEZE --> GOV["[TARP] Chính Phủ & Fed Can Thiệp Khẩn Cấp<br/>(Cứu AIG $182B + Gói TARP $700B)"]

    classDef shockStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef freezeStyle fill:#141417,stroke:#3b82f6,stroke-width:1.5px,color:#f4f4f5;
    classDef govStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    class FED,SUB,SEC shockStyle;
    class REPO,LEH,RPF,FREEZE freezeStyle;
    class GOV govStyle;`}
          />
        </div>

        <EvilWallstreetLeverageChart />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 14: FANNIE MAE, FREDDIE MAC & BEIJING                */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="fannie-freddie-ap-luc-bac-kinh"
        title="14. Fannie Mae / Freddie Mac &amp; Cú Đòi Nợ 'Hạt Nhân' Từ Bắc Kinh"
        subtitle="Sức ép từ chủ nợ nắm giữ hàng trăm tỷ USD trái phiếu GSE buộc Washington phải quốc hữu hóa bảo lãnh thanh toán."
        icon={BuildingIcon}
        badge="Địa chính trị tài chính ngầm"
      >
        <ArticleParagraph>
          Fannie Mae và Freddie Mac là hai con quái vật nửa công nửa tư, bảo lãnh tới 40% toàn bộ thị trường cho vay mua nhà ở Mỹ. Trung Quốc (thông qua China Investment Corporation - CIC và các ngân hàng quốc doanh) đang nắm giữ <strong>hàng trăm tỷ USD trái phiếu của Fannie và Freddie</strong>.
        </ArticleParagraph>

        <ArticleParagraph>
          Trong các cuộc gặp kín, Phó Thủ tướng Trung Quốc <strong>Vương Kỳ Sơn (Wang Qishan)</strong> đã gửi tới Bộ trưởng Tài chính Mỹ Hank Paulson một thông điệp đanh thép:
        </ArticleParagraph>

        <ArticleQuote
          quote="You are the government, so you will stand behind them, right? (Các anh là chính phủ, vậy nên các anh sẽ đứng ra bảo lãnh cho chúng nó, phải không?)"
          context="Vương Kỳ Sơn (Phó Thủ tướng Trung Quốc) gửi tới Hank Paulson — Lời cảnh báo ngầm rằng Bắc Kinh sẽ dừng mua hoặc bán tháo Trái phiếu Kho bạc Mỹ nếu chính phủ Mỹ để Fannie và Freddie sụp đổ"
        />

        <ArticleParagraph>
          Trước mối đe dọa tháo chạy vốn của chủ nợ lớn nhất thế giới, ngày 7/9/2008 Hank Paulson buộc phải đặt Fannie Mae và Freddie Mac vào tình trạng <strong>&quot;giám hộ&quot; (Conservatorship)</strong> — thực chất là quốc hữu hóa công khai bằng tiền thuế của người dân Mỹ.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-61.jpg"
            alt="Bộ ba quyền lực Ben Bernanke, Tim Geithner và Hank Paulson"
            caption="The Financial Crisis Triumvirate — Ben Bernanke (Chủ tịch FED), Tim Geithner (Chủ tịch Fed New York) và Hank Paulson (Bộ trưởng Tài chính) trong những ngày tháng 9 nghẹt thở."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-62.jpg"
            alt="Bộ trưởng Tài chính Hank Paulson trên bìa báo New York Times"
            caption="Can Hank Paulson Defuse This Crisis? — Paulson từ chối bảo lãnh tài chính cho Barclays mua lại Lehman vì lo ngại phản ứng giận dữ của cử tri sau vụ Bear Stearns."
            containerClassName="my-0"
          />
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 15: WARREN BUFFETT & GOLDMAN SACHS SURVIVAL          */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="warren-buffett-keo-goldman"
        title="15. Kèo 'Thuốc Độc' của Warren Buffett &amp; Đêm Thoát Xác 21/9 của Goldman Sachs"
        subtitle="Cách các định chế đầu cơ chuyển đổi quy chế thành ngân hàng thương mại trong một đêm để tiếp cận cửa sổ vay khẩn cấp của FED."
        icon={HandshakeIcon}
        badge="Bán linh hồn lấy niềm tin"
      >
        <ArticleParagraph>
          Sau khi Lehman chết và Merrill Lynch bị ép bán mình cho Bank of America với giá 50 tỷ USD, <strong>Goldman Sachs</strong> đứng trước nguy cơ bị bank run. Trong cơn khát tiền mặt và uy tín, CEO Lloyd Blankfein đã phải tìm đến <strong>Warren Buffett</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-63.webp"
          alt="Warren Buffett chia sẻ về cuộc khủng hoảng tài chính 2008"
          caption="Warren Buffett on the 2008 Crisis — Nhà đầu tư huyền thoại rót 5 tỷ USD vào Goldman Sachs kèm các điều khoản 'cắt cổ' mang về hơn 3 tỷ USD lợi nhuận ròng."
        />

        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] my-4 space-y-2">
          <div className="font-bold text-xs text-emerald-600 dark:text-emerald-400 uppercase font-mono">Chi Tiết Thỏa Thuận &quot;Thuốc Độc&quot; Của Buffett Với Goldman:</div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>1. Cổ tức cố định 10%/năm:</strong> Goldman phải trả đều đặn 500 triệu USD tiền tươi mỗi năm cho Berkshire Hathaway (thu về 1.75 tỷ USD sau 2.5 năm kèm phí phạt chuộc 500 triệu USD).<br />
            <strong>2. Chứng quyền mua cổ phiếu giá rẻ:</strong> Quyền mua 5 tỷ USD cổ phiếu phổ thông ở giá $115/cp trong 5 năm (đem về thêm hơn 1.3 đến 2 tỷ USD khi giá cổ phiếu phục hồi lên $145–$200).<br />
            <strong>3. &quot;Con dấu bảo hành Buffett&quot;:</strong> Thị trường tin rằng Buffett đã bảo chứng thì Goldman không thể chết.
          </p>
        </div>

        <ArticleParagraph>
          Đêm ngày <strong>21/9/2008</strong>, Goldman Sachs và Morgan Stanley khẩn cấp xin chuyển đổi thành <strong>Công ty mẹ ngân hàng (Bank Holding Companies)</strong> để được tiếp cận cửa sổ chiết khấu khẩn cấp của FED và nhận trực tiếp 10 tỷ USD vốn từ gói TARP.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-64.jpg"
          alt="Trụ sở ngân hàng đầu tư Goldman Sachs tại New York"
          caption="Goldman Sachs HQ — Bỏ rơi mô hình ngân hàng đầu tư thuần túy, quy phục dưới chiếc ô bảo hộ an toàn thanh khoản của Cục Dự trữ Liên bang."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 16: TARP $700B BAILOUT                               */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="cuu-tro-tarp-700-ty"
        title="16. Gói Cứu Trợ TARP 700 Tỷ USD: Ép Uống Thuốc Độc &amp; Ai Thực Sự Trả Giá?"
        subtitle="Tư nhân hóa lợi nhuận thời kỳ tăng trưởng và xã hội hóa thua lỗ lên vai người đóng thuế khi khủng hoảng nổ ra."
        icon={VoteIcon}
        badge="Cứu trợ qua cửa sau"
      >
        <ArticleParagraph>
          Chỉ 24 giờ sau khi để Lehman phá sản, Bernanke và Paulson nhận ra <strong>AIG</strong> liên kết chằng chịt toàn bộ hệ thống. Ngày 16/9/2008, FED bơm gói tín dụng <strong>85 tỷ USD (sau tăng lên 182 tỷ USD)</strong> thâu tóm 79.9% cổ phần AIG.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-65.jpg"
            alt="Khủng hoảng tài chính 2008 tàn phá cuộc sống người dân"
            caption="2008 Financial Crash — Người dân mất nhà, mất việc làm trong khi tiền thuế được dùng để bảo lãnh sòng bạc phái sinh."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-66.jpg"
            alt="Nhìn lại 10 năm sau cuộc khủng hoảng tài chính 2008"
            caption="Backdoor Bailout — 85 tỷ USD của AIG chảy thẳng ra ngoài trả 100 cents/dollar cho các đối tác: Goldman Sachs nhận 13 tỷ USD, Societe Generale nhận 12 tỷ USD, Deutsche Bank nhận 8.5 tỷ USD."
            containerClassName="my-0"
          />
        </div>

        <div className="my-6">
          <MermaidDiagram
            title="Cơ Chế 'Giải Cứu Cửa Sau' (Backdoor Bailout) Qua Tập Đoàn AIG"
            chart={`flowchart TD
    TAX["Tiền Thuế Người Dân Mỹ"] --> FED["[FED] Fed New York & Bộ Tài Chính Mỹ<br/>(Hank Paulson & Tim Geithner)"]
    FED -->|"Bơm $182 Tỷ Cứu Trợ Khẩn Cấp"| AIG["[AIG] Tập đoàn Bảo hiểm Khổng lồ"]

    subgraph PAYOUT["CHI TRẢ 100 CENTS / DOLLAR CHO CÁC ĐỐI TÁC PHÁI SINH CDS"]
        AIG -->|"$12.9 Tỷ USD"| GS["Goldman Sachs (Cựu công ty Hank Paulson)"]
        AIG -->|"$11.9 Tỷ USD"| SG["Société Générale (Pháp)"]
        AIG -->|"$11.8 Tỷ USD"| DB["Deutsche Bank (Đức)"]
        AIG -->|"$6.8 Tỷ USD"| ML["Merrill Lynch / Bank of America"]
        AIG -->|"$4.9 Tỷ USD"| BARC["Barclays (Anh Quốc)"]
    end

    classDef taxStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef fedStyle fill:#141417,stroke:#3b82f6,stroke-width:1.5px,color:#f4f4f5;
    classDef aigStyle fill:#141417,stroke:#f59e0b,stroke-width:1.5px,color:#f4f4f5;
    classDef bankStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    class TAX taxStyle;
    class FED fedStyle;
    class AIG aigStyle;
    class GS,SG,DB,ML,BARC bankStyle;`}
          />
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-67.jpg"
          alt="Tầng lớp siêu giàu rút lui an toàn trong khi người lao động gánh chịu khủng hoảng"
          caption="Inequality of Crisis — Giới tinh hoa tài chính đút túi lợi nhuận khổng lồ trước khủng hoảng, khi thua lỗ thì nhà nước đứng ra trả thay."
        />

        <ArticleParagraph>
          Tháng 9/2008, Paulson và Bernanke đến Quốc hội yêu cầu gói cứu trợ <strong>TARP (Troubled Asset Relief Program) 700 tỷ USD</strong>. Lần bỏ phiếu đầu tiên ngày 29/9 bị Hạ viện bác bỏ (205-228), chỉ số Dow Jones rơi tự do <strong>777 điểm trong một ngày</strong>. Nỗi sợ hãi tột độ đã buộc Quốc hội phải thông qua vào ngày 3/10/2008.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-68.jpg"
            alt="Kỷ niệm 10 năm khủng hoảng tài chính toàn cầu"
            caption="The Bailout Machine — Chính phủ chuyển từ kế hoạch mua tài sản độc hại sang bơm vốn trực tiếp mua cổ phiếu ưu đãi của các ngân hàng."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-69.jpg"
            alt="Hank Paulson điều trần trước Quốc hội Hoa Kỳ"
            caption="Hank Paulson at Congress — 'Nếu chúng ta không hành động ngay bây giờ, chúng ta có thể sẽ không còn một nền kinh tế vào thứ Hai'."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-70.jpg"
            alt="Bảng điện tử chứng khoán Dow Jones sụt giảm kỷ lục 777 điểm ngày 29/9/2008"
            caption="Black Monday 2008 — Dow Jones bốc hơi 777 điểm buộc các nghị sĩ phải thay đổi lá phiếu."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-71.jpg"
            alt="Yêu cầu truy tố các trùm tài phiệt Phố Wall"
            caption="Prosecuting Wall Street — Làn sóng phẫn nộ đòi tống giam các lãnh đạo ngân hàng gây ra thảm họa."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-72.jpg"
            alt="Phim Too Big To Fail tái hiện cuộc họp ngày 13 tháng 10 năm 2008"
            caption="Too Big To Fail (2011) — Ngày 13/10/2008, Hank Paulson nhốt 9 CEO ngân hàng lớn nhất vào một phòng và ép tất cả phải ký nhận tiền TARP để xóa bỏ 'Bailout Stigma' (sự kỳ thị nhận cứu trợ)."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-73.jpg"
            alt="Hậu quả và sự phục hồi chậm chạp của nền kinh tế sau gói TARP"
            caption="Aftermath of Bailouts — Ngân hàng dùng tiền cứu trợ để làm đẹp sổ sách và mua lại đối thủ thay vì đẩy mạnh cho vay nền kinh tế thực."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-74.png"
            alt="Phân tích chương trình giải cứu tài sản có vấn đề TARP"
            caption="TARP Analysis — Hơn 20 tỷ USD tiền cứu trợ chảy thẳng vào túi các lãnh đạo ngân hàng dưới dạng tiền thưởng 'TARP Bonuses'."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-75.jpg"
            alt="Phong trào Tea Party và sự phẫn nộ chính trị bùng nổ tại Mỹ"
            caption="The Tea Party &amp; Occupy Wall Street — Sự giận dữ trước màn giải cứu bất công của chính quyền đã xé toạc nền chính trị Mỹ, mở đường cho chủ nghĩa dân túy trỗi dậy."
            containerClassName="my-0"
          />
        </div>
      </ArticleSection>
    </>
  );
}
