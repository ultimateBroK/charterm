"use client";

import React, { useState } from "react";
import {
  BombIcon,
  ShieldAlertIcon,
  Building2Icon,
  TrendingDownIcon,
  ScaleIcon,
  BookOpenIcon,
  FlameIcon,
  AlertTriangleIcon,
  GlobeIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LayersIcon,
  LockIcon,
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
import { Button } from "@/components/panelui/button";
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";
import { EvilWallstreetBubbleEvolutionChart } from "../../diagrams/evil-charts/evil-wallstreet-bubble-evolution-chart";

export function Part4ShadowBankingCloTimebomb() {
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedRef(id);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  return (
    <>
      {/* ------------------------------------------------------------ */}
      {/* SECTION 17: DODD-FRANK & VOLCKER RULE RETAIL                 */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="tro-he-cai-cach-dodd-frank"
        title="17. Hồi Kết Của Màn Hài Kịch: Đạo Luật Dodd-Frank 2010 &amp; Quy Tắc Volcker Bị Rút Ruột"
        subtitle="Quá trình vận động hành lang làm suy yếu các điều khoản kiểm soát ngân hàng và miễn trừ cho nhóm ngân hàng khu vực."
        icon={ScaleIcon}
        badge="Cải cách trên giấy tờ"
      >
        <ArticleParagraph>
          Sau cơn địa chấn 2008, chính quyền Barack Obama hứa hẹn &quot;một kỷ nguyên trách nhiệm mới&quot; với <strong>Đạo luật Dodd-Frank 2010</strong> dài hơn 2.300 trang.
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-76.jpg"
            alt="Tổng thống Barack Obama và quyết định không truy tố hình sự Phố Wall"
            caption="Obama &amp; Wall Street — Lời hứa cải cách mạnh mẽ nhanh chóng bị thỏa hiệp khi đội ngũ kinh tế do Timothy Geithner dẫn dắt chủ trương 'chữa trị' thay vì phẫu thuật."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-77.png"
            alt="Tranh biếm họa về các gói cứu trợ ngân hàng của chính phủ Mỹ"
            caption="Federal Bailouts Cartoon — Dodd-Frank chỉ bắt các ngân hàng lớn viết 'di chúc sống' (living wills) chứ không dám chia nhỏ các đế chế Too Big To Fail."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-78.jpg"
            alt="Cách Phố Wall đục khoét và vô hiệu hóa đạo luật cải cách tài chính"
            caption="How Wall Street Killed Financial Reform — Ngành tài chính chi hơn 1.3 tỷ USD trong 2 năm 2009-2010 để cài cắm hàng trăm lỗ hổng miễn trừ, biến Quy tắc Volcker thành tờ giấy lộn."
            containerClassName="my-0"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-rose-500 font-mono">Quy tắc Volcker bị vô hiệu hóa</div>
            <p className="text-xs text-muted-foreground mt-1">
              Cấm tự doanh (Proprietary Trading) nhưng cho phép giao dịch &quot;phòng hộ&quot; (Hedging) và &quot;tạo lập thị trường&quot; — cái cớ hoàn hảo để đầu cơ dưới tên mới.
            </p>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-amber-500 font-mono">&quot;Too Big To Fail&quot; phình to hơn</div>
            <p className="text-xs text-muted-foreground mt-1">
              JPMorgan Chase, Bank of America, Citigroup sau khủng hoảng thâu tóm đối thủ và nắm giữ thị phần tài sản lớn hơn cả trước 2008.
            </p>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">Phái sinh chuyển sang Vùng xám</div>
            <p className="text-xs text-muted-foreground mt-1">
              Các ngân hàng lách quy định bằng cách đẩy rủi ro sang mảng tín dụng tư nhân (Private Credit) và Shadow Banking.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 18: SHADOW BANKING & SVB COLLAPSE 2023               */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="shadow-banking-svb-2023"
        title="18. Con Thú Cũ, Trò Chơi Mới: Rủi Ro Chuyển Nhà Sang Shadow Banking &amp; Vụ Sụp Đổ SVB 2023"
        subtitle="Khi tín dụng dịch chuyển sang các quỹ tín dụng tư nhân và cú rút tiền số 42 tỷ USD trong hai ngày tại Silicon Valley Bank."
        icon={LockIcon}
        badge="Bài kiểm tra sức chịu đựng giả tạo"
      >
        <ArticleParagraph>
          Các bài kiểm tra Stress Test của FED hàng năm đối với Big 6 thực chất là bài thi &quot;biết trước đề&quot;. Rủi ro hệ thống không hề mất đi, nó chỉ <strong>chuyển nhà từ ngân hàng thương mại sang hệ thống Ngân hàng Bóng tối (Shadow Banking System)</strong>.
        </ArticleParagraph>

        <ArticleCallout variant="warning" title="Vụ Sụp Đổ Của Silicon Valley Bank (SVB) Tháng 3/2023">
          <ArticleParagraph className="text-xs sm:text-sm">
            SVB ôm hàng chục tỷ USD Trái phiếu Kho bạc dài hạn mua lúc lãi suất 1%. Khi Fed tăng lãi suất lên 5%, giá trị trái phiếu giảm sâu (lỗ chưa thực hiện). Chỉ trong 48 giờ, khách hàng công nghệ rút hơn <strong>42 tỷ USD</strong> qua ứng dụng di động (Bank Run kỹ thuật số). Fed và FDIC lại một lần nữa phải phá vỡ trần bảo hiểm $250.000 để bảo lãnh 100% tiền gửi không bảo hiểm!
          </ArticleParagraph>
        </ArticleCallout>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 19: CLO TIMEBOMB                                     */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="clo-qua-bom-hen-gio"
        title="19. CLO (Collateralized Loan Obligations) — Quả Bom Hẹn Giờ Nghìn Tỷ Đôla Thế Kỷ 21"
        subtitle="Cấu trúc đóng gói nợ vay doanh nghiệp đòn bẩy cao covenant-lite tái lặp kịch bản CDO năm 2008 ở quy mô 1,4 nghìn tỷ USD."
        icon={BombIcon}
        badge="Đứa em song sinh của CDO 2008"
      >
        <ArticleParagraph>
          <strong>CLO (Nghĩa vụ nợ thế chấp)</strong> chính là bản sao tái sinh của CDO năm 2008. Thay vì nợ nhà dưới chuẩn của công nhân, CLO gom các khoản <strong>Vay đòn bẩy cao (Leveraged Loans)</strong> cấp cho các công ty ngập đầu nợ nần: <em>United Airlines, Virgin Media, Burger King, American Airlines, Staples, Charter Communications...</em>
        </ArticleParagraph>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-5">
          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-79.jpg"
            alt="Cấu trúc sản phẩm Collateralized Loan Obligation (CLO)"
            caption="The Collateralized Loan Obligation (CLO) — Cỗ máy chứng khoán hóa nợ doanh nghiệp có đòn bẩy cao (Leveraged Loans) được phân tầng thành 6 lớp từ AAA đến Equity."
            containerClassName="my-0"
          />

          <ArticleImage
            src="/images/blog/wall-street-co-may-san-xuat-khung/fig-80.jpg"
            alt="Cơ chế hoạt động của Collateralized Debt Obligation và CLO"
            caption="CDO/CLO Mechanics — Bằng cách chia tách dòng tiền trả nợ, Phố Wall lại một lần nữa tạo ra 70% giá trị gói nợ đạt nhãn an toàn AAA giả tạo."
            containerClassName="my-0"
          />
        </div>

        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/[0.05] my-4 space-y-2">
          <div className="font-bold text-xs text-rose-500 uppercase font-mono">Bản Chất Vụ Thâu Tóm Đòn Bẩy (LBO) Của Private Equity:</div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Các quỹ cá mập như <strong>Blackstone, Apollo, KKR, Carlyle</strong> đi mua lại các công ty. Họ chỉ bỏ <strong>20-40% tiền thật</strong>, còn lại <strong>60-80% đi vay ngân hàng</strong>. Điểm mấu chốt: <strong>Họ bắt chính công ty bị mua phải gánh và trả toàn bộ khoản nợ đó!</strong> Sau đó họ vắt kiệt dòng tiền, sa thải nhân sự, làm đẹp sổ sách rồi quăng đống nợ vào CLO bán cho thiên hạ.
          </p>
        </div>

        <ArticleImage
          src="/images/blog/wall-street-co-may-san-xuat-khung/fig-81.jpg"
          alt="Bi kịch Toys R Us bị các quỹ Private Equity vắt kiệt dòng tiền đến phá sản"
          caption="Who Killed Toys 'R' Us? — Hãng đồ chơi biểu tượng của Mỹ bị các quỹ PE mua bằng đòn bẩy nợ, bòn rút sạch dòng tiền trả lãi cho đến khi sụp đổ hoàn toàn năm 2017."
        />

        <div className="my-6">
          <MermaidDiagram
            title="Cỗ Máy LBO Của Private Equity & Bẫy Nợ CLO Nghìn Tỷ Đôla"
            chart={`flowchart TD
    PE["[PE] Quỹ Private Equity (Blackstone, KKR, Apollo)<br/>• Bỏ ra 20% vốn tự có<br/>• Vay 80% từ Big Banks (Leveraged Loans)"] -->|"Thâu tóm đòn bẩy (LBO)"| TGT["Doanh Nghiệp Mục Tiêu (Toys R Us, Staples...)<br/>• Bị ép gánh toàn bộ 80% khoản nợ thương vụ<br/>• Cắt giảm nhân sự, bán trụ sở, vắt kiệt dòng tiền"]

    TGT -->|"Trả cổ tức đặc biệt"| PE

    subgraph CLO_BOX["CỖ MÁY ĐÓNG GÓI CLO CỦA PHỐ WALL"]
        LL["Hàng Trăm Khoản Vay Leveraged Loans Rủi Ro"] --> SPV["Gom lại vào SPV (CLO)"]
        SPV -->|"Phân tầng dòng tiền"| AAA["[AAA] Lớp Senior (65-70%)<br/>Bán cho Quỹ Hưu trí, Bảo hiểm (Apollo/Athene)"]
        SPV -->|"Phân tầng rủi ro"| JNK["[TOXIC] Lớp Equity / Mezzanine (Lãi 15-20%)"]
    end

    PE -.->|"Bán lại nợ sang"| LL

    classDef peStyle fill:#141417,stroke:#3b82f6,stroke-width:1.5px,color:#f4f4f5;
    classDef tgtStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef cloStyle fill:#141417,stroke:#10b981,stroke-width:1.5px,color:#f4f4f5;
    class PE peStyle;
    class TGT tgtStyle;
    class CLO_BOX,LL,SPV,AAA,JNK cloStyle;`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-amber-500 font-mono uppercase">Trò Đi Chợ Điểm Tín Dụng (Rating Shopping)</div>
            <p className="text-xs text-muted-foreground mt-1">
              96% CLO được chấm cùng mức bởi Moody&apos;s và S&amp;P. Các bên phát hành tự chạy phần mềm giả lập, chọn đơn vị dễ dãi nhất và chỉ công bố 1 mức xếp hạng cao nhất.
            </p>
          </ArticleCard>
          <ArticleCard variant="default">
            <div className="text-xs font-bold text-rose-500 font-mono uppercase">Vay Không Ràng Buộc (Covenant-Lite)</div>
            <p className="text-xs text-muted-foreground mt-1">
              Phần lớn các khoản vay trong CLO không có điều khoản bảo vệ chủ nợ, doanh nghiệp tự xào nấu con số &quot;EBITDA điều chỉnh&quot; để vay gấp 6-8 lần lợi nhuận ảo.
            </p>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Thị trường CLO toàn cầu đã vượt <strong>1.4 nghìn tỷ USD</strong> (chiếm 70% thị trường institutional loans Mỹ). Năm 2024, lượng phát hành CLO đạt kỷ lục 191 tỷ USD chỉ trong 11 tháng. Thị trường CDS bảo hiểm nợ ngầm đạt <strong>4.3 nghìn tỷ USD</strong>, trong đó các hãng bảo hiểm nhân thọ (như Apollo/Athene) đang ôm bom nợ lớn nhất.
        </ArticleParagraph>

        <EvilWallstreetBubbleEvolutionChart />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 20: EXPLOSION SCENARIOS & VIETNAM IMPACT             */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="kich-ban-no-clo-viet-nam"
        title="20. Kịch Bản Quả Bom CLO Phát Nổ &amp; Tác Động Khủng Khiếp Đến Việt Nam"
        subtitle="Chuỗi truyền dẫn từ đóng băng tín dụng USD toàn cầu tới tỷ giá, xuất khẩu và thị trường tài sản nội địa."
        icon={TrendingDownIcon}
        badge="Dự phóng khủng hoảng"
      >
        <ArticleParagraph>
          Mồi lửa phát nổ gồm 2 yếu tố: <strong>(1) Lãi suất cao kéo dài (Higher-for-longer)</strong> siết cổ dòng tiền doanh nghiệp zombie, theo sau bởi <strong>(2) Suy thoái kinh tế toàn cầu</strong> làm sụp đổ doanh thu.
        </ArticleParagraph>

        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/[0.05] space-y-3">
          <div className="font-bold text-xs text-rose-500 uppercase font-mono">Dự Báo Thiệt Hại Toàn Cầu:</div>
          <ul className="space-y-1.5 text-xs text-muted-foreground pl-4 list-disc">
            <li><strong>Tài chính trực tiếp:</strong> Xóa sổ 40-50% giá trị thị trường Private Credit (~<strong>1.5 đến 2 nghìn tỷ USD</strong>).</li>
            <li><strong>Thiệt hại GDP toàn cầu:</strong> Co hẹp <strong>5 đến 10 nghìn tỷ USD</strong> trong vòng 2-3 năm.</li>
            <li><strong>Thất nghiệp tại Mỹ:</strong> Tăng vọt lên <strong>9-12%</strong> (8 đến 12 triệu người mất việc làm).</li>
          </ul>
        </div>

        <ArticleCallout variant="success" title="Tác Động Trực Diện Đến Nền Kinh Tế Việt Nam:">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/60">
              <div className="font-bold text-xs text-foreground">1. Đơn hàng Xuất khẩu Sập Đổ</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Mỹ và EU thắt lưng buộc bụng, đơn hàng dệt may, da giày, gỗ, điện tử bị hủy hàng loạt. Hàng triệu công nhân KCN đối mặt mất việc.
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/60">
              <div className="font-bold text-xs text-foreground">2. Vốn FDI Tháo Chạy &amp; Áp Lực Tỷ Giá</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Dòng vốn ngoại tháo chạy về nơi trú ẩn an toàn, dự trữ ngoại hối chịu sức ép, tỷ giá USD/VND căng thẳng tột độ.
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/60">
              <div className="font-bold text-xs text-foreground">3. Kiều Hối Sụt Giảm</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Người Việt ở nước ngoài mất việc làm, nguồn kiều hối hàng năm (~12-16 tỷ USD) bị suy giảm đáng kể.
              </div>
            </div>
            <div className="p-2.5 rounded-lg border border-border/60 bg-background/60">
              <div className="font-bold text-xs text-foreground">4. Bão Nợ Xấu Ngân Hàng Nội Địa</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Thị trường xuất khẩu và bất động sản đóng băng sẽ tạo ra làn sóng nợ xấu khổng lồ đè nặng lên bảng cân đối kế toán hệ thống ngân hàng Việt Nam.
              </div>
            </div>
          </div>
        </ArticleCallout>

        <div className="my-6">
          <MermaidDiagram
            title="Kịch Bản Lan Truyền Khủng Hoảng CLO Đến Nền Kinh Tế Việt Nam"
            chart={`flowchart TD
    SHOCK["[SHOCK] Mồi Lửa: Lãi Suất Cao Kéo Dài + Suy Thoái Mỹ/EU"] --> ZOM["Hàng Loạt Doanh Nghiệp Zombie Vỡ Nợ (Leveraged Loans)"]
    ZOM --> CLO_DOWN["CLO Bị Hạ Bậc Tín Dụng & Quỹ Bảo Hiểm Bán Tháo"]
    CLO_DOWN --> LIQ_CRUNCH["[CRUNCH] Đóng Băng Thanh Khoản Toàn Cầu & Tín Dụng Thắt Chặt"]

    subgraph VN_IMPACT["ẢNH HƯỞNG TRỰC DIỆN ĐẾN VIỆT NAM"]
        LIQ_CRUNCH --> EXP["Xuất Khẩu Sụt Giảm<br/>(Hủy đơn hàng dệt may, da giày, điện tử)"]
        LIQ_CRUNCH --> FDI["Dòng Vốn FDI & FII Tháo Chạy<br/>(Áp lực tỷ giá USD/VND tăng cao)"]
        LIQ_CRUNCH --> NPL["Nợ Xấu Ngân Hàng Nội Địa Phình To<br/>(Bất động sản & DN xuất khẩu kiệt quệ)"]
    end

    classDef shockStyle fill:#141417,stroke:#ef4444,stroke-width:1.5px,color:#f4f4f5;
    classDef crunchStyle fill:#141417,stroke:#f59e0b,stroke-width:1.5px,color:#f4f4f5;
    classDef vnStyle fill:#141417,stroke:#3b82f6,stroke-width:1.5px,color:#f4f4f5;
    class SHOCK,ZOM shockStyle;
    class CLO_DOWN,LIQ_CRUNCH crunchStyle;
    class VN_IMPACT,EXP,FDI,NPL vnStyle;`}
          />
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 21: CONCLUSION & 5 REBUTTALS                        */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ket-luan-triet-hoc-5-don-dap-tra"
        title="21. Bản Cáo Trạng 80 Năm: Vạch Trần 5 Ngón Đòn Ngụy Biện Của Giới Kỹ Trị"
        subtitle="Phản biện năm luận điệu kinh điển thường dùng để biện minh cho vòng lặp bong bóng, giải cứu và bất bình đẳng."
        icon={BookOpenIcon}
        badge="Triết học chính trị & Đòn phản biện"
      >
        <ArticleParagraph>
          Lòng tham của Wall Street sẽ không dừng lại bất chấp Washington D.C có đổi chủ hay không. Khủng hoảng 2008 không phải là tai nạn — nó là kết quả logic của một dự án kéo dài 80 năm: bắt đầu từ ý tưởng phòng hội thảo của Hayek và Friedman, thử nghiệm đẫm máu ở Chile, và được giới tài phiệt phố Wall thực thi tàn nhẫn.
        </ArticleParagraph>

        <ArticleQuote
          quote="Họ cắt giảm chi phí bằng mọi giá để làm đẹp báo cáo tài chính hàng quý và đẩy giá cổ phiếu lên — và chi phí dễ cắt nhất chính là con người. Chúng nó xây dựng một sòng bạc, và khi sòng bạc đó sụp đổ, chúng nó bắt những người chưa bao giờ được bước vào chơi phải trả tiền để dọn dẹp."
          context="Bocchi981 (r/VietTalk) — Bản chất của 80 năm Chủ nghĩa tư bản tài chính hóa"
        />

        <div className="space-y-4 my-6">
          <div className="font-bold text-sm text-foreground flex items-center gap-2">
            <ShieldAlertIcon className="size-4 text-primary" />
            <span>5 Ngón Đòn Ngụy Biện Phổ Biến Của Giới Kỹ Trị &amp; Lời Đáp Trả Đanh Thép:</span>
          </div>

          <ArticleCard variant="default">
            <div className="font-bold text-xs text-rose-500 font-mono">Đòn 1: Gán mác &quot;Thuyết âm mưu&quot; (Ad Hominem)</div>
            <p className="text-xs text-muted-foreground mt-1">
              <em>Kỹ trị nói:</em> &quot;Anh quy kết 80 năm lịch sử thành một âm mưu được dàn xếp.&quot;<br />
              <strong>Đáp trả:</strong> Đánh tráo giữa <em>Âm mưu (Conspiracy)</em> và <em>Sự hội tụ ý thức hệ (Ideological Convergence)</em>. Một bầy sói không cần họp kín để cùng săn một con nai — chúng hành động theo cùng một bản năng và hệ điều hành tư duy Neoliberalism.
            </p>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-xs text-amber-500 font-mono">Đòn 2: &quot;Whataboutism&quot; về Lạm phát đình trệ thập niên 70</div>
            <p className="text-xs text-muted-foreground mt-1">
              <em>Kỹ trị nói:</em> &quot;Anh khen ngợi Glass-Steagall nhưng quên rằng mô hình Keynesian đã thất bại vào những năm 1970.&quot;<br />
              <strong>Đáp trả:</strong> Việc thừa nhận thuốc độc A có hại không làm cho thuốc độc B bớt độc đi. Khủng hoảng thập niên 70 không thể là cái cớ biện minh cho một hệ thống cướp bóc tài chính hóa tồi tệ hơn.
            </p>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-xs text-blue-500 font-mono">Đòn 3: Ngụy biện Lựa chọn Sai lầm (False Dichotomy) về &quot;Đổi mới tài chính&quot;</div>
            <p className="text-xs text-muted-foreground mt-1">
              <em>Kỹ trị nói:</em> &quot;Anh bài xích sự đổi mới tài chính như MBS/CLO, đòi quay về thời kỳ đồ đá.&quot;<br />
              <strong>Đáp trả:</strong> Chỉ trích một chiếc xe có hệ thống phanh lỗi không có nghĩa là muốn quay lại cưỡi xe ngựa. Chúng ta hoàn toàn có thể xây dựng một hệ thống đổi mới tài chính an toàn, phục vụ nền kinh tế thực.
            </p>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-xs text-purple-500 font-mono">Đòn 4: Lấy cây che rừng (Jargon kỹ thuật CLO vs CDO)</div>
            <p className="text-xs text-muted-foreground mt-1">
              <em>Kỹ trị nói:</em> &quot;CLO khác CDO vì tài sản cơ sở là nợ doanh nghiệp có đảm bảo, rủi ro thấp hơn.&quot;<br />
              <strong>Đáp trả:</strong> Cả hai đều cùng một logic hệ thống: biến nợ rủi ro thành tài sản AAA giả tạo, dựa vào cơ quan xếp hạng có xung đột lợi ích, và chuyển rủi ro sang người đóng thuế. Tranh cãi màu sắc kíp nổ không làm thay đổi sức công phá của quả bom.
            </p>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-xs text-emerald-600 dark:text-emerald-400 font-mono">Đòn 5: Đánh tráo gánh nặng chứng minh (&quot;Giải pháp của anh đâu?&quot;)</div>
            <p className="text-xs text-muted-foreground mt-1">
              <em>Kỹ trị nói:</em> &quot;Anh chỉ trích nhưng không đưa ra được giải pháp chính sách khả thi.&quot;<br />
              <strong>Đáp trả:</strong> Một người không cần là đầu bếp 5 sao để biết món súp bị khét, không cần là kiến trúc sư để nhận ra tòa nhà sắp sập. Nhiệm vụ của người nghiên cứu là <strong>chẩn đoán chính xác căn bệnh</strong>, còn kê đơn phẫu thuật là trách nhiệm của toàn thể xã hội.
            </p>
          </ArticleCard>
        </div>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 22: REFERENCES & BIBLIOGRAPHY                        */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="nguon-tai-lieu-tham-khao"
        title="22. Danh Mục Tài Liệu Tham Khảo &amp; Nguồn Tư Liệu Lịch Sử"
        subtitle="Hệ thống tài liệu lưu trữ, đạo luật Quốc hội Hoa Kỳ và báo cáo điều tra làm nền tảng cho chuyên đề."
        icon={BookOpenIcon}
        badge="Khảo cứu học thuật"
      >
        <ArticleParagraph>
          Toàn bộ luận điểm và dữ liệu trong bài viết được khảo cứu và đối chiếu từ các báo cáo chính thức của Quốc hội Mỹ, Cục Dự trữ Liên bang (Fed), BIS, IMF, NBER và các công trình kinh tế học uy tín:
        </ArticleParagraph>

        <div className="grid grid-cols-1 gap-2 text-xs font-mono">
          {[
            { title: "Financial Crisis Inquiry Report (FCIC, 2011)", link: "https://www.govinfo.gov/content/pkg/GPO-FCIC/pdf/GPO-FCIC.pdf" },
            { title: "Inside Job (2010) — Phim tài liệu của Charles Ferguson đoạt giải Oscar", link: "https://www.imdb.com/title/tt1645089/" },
            { title: "The Great Recession and Its Aftermath — Federal Reserve History", link: "https://www.federalreservehistory.org/essays/great-recession-and-its-aftermath" },
            { title: "Banking Act of 1933 (Glass-Steagall) — Federal Reserve History", link: "https://www.federalreservehistory.org/essays/glass-steagall-act" },
            { title: "Structured finance then and now: a comparison of CDOs and CLOs — BIS (2019)", link: "https://www.bis.org/publ/qtrpdf/r_qt1909w.htm" },
            { title: "The Credit Rating Crisis — NBER Research Summary", link: "http://nber.org/reporter/2010number1/credit-rating-crisis" },
            { title: "Commodity Futures Modernization Act (CFMA) — Investopedia", link: "https://www.investopedia.com/terms/c/cfma.asp" },
            { title: "Troubled Asset Relief Program (TARP) Reports — U.S. Department of the Treasury", link: "https://home.treasury.gov/data/troubled-asset-relief-program" },
            { title: "Understanding the Subprime Mortgage Crisis — Federal Reserve Bank of St. Louis", link: "https://www.stlouisfed.org/-/media/project/frbstl/stlouisfed/files/pdfs/banking/spa_2007_05.pdf" },
          ].map((ref, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-lg border border-border/50 bg-card/60 hover:bg-accent/40 transition-colors"
            >
              <div className="flex items-center gap-2 truncate pr-2">
                <span className="text-primary font-bold">{idx + 1}.</span>
                <span className="text-foreground truncate">{ref.title}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[10px] shrink-0 gap-1 text-muted-foreground hover:text-foreground"
                render={<a href={ref.link} target="_blank" rel="noopener noreferrer" />}
              >
                <ExternalLinkIcon className="size-3" />
                <span>Mở</span>
              </Button>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground font-mono">
          <span>Bản quyền khảo cứu © Bocchi981 (r/VietTalk)</span>
          <span>Nền tảng xuất bản Chat Lab Blog</span>
        </div>
      </ArticleSection>
    </>
  );
}
