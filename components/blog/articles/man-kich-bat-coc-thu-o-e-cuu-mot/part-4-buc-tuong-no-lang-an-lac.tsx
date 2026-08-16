"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  TrendingUpIcon,
  HistoryIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ExternalLinkIcon,
  CoinsIcon,
  FileSpreadsheetIcon,
  AlertTriangleIcon,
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
import { Button } from "@/components/ui/button";
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";
import { EvilVinhomesFinancialChart } from "../../diagrams/evil-charts/evil-vinhomes-financial-chart";
import { EvilVinfastDebtTimelineChart } from "../../diagrams/evil-charts/evil-vinfast-debt-timeline-chart";

const FIVE_QUESTIONS = [
  { q: "– Tiền thật đâu?", sub: "Dòng tiền từ hoạt động kinh doanh cốt lõi hay từ phát hành trái phiếu và vay đảo nợ?" },
  { q: "– Doanh thu thật đâu?", sub: "Bao nhiêu phần trăm bán cho khách hàng cá nhân sòng phẳng, bao nhiêu bán nội bộ (Xanh SM)?" },
  { q: "– Ai trả nợ?", sub: "Người tiêu dùng, tài xế công nghệ gánh tiền thuê pin hay ngân sách nhà nước đứng ra bảo lãnh?" },
  { q: "– Dòng tiền có dương không?", sub: "Doanh thu tăng nhưng lỗ ròng và vốn chủ sở hữu âm ngày càng sâu thì tồn tại bằng cách nào?" },
  { q: "– Tài sản đảm bảo có đủ giá trị không nếu đem bán thanh lý?", sub: "Cổ phiếu định giá trên sàn ngoại hay đống đất dự án pháp lý dở dang khi bị siết nợ?" },
];

export function Part4BucTuongNoLangAnLac() {
  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------ */}
      {/* SECTION 9: BỨC TƯỜNG NỢ 2026 & 'BÒ SỮA' VINHOMES            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="buc-tuong-no-2026-vinhomes"
        title="Vậy Vingroup lấy tiền đâu ra để liên tục bơm cho VinFast? Bức tường nợ 2026 và 'Bò sữa' Vinhomes khô máu"
        subtitle="Phân tích báo cáo tài chính SEC, Fitch Ratings đánh tụt hạng BB- và sự suy sụp dòng tiền Vinhomes"
        badge="Khủng hoảng Tài chính"
        icon={TrendingUpIcon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Câu trả lời nằm ở <strong>Vinhomes</strong>, con bò sữa của cả tập đoàn. Fitch Ratings nhận định xếp hạng của Vinhomes bị &quot;hạn chế bởi hồ sơ của công ty mẹ Vingroup yếu hơn&quot; và dự báo &quot;việc đốt tiền mặt liên tục tại mảng xe điện VinFast sẽ phần lớn được bù đắp bởi dòng tiền vững chắc của Vinhomes&quot;. Fitch đã đánh tụt trái phiếu xuống hạng <strong>BB- (hạng rác - junk bond)</strong> để cảnh báo rủi ro cực cao.
        </ArticleParagraph>

        <ArticleParagraph>
          Hà Nội đang làm tất cả chỉ để cứu lấy một đế chế phân lô bán nền: ngân sách hỗ trợ 70% lãi vay trong 5 năm đầu, hỗ trợ 50% GPMB, miễn 100% tiền thuê đất đến 2033 và ưu tiên xẻ thịt đất vỉa hè giao cho tư nhân lắp trụ sạc.
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground pt-2">
          Vì sao vậy? Tình hình thanh khoản trước các chủ nợ căng như dây đàn:
        </ArticleParagraph>

        <div className="space-y-3 my-3">
          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Trái phiếu quốc tế USD</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Lô trái phiếu quốc tế <strong>500 triệu USD (~12.500 tỷ VNĐ)</strong> đáo hạn vào <strong>tháng 4 năm 2026</strong>. Đây là nợ bằng USD nên chịu rủi ro tỷ giá rất lớn khi VND mất giá.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Trái phiếu nội địa lãi suất cao</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Tháng 4 và 5/2025, Vingroup phát hành <strong>13.000 tỷ đồng trái phiếu</strong> trong nước với lãi suất lên tới <strong>12.5%/năm</strong>, phần lớn đáo hạn vào <strong>tháng 4 và tháng 5 năm 2027</strong>.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Tổng dư nợ vay khổng lồ</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Báo cáo tài chính Q2/2024 cho thấy tổng nợ vay của Vingroup khoảng <strong>222.400 tỷ đồng</strong>, trong đó gần 30% là nợ USD ngắn hạn sắp tới hạn trong 1-2 năm tới.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-33.jpg"
          alt="Cơ cấu dư nợ vay của VIC tính đến cuối quý II/2024"
          caption="Hình 33: Cơ cấu dư nợ vay của VIC tính đến cuối quý II/2024 (Nguồn: Vietcap) — Gần 30% là nợ USD"
        />

        <EvilVinfastDebtTimelineChart />

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Vậy con bò sữa Vinhomes có đủ sức để vắt ra tiền cứu mẹ không?
        </ArticleParagraph>

        <ArticleParagraph>
          Câu trả lời là <strong>KHÔNG</strong>. Báo cáo tài chính Q1/2025 của Vinhomes cho thấy lượng hàng tồn kho chôn vốn lên tới hơn <strong>55.730 tỷ đồng</strong>. Nợ phải trả giảm từ ~299.897 tỷ xuống 266.113 tỷ trong một quý thực chất là ca &quot;tái cấu trúc khẩn cấp&quot; vì thiếu dòng tiền chứ không phải cải thiện bền vững:
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-34.png"
          alt="Báo cáo tài chính Vinhomes Q1/2025"
          caption="Hình 34: Bảng cân đối kế toán Vinhomes Q1/2025 — Nợ ngắn hạn đá sang nợ dài hạn để trì hoãn áp lực đáo hạn"
        />

        <div className="space-y-2.5 my-3">
          <ArticleCard variant="default">
            <div className="text-xs sm:text-sm text-muted-foreground">
              1. <strong>Vay ngắn hạn giảm</strong> từ 44.154 → 33.471 tỷ (rút khỏi đáo hạn gấp trong 3 tháng).<br />
              2. <strong>Phải trả ngắn hạn khác giảm sốc</strong> từ 96.317 → 58.615 tỷ (hoãn thanh toán công nợ).<br />
              3. Nhưng <strong>vay và nợ dài hạn tăng mạnh</strong> từ 65.467 → 63.198 tỷ (tái cấp vốn để kéo giãn nợ). Tức là đang <strong>đá quả bóng nợ về tương lai</strong> (refinancing chống chết).
            </div>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          <strong>Lợi nhuận sau thuế chưa phân phối kỳ này (421b)</strong> chỉ đạt <strong>1.588 tỷ đồng</strong>, trong khi cùng kỳ năm ngoái là <strong>32.964 tỷ</strong> (tụt gần <strong>95%</strong>). Con số lợi nhuận lũy kế 104.376 tỷ từ các năm cũ đang bị thổi lên để che giấu sự sụp đổ dòng tiền thực. Vốn chủ sở hữu chỉ chiếm 34%, còn lại là nợ vay.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-35.png"
          alt="Báo cáo kết quả kinh doanh Vinhomes Q1/2025"
          caption="Hình 35: Lợi nhuận gộp Vinhomes giảm sâu xuống 29.7% và chi phí lãi vay đốt hơn 900 tỷ đồng mỗi tháng"
        />

        <EvilVinhomesFinancialChart />

        <ArticleParagraph>
          Doanh thu tăng lên 13.847 tỷ thực chất là cú &quot;xả hàng tồn&quot; giá rẻ (giá vốn đội lên 9.723 tỷ khiến biên lợi nhuận gộp teo tóp chỉ còn 29,7% so với 60-70% trước đây). Phần lớn doanh thu đến từ bán buôn (bulk sales) nội bộ cho VMI JSC chứ bán lẻ cá nhân sụt giảm mạnh. Doanh thu tài chính sụt 76% (từ 9.704 tỷ → 2.373 tỷ) trong khi chi phí tài chính đội lên 73% (3.040 tỷ, mỗi tháng đốt hơn 900 tỷ trả lãi).
        </ArticleParagraph>

        <ArticleCallout variant="danger" title="Khái Niệm 'Too Big To Fail' và Vụ Bắt Cóc Thủ Đô">
          Một bên là bức tường nợ sắp sập, một bên là con bò sữa kiệt sức. Vingroup đã trở thành thực thể <strong>&quot;quá lớn để sụp đổ&quot;</strong>. Không thể công khai lấy tiền ngân sách cứu doanh nghiệp tư nhân, họ chọn giải pháp thô bỉ nhất: <strong>hy sinh quyền lợi và tài sản của hàng triệu người dân Hà Nội bằng lệnh cấm xe máy để tạo ra một cú sốc doanh thu cưỡng bức cho VinFast.</strong>
        </ArticleCallout>

        <MermaidDiagram
          title="SƠ ĐỒ: BỨC TƯỜNG NỢ 2026 - 2027 & CƠ CHẾ 'TOO BIG TO FAIL'"
          description="Khủng hoảng dòng tiền tại Vinhomes và áp lực đáo hạn trái phiếu quốc tế đẩy đến lệnh cấm xe máy để giải cứu tập đoàn"
          chart={`
graph TD
    subgraph Debt["BỨC TƯỜNG NỢ SẮP ĐÁO HẠN 2026 - 2027"]
        D1["Trái phiếu quốc tế USD: 500 Triệu USD (Tháng 4/2026)<br/>Rủi ro tỷ giá đè nặng"]
        D2["Trái phiếu nội địa: 13.000 Tỷ lãi 12.5% (Tháng 4-5/2027)"]
        D3["Tổng nợ vay: 222.400 Tỷ VNĐ (~30% là nợ USD)"]
        D4["VinFast lỗ lũy kế: 190.502 Tỷ VNĐ (Vốn CSH âm)"]
    end

    subgraph CashCow["CON BÒ SỮA VINHOMES ĐANG KHÔ MÁU (Q1/2025)"]
        V1["Hàng tồn kho chôn vốn: 55.730 Tỷ VNĐ"]
        V2["LNST chưa phân phối kỳ này (421b): Tụt 95% còn 1.588 Tỷ"]
        V3["Chi phí lãi vay: Đốt hơn 900 Tỷ VNĐ mỗi tháng"]
        V4["Biên lợi nhuận gộp xả hàng tồn tụt còn 29.7%"]
    end

    Debt --> Crisis["THỰC THỂ TOO BIG TO FAIL<br/>Không thể dùng tiền ngân sách công khai cứu"]
    CashCow --> Crisis

    Crisis --> Trap["GIẢI PHÁP ĐỘC ĐOÁN: BẮT CÓC THỦ ĐÔ<br/>Ban hành Chỉ thị 20 và Cấm xe máy Vành Đai 1<br/>Ép hàng triệu người dân mua xe điện VinFast để cứu dòng tiền"]

    style Debt fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
    style D1 fill:#18181b,stroke:#ef4444,color:#fca5a5
    style D2 fill:#18181b,stroke:#ef4444,color:#fca5a5
    style D3 fill:#18181b,stroke:#ef4444,color:#fca5a5
    style D4 fill:#18181b,stroke:#ef4444,color:#fca5a5
    style CashCow fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#c7d2fe
    style V1 fill:#18181b,stroke:#818cf8,color:#c7d2fe
    style V2 fill:#18181b,stroke:#818cf8,color:#c7d2fe
    style V3 fill:#18181b,stroke:#818cf8,color:#c7d2fe
    style V4 fill:#18181b,stroke:#818cf8,color:#c7d2fe
    style Crisis fill:#78350f,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style Trap fill:#022c22,stroke:#10b981,stroke-width:2px,color:#a7f3d0
`}
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 10: NGỤ NGÔN LÀNG AN LẠC & 5 CÂU HỎI                 */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="ngu-ngon-lang-an-lac-5-cau-hoi"
        title="Ngụ ngôn Làng An Lạc & 5 Câu thần chú bẻ gãy mọi trò bịp bợm"
        subtitle="Câu chuyện về chiếc thuyền nhựa composite của anh Bách và bộ câu hỏi giúp người dân thức tỉnh"
        badge="Thức tỉnh & Tự vệ"
        icon={HistoryIcon}
        themeColor="emerald"
      >
        <ArticleCard variant="emerald" className="space-y-3">
          <div className="font-bold text-emerald-400 text-base sm:text-lg flex items-center gap-2">
            <HistoryIcon className="size-5" />
            <span>Ngụ Ngôn Làng An Lạc</span>
          </div>
          <ArticleParagraph className="text-xs sm:text-sm text-foreground/90 italic leading-relaxed">
            Làng An Lạc nằm bên một con sông lớn, sống bằng nghề đánh cá. Mỗi gia đình đều có một chiếc thuyền gỗ nhỏ là cần câu cơm truyền đời. Thuyền gỗ cũ kỹ làm nước sông hơi vẩn đục nhưng nuôi sống cả làng.
          </ArticleParagraph>
          <ArticleParagraph className="text-xs sm:text-sm text-foreground/90 italic leading-relaxed">
            Một ngày, ông trưởng làng đi họp ở tỉnh về tuyên bố: <em>&quot;Thuyền gỗ làm ô nhiễm con sông thiêng! Làng ta phải văn minh, phải &apos;xanh&apos;!&quot;</em>. Kế hoạch đưa ra: xây đập thủy điện thượng nguồn và <strong>cấm tiệt tất cả thuyền gỗ từ hè năm sau</strong>.
          </ArticleParagraph>
          <ArticleParagraph className="text-xs sm:text-sm text-foreground/90 italic leading-relaxed">
            Dân làng hoảng loạn, trưởng làng liền xoa dịu bằng cách cho vài đồng bạc lẻ đập thuyền gỗ và giới thiệu thuyền nhựa composite của <strong>anh Bách (người em họ của ông trưởng làng)</strong>. Ngân hàng duy nhất trong làng do người cháu quản lý sẵn sàng cho vay ưu đãi mua thuyền. Con đập thủy điện thì giao cho nhà thầu ngoại kiểm soát giá điện 30 năm.
          </ArticleParagraph>
          <ArticleParagraph className="text-xs sm:text-sm text-foreground/90 italic leading-relaxed">
            Những kẻ có học trong làng lập tức lên tiếng: thanh niên bảo <em>&quot;Lệnh không nhắc tên anh Bách, đây là bảo vệ môi trường!&quot;</em>; lão nông thở dài <em>&quot;Bọn nó bỏ tiền ra thì phải có lời, mình chịu thiệt thôi&quot;</em>; gã trí thức phân tích <em>&quot;Nhà thầu nước ngoài đặt điều kiện là để minh bạch thị trường!&quot;</em>.
          </ArticleParagraph>
          <ArticleParagraph className="text-xs sm:text-sm text-foreground/90 italic leading-relaxed">
            Nhưng <strong>minh bạch trong một quan hệ quyền lực bất bình đẳng chính là công cụ hợp pháp hóa cho sự áp bức</strong> — giống như cai ngục công bố lịch tra tấn hàng ngày rất minh bạch. Dân làng è cổ vay nợ mua thuyền nhựa, con sông bị chặn dòng cá tôm biến mất, phải mua cá nuôi lồng của chính nhà thầu ngoại với giá điện trên trời. Làng An Lạc đã bị bán!
          </ArticleParagraph>
        </ArticleCard>

        <ArticleParagraph className="pt-3">
          Có một bọn nực cười hơn nữa là <strong>hội chứng Stockholm của chủ nghĩa tư bản hạng ba</strong>: dân bị bóc lột nhưng lại đi bảo vệ đứa bóc lột mình, không hề có cổ phần hay lợi nhuận IPO nhưng sẵn sàng bênh bọn nhà giàu đang xiết cổ mình.
        </ArticleParagraph>

        <ArticleParagraph>
          Khi người dân thuộc lòng <strong>5 câu hỏi thần chú</strong>, xuất hiện trong mọi livestream CEO, mọi bài PR, mọi kỳ họp cổ đông:
        </ArticleParagraph>

        <div className="space-y-2.5 my-4">
          {FIVE_QUESTIONS.map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-border/70 bg-card/60 dark:bg-card/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="font-bold text-amber-500 dark:text-amber-400 text-sm sm:text-base font-mono">
                {item.q}
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground sm:text-right">
                {item.sub}
              </div>
            </div>
          ))}
        </div>

        <ArticleCard variant="default" className="text-center py-6 space-y-3">
          <div className="text-lg sm:text-xl font-black text-foreground">
            &quot;Lúc đó, không cần ai chống. Cơ chế tự sập.&quot;
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            Tác giả: <strong>Bocchi981</strong> • Diễn đàn <strong>r/VietTalk</strong>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="rounded-full px-4 text-xs font-semibold gap-1.5"
            >
              <Link href="https://viettalk.substack.com/p/man-kich-bat-coc-thu-o-e-cuu-mot" target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon className="size-3.5" />
                <span>Đọc bài gốc trên Substack</span>
              </Link>
            </Button>
          </div>
        </ArticleCard>
      </ArticleSection>
    </div>
  );
}
