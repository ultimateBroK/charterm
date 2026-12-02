"use client";

import React from "react";
import {
  FileTextIcon,
  CoinsIcon,
  FlameIcon,
  GlobeIcon,
  LandmarkIcon,
  ShieldCheckIcon,
  ScaleIcon,
  AlertTriangleIcon,
  LockIcon,
  ShuffleIcon,
  Building2Icon,
  ArrowRightIcon,
  ZapIcon,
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

export function Part2SecuritizationDerivativesDidmca() {
  return (
    <>
      {/* ------------------------------------------------------------ */}
      {/* SECTION 5: NIXON SHOCK, PETRODOLLAR & DIDMCA 1980            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="petrodollar-didmca-1980"
        title="5. Cú Sốc Nixon 1971, Thỏa Thuận Petrodollar & Đạo Luật DIDMCA 1980"
        subtitle="Khi đồng USD rời bản vị vàng và đạo luật DIDMCA xóa bỏ trần lãi suất để tháo xích dòng vốn đầu cơ."
        icon={CoinsIcon}
        badge="Domino đầu tiên tháo xích Phố Wall"
      >
        <ArticleParagraph>
          Đạo luật DIDMCA năm 1980 là quân cờ domino đầu tiên tháo xích cho con quái vật Wall Street. Nhưng nguồn cơn sâu xa bắt đầu từ <strong>Cú sốc Nixon ngày 15/8/1971</strong>, khi Mỹ đơn phương xé bỏ hệ thống Bretton Woods, chấm dứt khả năng quy đổi 35 USD lấy 1 ounce vàng.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-16.jpg"
          alt="50 năm ngày diễn ra cú sốc Nixon 1971 chấm dứt bản vị vàng"
          caption="The 50th Anniversary of 'Nixon Shock' — Mỹ đơn phương 'bùng nợ' vàng thế giới để tài trợ cho thâm hụt kép: Chiến tranh Việt Nam ('Súng') và chương trình Great Society ('Bơ')."
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 my-4">
          <ArticleCard variant="default" className="border-border/60">
            <div className="text-xs font-bold text-rose-500 font-mono uppercase">Chi phí Chiến tranh Việt Nam (&quot;Súng&quot;)</div>
            <p className="text-xs text-muted-foreground mt-1">
              Đốt cháy <strong>168 tỷ USD</strong> (1961–1975). Mỹ chi tới 300.000 USD cho mỗi mục tiêu quân sự tại Việt Nam, nhưng chỉ chi 88 USD cho mỗi người nghèo trong nước.
            </p>
          </ArticleCard>
          <ArticleCard variant="default" className="border-border/60">
            <div className="text-xs font-bold text-amber-500 font-mono uppercase">Thâm hụt Thương mại &amp; Bank Run vàng</div>
            <p className="text-xs text-muted-foreground mt-1">
              Đức và Nhật trỗi dậy khiến Mỹ nhập siêu. Pháp (Charles de Gaulle) và Thụy Sĩ chở tàu chiến gom USD sang Fort Knox đòi đổi vàng thỏi, đẩy kho dự trữ Mỹ vào nguy cơ cạn kiệt.
            </p>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Mỹ cần một chiếc mỏ neo mới cho đồng tiền fiat, và chiếc mỏ neo đó chính là <strong>Dầu mỏ (Petrodollar)</strong>. Tháng 7/1974, Bộ trưởng Tài chính William Simon bí mật bay đến Jeddah gặp Hoàng gia Saudi Arabia để lập nên một bản khế ước địa chính trị lịch sử:
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-17.jpg"
            alt="Hiệp ước Petrodollar giữa Hoa Kỳ và Saudi Arabia năm 1974"
            caption="The Petrodollar Agreement (1974) — Mỹ cam kết bảo kê an ninh quân sự tuyệt đối cho gia tộc Saud, đổi lại Saudi định giá dầu 100% bằng USD và tái chế lợi nhuận mua Trái phiếu Kho bạc Mỹ."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-18.jpg"
            alt="Đồng Petrodollar củng cố quyền lực thống trị tài chính của Hoa Kỳ"
            caption="Currency Power — Bất kỳ quốc gia nào muốn mua năng lượng đều bắt buộc phải dự trữ USD, tạo ra nhu cầu vĩnh cửu nuôi sống thâm hụt ngân sách Mỹ."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-19.jpg"
            alt="Quy trình Tái chế Petrodollar qua hệ thống ngân hàng Phố Wall"
            caption="Petrodollar Recycling — Tiền xăng dầu từ khắp thế giới chảy qua sa mạc Trung Đông, rồi gửi ngược vào các ngân hàng Citibank, Chase Manhattan để tài trợ nợ cho Mỹ Latinh."
            containerClassName="my-0"
          />
        </div>

        <div className="my-6">
          <MermaidDiagram
            title="Hệ Thống Tái Chế Petrodollar (Petrodollar Recycling System 1974)"
            chart={`flowchart LR
    US["[US] Nước Mỹ (Chính Phủ & Fed)<br/>• In USD tài trợ thâm hụt<br/>• Bảo trợ an ninh quân sự cho Nhà Saud"] -->|"Bảo kê quân sự"| SA["[SA] Saudi Arabia & OPEC<br/>• Bán dầu 100% định giá bằng USD<br/>• Thu về hàng tỷ USD doanh thu"]
    SA -->|"Tái chế thặng dư tiền dầu"| NY["[WALL ST] Big Banks Phố Wall & Kho Bạc Mỹ<br/>• Citibank, Chase Manhattan<br/>• Mua Trái phiếu Kho bạc Mỹ"]
    NY -->|"Cho vay nợ lãi suất cao"| LATAM["[LATAM] Nước Đang Phát Triển / Mỹ Latinh<br/>(Mexico, Brazil, Argentina...)"]
    WORLD["[GLOBAL] Thị Trường Năng Lượng Toàn Cầu"] -->|"Bắt buộc tích trữ USD để mua dầu"| SA

    classDef usStyle fill:#141417,stroke:#3b82f6,stroke-width:1.5px,color:#f4f4f5;
    classDef saStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    classDef nyStyle fill:#141417,stroke:#f59e0b,stroke-width:1.5px,color:#f4f4f5;
    classDef latamStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef worldStyle fill:#141417,stroke:#71717a,stroke-width:1.5px,color:#f4f4f5;
    class US usStyle;
    class SA saStyle;
    class NY nyStyle;
    class LATAM latamStyle;
    class WORLD worldStyle;`}
          />
        </div>

        <ArticleQuote
          quote="Countries don't go out of business... The infrastructure doesn't go away, the productivity of the people doesn't go away, the natural resources don't go away. And so their assets always exceed their liabilities."
          context="Walter Wriston, CEO Citibank (Thập niên 1970) — Triết lý cho vay vô tội vạ của các ngân hàng Mỹ khiến nợ xấu Mỹ Latinh bùng nổ"
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 6: S&L CRISIS & GARN-ST. GERMAIN 1982                */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="khung-hoang-sl-garn-st-germain"
        title="6. Thảm Kịch S&L (Tiết Kiệm & Cho Vay) & Đạo Luật Garn-St. Germain 1982"
        subtitle="Cách nới lỏng quy định và giữ bảo hiểm tiền gửi FDIC biến hàng nghìn tổ chức tiết kiệm thành canh bạc rủi ro đạo đức."
        icon={FlameIcon}
        badge="Chữa cháy bằng xăng"
      >
        <ArticleParagraph>
          Khi Paul Volcker đẩy lãi suất lên 21.5% để diệt lạm phát, các tổ chức <strong>Hiệp hội Tiết kiệm và Cho vay (Savings &amp; Loan - S&amp;L)</strong> rơi vào cửa tử vì nghịch lý kỳ hạn: <em>Vay ngắn hạn (tiền gửi trả lãi theo thị trường) nhưng Cho vay dài hạn (thế chấp 30 năm lãi cố định 5%).</em>
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-20.jpg"
            alt="Hiệp hội Tiết kiệm và Cho vay S&L tại Mỹ"
            caption="Savings and Loan Associations (S&Ls) — Mô hình 'vay ngắn, cho vay dài' an toàn suốt 40 năm bỗng chốc phá sản hàng loạt khi chi phí vốn vọt lên 13-15% trong khi tài sản chỉ thu về 5%."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-21.png"
            alt="Sự khác biệt giữa ngân hàng S&L và ngân hàng thương mại"
            caption="Maturity Mismatch — Sự lệch pha kỳ hạn giữa nợ ngắn hạn và tài sản 30 năm đẩy toàn bộ ngành S&L vào bờ vực sụp đổ."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-22.jpg"
            alt="Khủng hoảng S&L tồi tệ nhất lịch sử tài chính Mỹ thập niên 1980"
            caption="Savings and Loan Crisis Explained — Khách hàng ồ ạt rút tiền khỏi S&L sang các quỹ tiền tệ có lãi suất cao hơn."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-23.jpg"
            alt="Hình ảnh ngân hàng Illinois Federal Savings"
            caption="Illinois Federal Savings — Hàng trăm định chế tài chính địa phương mất sạch vốn tự có."
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Thay vì tái cơ cấu nghiêm túc, năm 1982 Tổng thống Reagan ký <strong>Đạo luật Garn-St. Germain</strong>: xóa bỏ trần lãi suất Regulation Q, cho phép S&amp;L dùng tiền gửi bảo hiểm của dân (FSLIC nâng lên $100.000) đi đánh bạc vào bất động sản thương mại, trái phiếu rác (junk bonds).
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-24.jpg"
            alt="Tổng thống Ronald Reagan ký ban hành Đạo luật Garn-St. Germain năm 1982"
            caption="President Reagan Signs Garn-St. Germain Act (1982) — Quyết định 'tháo xích' tai hại cho phép các ngân hàng hấp hối đánh bạc liều lĩnh hơn với niềm tin chính phủ sẽ gánh nợ nếu thua."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-25.jpg"
            alt="Charles Keating - Kẻ cầm đầu vụ bê bối Lincoln Savings and Loan"
            caption="Charles Keating (Lincoln Savings & Loan) — Rút ruột tiền gửi của dân chúng vào các phi vụ đầu cơ xa hoa, chi tiền hối lộ các chính trị gia cấp cao."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-26.jpg"
            alt="Bê bối Keating Five liên quan đến 5 thượng nghị sĩ quyền lực bảo kê cho S&L"
            caption="The Keating Five Scandal — 5 Thượng nghị sĩ Mỹ (trong đó có John McCain) nhận hàng trăm nghìn USD tài trợ để can thiệp ngăn cơ quan quản lý thanh tra Keating."
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Hậu quả là hơn 1.000 tổ chức S&amp;L phá sản. Quỹ bảo hiểm FSLIC vỡ nợ. Năm 1989, Quốc hội phải thông qua <strong>Đạo luật FIRREA</strong> thành lập <strong>Resolution Trust Corporation (RTC)</strong> để dùng tiền thuế của dân giải cứu.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-27.jpg"
          alt="Tổng thống Bush cha ký ban hành Đạo luật FIRREA năm 1989"
          caption="FIRREA Act (1989) — Người dân nộp thuế Mỹ phải gánh chịu hóa đơn khổng lồ 160 tỷ USD (tương đương 383 tỷ USD theo thời giá 2024) để dọn bãi rác S&L."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 7: SECURITIZATION, MBS, SMMEA & REMIC                */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="securitization-mbs-remic"
        title="7. Cuộc Cách Mạng Securitization: MBS, SMMEA 1984 &amp; REMIC 1986"
        subtitle="Đóng gói hàng triệu khoản vay thế chấp nhà ở thành chứng khoán MBS và chia lát rủi ro CDO để bán toàn cầu."
        icon={ShuffleIcon}
        badge="Biến nợ thành hàng hóa giao dịch"
      >
        <ArticleParagraph>
          Đầu thập niên 1980, Lewis Ranieri tại Salomon Brothers đã khai sinh ra một cỗ máy kiếm tiền ma thuật: <strong>Mortgage-Backed Securities (MBS - Chứng khoán đảm bảo bằng thế chấp)</strong>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="default">
            <div className="font-bold text-xs text-muted-foreground uppercase font-mono">Mô hình cũ: Originate-to-Hold</div>
            <p className="text-xs text-muted-foreground mt-1">
              Ngân hàng cho vay và giữ khoản nợ 30 năm. Nếu khách hàng vỡ nợ, ngân hàng mất tiền. Buộc ngân hàng phải thẩm định lý lịch tín dụng cực kỳ khắt khe.
            </p>
          </ArticleCard>
          <ArticleCard variant="emerald" className="border-emerald-500/30">
            <div className="font-bold text-xs text-emerald-600 dark:text-emerald-400 uppercase font-mono">Mô hình mới: Originate-to-Distribute</div>
            <p className="text-xs text-muted-foreground mt-1">
              Ngân hàng cho vay xong gom hàng nghìn món nợ bán ngay cho SPV (Special Purpose Vehicle) để nhận tiền tươi ăn phí. Rủi ro vỡ nợ được đẩy hết cho bên thứ ba.
            </p>
          </ArticleCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-28.png"
            alt="Mô hình Originate to Distribute trên nền tảng tài chính hiện đại"
            caption="Originate to Distribute — Động lực của ngân hàng chuyển từ quản trị rủi ro sang tạo ra càng nhiều khoản vay càng tốt bất kể chất lượng để bán sang Phố Wall."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-29.png"
            alt="Cấu trúc phát hành trái phiếu Mortgage-Backed Security (MBS)"
            caption="Mortgage-Backed Security (MBS) — Đóng gói hàng nghìn hợp đồng vay mua nhà thành các lát cắt chứng khoán (Tranches) bán cho các quỹ đầu tư toàn cầu."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-30.jpg"
            alt="Phân bổ cấu trúc các tầng lát cắt rủi ro Senior, Mezzanine và Equity trong MBS/ABS"
            caption="Tranche Structure — Chia đống nợ thành Senior (AAA), Mezzanine (BBB) và Equity/Junior để tạo ảo ảnh về sự an toàn tuyệt đối."
            containerClassName="my-0"
          />
        </div>

        <div className="my-6">
          <MermaidDiagram
            title="Quy Trình Chứng Khoán Hóa (Securitization Waterfall) & Phân Tầng Tranches"
            chart={`flowchart TD
    subgraph POOL["HÀNG NGHÌN KHOẢN VAY MUA NHÀ (MORTGAGES)"]
        M1["Gia đình A vay $300k"] & M2["Gia đình B vay $400k"] & M3["Gia đình C vay $250k"] --> SPV["Đóng Gói vào SPV (Công ty Mục đích Đặc biệt)"]
    end

    SPV -->|"Thái mỏng dòng tiền trả nợ"| TR["CẤU TRÚC PHÂN TẦNG TRANCHES"]

    subgraph TRANCHES["CÁC LỚP RỦI RO CHỨNG KHOÁN HÓA"]
        TR -->|"75-80% dòng tiền (Nhận lãi đầu tiên)"| AAA["[AAA] Senior Tranche<br/>• Rủi ro vỡ nợ thấp nhất<br/>• Lãi suất 4-5%<br/>• Bán cho Quỹ Hưu trí, Bảo hiểm"]
        TR -->|"15-20% dòng tiền"| BBB["[MEZZ] Mezzanine Tranche (BBB/AA)<br/>• Chịu lỗ nếu vỡ nợ vừa phải<br/>• Lãi suất 7-9%<br/>• Dùng để tái chế thành CDO"]
        TR -->|"5-10% dòng tiền (Chịu lỗ đầu tiên)"| EQ["[TOXIC] Equity / Toxic Waste (Không xếp hạng)<br/>• Lãi suất 15-20%<br/>• Bốc hơi đầu tiên khi có người quỵt nợ"]
    end

    CRA["Moody's & S&P<br/>(Nhận phí phát hành)"] -.->|"Dán nhãn AAA giả tạo"| AAA

    classDef poolStyle fill:#141417,stroke:#52525b,stroke-width:1.5px,color:#f4f4f5;
    classDef aaaStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    classDef bbbStyle fill:#141417,stroke:#f59e0b,stroke-width:1.5px,color:#f4f4f5;
    classDef eqStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef craStyle fill:#141417,stroke:#a855f7,stroke-width:1.5px,color:#f4f4f5;
    class POOL,M1,M2,M3,SPV,TR poolStyle;
    class AAA aaaStyle;
    class BBB bbbStyle;
    class EQ eqStyle;
    class CRA craStyle;`}
          />
        </div>

        <ArticleCallout variant="danger" title="Xung đột Lợi ích Chết người: Cơ quan Xếp hạng Tín dụng (CRA)">
          <ArticleParagraph className="text-xs sm:text-sm">
            Moody&apos;s và S&amp;P kiếm hàng trăm triệu USD phí từ chính các ngân hàng phát hành (mô hình <em>Issuer-Pays</em>). Khi khủng hoảng 2008 nổ tung và bị kiện, luật sư CRA trơ tráo viện dẫn <strong>Tu chính án thứ nhất (First Amendment)</strong>: <em>&quot;Con dấu AAA chỉ là 'ý kiến chủ quan' được bảo vệ bởi quyền tự do ngôn luận, không phải cam kết an toàn!&quot;</em>
          </ArticleParagraph>
        </ArticleCallout>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-31.jpg"
            alt="Các vấn đề cốt lõi của các cơ quan xếp hạng tín dụng Moody's và S&P"
            caption="Credit Rating Agencies Crisis — Moody's và S&P đóng dấu AAA cho đống rác tài chính chỉ để giữ chân khách hàng và kiếm phí thẩm định béo bở."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-32.png"
            alt="Thị trường thế chấp thứ cấp mở rộng nhờ Đạo luật SMMEA 1984"
            caption="Secondary Mortgage Market Enhancement Act (SMMEA 1984) — Tước quyền kiểm soát của các tiểu bang, buộc các quỹ hưu trí được mua MBS tư nhân dán mác AAA ngang hàng trái phiếu chính phủ."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-33.jpg"
            alt="Cải cách thuế REMIC năm 1986 tạo bước ngoặt cho chứng khoán hóa nợ"
            caption="Martin Feldstein on 1986 Tax Reform — REMIC tạo cấu trúc 'Pass-through' không bị đánh thuế hai lần, biến chứng khoán hóa thành cỗ máy siêu lợi nhuận."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-34.jpg"
            alt="Báo cáo đặc biệt 25 năm sau đạo luật cải cách thuế REMIC"
            caption="REMIC Special Report — Khung pháp lý hoàn hảo để Phố Wall thái nợ thành các lớp CDO phức tạp."
            containerClassName="my-0"
          />
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 8: SEC RULE 3a-7 & SHADOW BANKING                    */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="sec-rule-3a7-shadow-banking"
        title="8. SEC Rule 3a-7 (1992): Bật Đèn Xanh Cho Hệ Thống 'Ngân Hàng Bóng Tối'"
        subtitle="Miễn trừ giám sát cho các định chế chứng khoán hóa SPV, mở đường cho đòn bẩy khổng lồ ngoài bảng cân đối."
        icon={LockIcon}
        badge="Tắt đèn trong nhà máy"
      >
        <ArticleParagraph>
          Đạo luật Công ty Đầu tư 1940 vốn kiểm soát cực kỳ gắt gao các quỹ tương hỗ. Nhưng năm 1992, SEC ban hành <strong>Quy tắc Rule 3a-7</strong> miễn trừ toàn bộ các tổ chức đóng gói chứng khoán đảm bảo bằng tài sản (ABS/MBS) khỏi luật này.
        </ArticleParagraph>

        <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] space-y-2">
          <div className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase">3 Nhát Búa Hoàn Thiện Cỗ Máy Sản Xuất Nợ:</div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>1. SMMEA 1984:</strong> Tạo ra nhu cầu khổng lồ và cái mác AAA giả tạo.<br />
            <strong>2. REMIC 1986:</strong> Cung cấp dây chuyền sản xuất phân tầng tranches miễn thuế.<br />
            <strong>3. SEC Rule 3a-7 (1992):</strong> Tắt hết đèn trong nhà máy, cho phép hệ thống <strong>Shadow Banking System</strong> hoạt động trong bóng tối mà không có bất kỳ cơ quan nhà nước nào giám sát.
          </p>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 9: REPEAL OF GLASS-STEAGALL & CITIGROUP              */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="sup-do-glass-steagall-citigroup"
        title="9. Cuộc Đảo Chính Thể Chế: Vụ Sáp Nhập Citigroup &amp; Khai Tử Glass-Steagall 1999"
        subtitle="Đạo luật Gramm-Leach-Bliley xóa sổ bức tường lửa 1933, cho phép dùng tiền gửi dân chúng đánh bạc phái sinh."
        icon={Building2Icon}
        badge="Sự trỗi dậy của siêu thị tài chính Leviathan"
      >
        <ArticleParagraph>
          Lịch sử có tính lặp lại trớ trêu. Năm 1929, chính <strong>National City Bank</strong> (tiền thân của Citibank) đã lập ra công ty con National City Company để bán trái phiếu rác cho người gửi tiền, dẫn đến việc đạo luật Glass-Steagall 1933 ra đời để ngăn cách hai bên.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-35.jpg"
            alt="Trụ sở National City Bank tại 415 Broadway New York thập niên 1920"
            caption="National City Bank (1927) — Ngân hàng thương mại khổng lồ từng gây ra thảm kịch 1929 khi lấy tiền gửi của dân phục vụ đầu cơ chứng khoán."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-36.jpg"
            alt="Charles Mitchell - CEO National City Bank kẻ bị điều trần năm 1929"
            caption="The Banker Who Caused the 1929 Crash — Charles Mitchell biến giao dịch viên thành đội quân lùa gà bán trái phiếu rác Peru cho người gửi tiết kiệm."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-37.png"
            alt="Charles Mitchell tại phiên điều trần Pecora của Thượng viện Mỹ"
            caption="Pecora Commission Hearings — Phiên điều trần phơi bày trò lừa đảo của National City Bank, đặt nền móng ra đời đạo luật Glass-Steagall."
            containerClassName="my-0"
          />
        </div>

        <ArticleParagraph>
          Nhưng đến năm 1998, <strong>Sanford &quot;Sandy&quot; Weill</strong> (Travelers Group) và <strong>John S. Reed</strong> (Citicorp) đã thực hiện một nước cờ táo tợn: sáp nhập bất hợp pháp 70 tỷ USD để tạo ra <strong>Citigroup</strong> — một siêu thị tài chính đa năng, vi phạm trực diện Glass-Steagall.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-38.jpg"
            alt="Sanford Sandy Weill - Kiến trúc sư thương vụ Citigroup"
            caption="Sanford 'Sandy' Weill — Tay trùm M&A đặt cược rằng chính phủ sẽ không dám giải thể một tập đoàn tài chính quá lớn vừa thành lập."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-39.png"
            alt="Logo Travelers Group và thương vụ sáp nhập tạo nên Citigroup"
            caption="The Citigroup Merger (1998) — Bức tường lửa ngăn cách ngân hàng thương mại và ngân hàng đầu tư chính thức bị chọc thủng."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-40.jpg"
            alt="John Reed - Đồng CEO Citigroup thời kỳ đầu sáp nhập"
            caption="John Reed — Nhà chiến lược kỹ trị của Citicorp sau đó bị Sandy Weill hất cẳng khỏi ban lãnh đạo Citigroup vào năm 2000."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-41.jpg"
            alt="Tham vọng ngân hàng toàn cầu của Citigroup"
            caption="Global Banking Ambitions — Citigroup trở thành con quái vật quá lớn, thâu tóm mọi dịch vụ từ tiền gửi, bảo hiểm đến phái sinh rủi ro."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-42.jpg"
            alt="Citigroup và các sự cố tài chính sau này"
            caption="Citigroup Legacy — Tập đoàn từng là biểu tượng bãi bỏ Glass-Steagall sau này trở thành ổ nợ độc hại lớn nhất phải nhận gói cứu trợ khổng lồ từ tiền thuế của dân năm 2008."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-43.png"
            alt="Chủ tịch FED Alan Greenspan người ủng hộ phi điều tiết tài chính"
            caption="Alan Greenspan — Chủ tịch FED cấp giấy phép miễn trừ tạm thời cho Citigroup, mở đường cho Quốc hội bãi bỏ luật."
            containerClassName="my-0"
          />
        </div>

        <ArticleCallout variant="success" title="Cơn Bão Tiền Lobby &amp; 'Cánh Cửa Xoay' (Revolving Door)">
          <ArticleParagraph className="text-xs sm:text-sm">
            Ngành tài chính đã chi hơn <strong>300 triệu USD tiền lobby</strong>. Các lãnh đạo Wall Street nhảy vào nắm giữ các vị trí quyền lực nhất trong chính phủ: <strong>Robert Rubin</strong> (cựu Co-Chairman Goldman Sachs làm Bộ trưởng Tài chính Clinton từ 1995-1999). Sau khi xóa sổ Glass-Steagall, Rubin nhảy sang làm Chủ tịch Citigroup, đút túi hơn <strong>126 triệu USD</strong> tiền thù lao!
          </ArticleParagraph>
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-44.jpg"
          alt="Bộ trưởng Tài chính Robert Rubin cựu lãnh đạo Goldman Sachs"
          caption="Robert Rubin — Cựu lãnh đạo Goldman Sachs, Bộ trưởng Tài chính thời Clinton, người dọn đường xóa bỏ Glass-Steagall trước khi sang hưởng lương 126 triệu USD tại Citigroup."
        />

        <ArticleParagraph>
          Tháng 11/1999, Tổng thống Bill Clinton ký ban hành <strong>Đạo luật Gramm-Leach-Bliley (GLBA)</strong>, chính thức khai tử Glass-Steagall.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-45.png"
          alt="Đạo luật Gramm-Leach-Bliley Act năm 1999 chính thức xóa bỏ Glass-Steagall"
          caption="Gramm-Leach-Bliley Act (1999) — Chiếc đinh cuối cùng đóng vào cỗ quan tài của Glass-Steagall, hợp pháp hóa các đế chế tài chính 'Too Big To Fail'."
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 10: DERIVATIVES, CFMA 2000 & CDS                     */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="derivatives-cfma-2000-cds"
        title="10. Vũ Khí Hủy Diệt Phái Sinh: CFMA 2000, Credit Default Swaps (CDS) &amp; Cỗ Máy AIGFP"
        subtitle="Cấm cơ quan liên bang quản lý phái sinh OTC và biến hợp đồng bảo hiểm vỡ nợ CDS thành sòng bạc không tài sản đảm bảo."
        icon={ZapIcon}
        badge="Sòng bạc nghìn tỷ trong bóng tối"
      >
        <ArticleParagraph>
          Derivative (chứng khoán phái sinh) là đỉnh cao của sự trừu tượng hóa tài chính: một hợp đồng cá cược giữa hai bên về giá trị tương lai của một tài sản cơ sở mà không cần sở hữu tài sản đó.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-46.jpg"
          alt="Cấu trúc hợp đồng hoán đổi rủi ro tín dụng Credit Default Swaps (CDS)"
          caption="Credit Default Swaps (CDS) — Hợp đồng bảo hiểm nợ xấu biến 'rủi ro vỡ nợ' thành món hàng phái sinh được mua bán đầu cơ tự do."
        />

        <ArticleParagraph>
          CDS được phát minh năm 1994 bởi nhóm của <strong>Blythe Masters</strong> tại J.P. Morgan trong thương vụ cấp tín dụng 4.8 tỷ USD cho tập đoàn <strong>Exxon</strong>. Thay vì giữ 384 triệu USD vốn dự phòng theo chuẩn Basel I, J.P. Morgan đã chuyển giao rủi ro cho Ngân hàng Tái thiết và Phát triển Châu Âu (EBRD) qua hợp đồng CDS đầu tiên.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-47.jpg"
            alt="Blythe Masters - Người tiên phong sáng tạo ra sản phẩm CDS tại JP Morgan"
            caption="Blythe Masters (J.P. Morgan) — Người phụ nữ được mệnh danh là 'mẹ đẻ' của Credit Default Swaps (CDS)."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-48.jpg"
            alt="Tập đoàn dầu khí Exxon Mobil đối tác trong thương vụ CDS đầu tiên"
            caption="Exxon Credit Line — Khoản vay 4.8 tỷ USD mở đầu cho cuộc cách mạng tách rời rủi ro tín dụng khỏi tài sản gốc."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-49.jpg"
            alt="Lịch sử phát triển ExxonMobil"
            caption="Corporate Debt — Nền tảng ra đời của thị trường phái sinh tín dụng toàn cầu."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-50.png"
            alt="Ngân hàng Tái thiết và Phát triển Châu Âu (EBRD)"
            caption="EBRD — Định chế đầu tiên mua lại rủi ro Exxon từ J.P. Morgan để nhận dòng tiền phí bảo hiểm đều đặn."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-51.jpg"
            alt="Chi nhánh AIG Financial Products tại London sụp đổ năm 2008"
            caption="AIG Financial Products (AIGFP) — Chi nhánh tại London của Joe Cassano bán hơn 527 tỷ USD hợp đồng bảo hiểm CDS cho các CDO rác rưởi mà không giữ bất kỳ đồng vốn dự phòng nào."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-52.webp"
            alt="Mối liên hệ giữa MBS, CDO và CDS"
            caption="The Toxic Triangle: MBS (Nguyên liệu thô) → CDO (Sản phẩm tái chế từ rác) → CDS (Tem bảo hành an toàn AAA giả tạo từ AIG)."
            containerClassName="my-0"
          />
        </div>

        <div className="my-6">
          <MermaidDiagram
            title="Tam Giác Độc Hại: MBS (Nguyên Liệu) → CDO (Tái Chế Rác) → CDS (Bảo Hiểm Giả Tạo)"
            chart={`flowchart TD
    MBS["[MBS] Mortgage-Backed Securities<br/>• Hàng triệu khoản vay mua nhà Subprime<br/>• Các lát cắt Mezzanine (BBB) ế ẩm không ai mua"] -->|"Gom các lát cắt rác BBB lại"| CDO["[CDO] Collateralized Debt Obligations<br/>• Chiếc hộp thái nhỏ nợ rác lần 2<br/>• Tạo ra ảo ảnh 70% đạt chuẩn AAA"]

    AIG["[AIG] AIG Financial Products (London)<br/>• Joe Cassano bán $527 Tỷ hợp đồng CDS<br/>• Thu phí bảo hiểm đều đặn<br/>• Không giữ đồng vốn dự phòng nào"] -->|"Bán bảo hiểm vỡ nợ (CDS)"| CDO

    CDO -->|"Được AIG bảo hiểm + Moody's dán nhãn AAA"| BUYERS["Nhà Đầu Tư Toàn Cầu & Quỹ Hưu Trí<br/>(Mua vì tưởng an toàn như Trái phiếu Mỹ)"]

    CRASH["[CRASH] Khi Lãi Suất Tăng & Người Vay Vỡ Nợ"] -.->|"CDO sụp đổ"| CDO
    CRASH -.->|"AIG vỡ nợ vì bị đòi $100+ Tỷ bồi thường"| AIG

    classDef mbsStyle fill:#141417,stroke:#f59e0b,stroke-width:1.5px,color:#f4f4f5;
    classDef cdoStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef aigStyle fill:#141417,stroke:#6366f1,stroke-width:1.5px,color:#f4f4f5;
    classDef buyersStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    classDef crashStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,stroke-dasharray: 5 5,color:#fca5a5;
    class MBS mbsStyle;
    class CDO cdoStyle;
    class AIG aigStyle;
    class BUYERS buyersStyle;
    class CRASH crashStyle;`}
          />
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-53.png"
          alt="Hướng dẫn toàn diện về Collateralized Debt Obligations (CDO)"
          caption="CDO Mechanics — Phố Wall nhét các lát cắt rủi ro cao nhất vào một chiếc hộp mới, mua bảo hiểm từ AIG rồi bán cho các quỹ hưu trí với giá hạng nhất."
        />

        <ArticleParagraph>
          Tháng 12/2000, Thượng nghị sĩ <strong>Phil Gramm</strong> đã bí mật nhét <strong>Đạo luật Hiện đại hóa Hợp đồng Tương lai Hàng hóa (CFMA 2000)</strong> dài 262 trang vào dự luật ngân sách liên bang dài 11.000 trang vào lúc nửa đêm.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-54.jpg"
            alt="Commodity Futures Modernization Act of 2000 (CFMA)"
            caption="CFMA 2000 — Đạo luật cấm cả SEC lẫn CFTC giám sát thị trường phái sinh OTC (bao gồm CDS), dập tắt mọi cảnh báo của Chủ tịch CFTC Brooksley Born."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-55.jpg"
            alt="Thượng nghị sĩ Phil Gramm tác giả của GLBA và CFMA"
            caption="Senator Phil Gramm — Sau khi giúp Phố Wall dỡ bỏ toàn bộ rào chắn pháp lý, Gramm về làm cố vấn cấp cao cho ngân hàng Thụy Sĩ UBS với mức thù lao triệu đô."
            containerClassName="my-0"
          />
        </div>
      </ArticleSection>
    </>
  );
}
