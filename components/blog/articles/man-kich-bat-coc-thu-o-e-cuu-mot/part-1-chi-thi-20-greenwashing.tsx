"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileTextIcon,
  BookOpenIcon,
  BuildingIcon,
  GlobeIcon,
  QuoteIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  CoinsIcon,
  ScaleIcon,
  ZapIcon,
  DollarSignIcon,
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
import { Badge } from "@/components/ui/badge";
import { MermaidDiagram } from "../../diagrams/mermaid-diagram";

export function Part1ChiThi20Greenwashing() {
  const [copiedQuote, setCopiedQuote] = useState<string | null>(null);

  const handleCopyQuote = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuote(id);
    setTimeout(() => setCopiedQuote(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------ */}
      {/* EXECUTIVE SUMMARY / TLDR BANNER                             */}
      {/* ------------------------------------------------------------ */}
      <ArticleCard variant="amber" className="border-amber-500/30 bg-gradient-to-br from-amber-500/[0.08] to-transparent">
        <div className="flex items-center gap-2 text-amber-500 dark:text-amber-400 font-mono text-xs font-black uppercase tracking-wider">
          <ShieldAlertIcon className="size-4" />
          <span>TL;DR - Cốt Lõi Vấn Đề</span>
        </div>
        <ArticleParagraph className="font-semibold text-foreground/95 text-base sm:text-lg">
          Lý do là vì Vinfast đang rơi vào khủng hoảng trong việc tạo ra dòng tiền dương, nếu không chứng minh được doanh số khởi sắc với các trái chủ sẽ dẫn đến phá sản, kéo theo Vinhomes và cả tập đoàn Vingroup sụp.
        </ArticleParagraph>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Lỗ Lũy Kế VinFast</div>
            <div className="text-base sm:text-lg font-black text-rose-500 dark:text-rose-400">190.502 Tỷ VNĐ</div>
            <div className="text-[10px] text-muted-foreground">Tương đương ~7.5 tỷ USD (vốn CSH âm 65.400 tỷ)</div>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Tổng Nợ Vay Vingroup</div>
            <div className="text-base sm:text-lg font-black text-amber-500 dark:text-amber-400">222.400 Tỷ VNĐ</div>
            <div className="text-[10px] text-muted-foreground">Gần 30% là nợ ngoại tệ USD chịu rủi ro tỷ giá</div>
          </div>
          <div className="p-3 rounded-xl border border-border/60 bg-card/60">
            <div className="text-[11px] font-mono text-muted-foreground uppercase">Trái Phiếu Đáo Hạn 4/2026</div>
            <div className="text-base sm:text-lg font-black text-blue-500 dark:text-blue-400">500 Triệu USD</div>
            <div className="text-[10px] text-muted-foreground">Kèm 13.000 tỷ trái phiếu nội địa lãi suất 12.5%</div>
          </div>
        </div>
      </ArticleCard>

      <ArticleParagraph>
        Chưa bao giờ trong lịch sử VN hậu 1986 lại có chuyện 1 tay Chaebol nửa mùa dặt dẻo chỉ biết phân lô bán nền công khai mua chuộc, trục lợi từ việc tham nhũng chính sách như Vingroup qua cái chỉ thị 20 ngày 12 tháng 7.
      </ArticleParagraph>

      <ArticleParagraph>
        Họ nói rằng môi trường ô nhiễm quá trầm trọng, có lúc thuộc hàng top thế giới rồi đổ lỗi cho cấp dưới thừa hành không nghiêm với cái lý do kiểu mẫu:
      </ArticleParagraph>

      <ArticleQuote
        quote="“Xem nhẹ công tác bảo vệ môi trường”, “thiếu quyết liệt”, “chế tài chưa đủ răn đe”."
        context="Lý lẽ mẫu từ các thông cáo báo chí chính thống"
      />

      <ArticleParagraph>
        Nhưng cái mà truyền thông với MXH nói rất nhiều chuyện Vinfast mà quên đi những thứ khác, tao cảm giác có 1 lèo lái dư luận gì đó ở đây.
      </ArticleParagraph>

      <ArticleParagraph>
        Nhiều thằng cũng buồn cười đi bênh vực cho đám tư bản đỏ dù bản thân cùng từ tầng lớp bần cùng, dân lao động, trung lưu khá giả à không hưởng được tý đồng cắc bạc nào.
      </ArticleParagraph>

      <ArticleParagraph>
        <strong>Nửa đầu bài này</strong> tao sẽ khui ra từ cái chính sách vĩ mô <strong>greenwashing</strong> đằng sau sau COP26, Sự lệ thuộc vào nhiệt điện than, tại sao Việt Nam không thể dùng than nội địa vì mỗi lần cắm sạc xe điện là đang nuôi một đế chế năng lượng khổng lồ sống tiếp mà chúng còn chẳng để ta biết đến sự hiện diện.
      </ArticleParagraph>

      <ArticleParagraph>
        Vì sao? Việt Nam đang đói vốn FDI mà tụi nó thì bắt phải chơi theo cái luật (regulatory) để được cấp vốn, mày sẽ thấy rõ được cơ chế nó hoạt động thế nào.
      </ArticleParagraph>

      <ArticleParagraph>
        Và những doanh nghiệp SME sẽ hiểu được tại sao chúng nó ép mình phải chạy theo tiêu chuẩn ESG bắt học cách đo CO2, lo rủi ro môi trường, viết báo cáo bền vững chưa hết còn phải trải qua đống thứ rối rắm khác: tiêu chuẩn kỹ thuật thì rối như bòng bong, chứng nhận thì nhiêu khê, còn mấy chương trình hỗ trợ của Nhà nước thì mạnh ai nấy chạy. Ngân hàng, bộ ngành, hiệp hội, tư vấn… mỗi bên một hướng, doanh nghiệp nhỏ đứng giữa chỉ biết tự bơi.
      </ArticleParagraph>

      <ArticleParagraph>
        Vì tất cả màn kịch này chỉ là trò <strong>greenwashing cấp hệ thống.</strong> Nó được tạo ra để đám như Shell, Nestlé, Unilever, hay mấy tay chơi Big Tech đóng vai trò tạo vấn đề bán giải pháp. Không cấm cửa doanh nghiệp nội địa các nước như Việt Nam, Indonesia, Nigeria kiểu cũ mà bắt chơi theo luật một cách bất công. Không đạt chuẩn thì cấm cửa xuất khẩu, mất quyền đấu thầu, hoặc bị gắn mác “dirty supply chain”. Còn nếu cố đạt chuẩn? Phải mua thiết bị “tiết kiệm năng lượng” từ châu Âu, phải thuê tư vấn của PwC hay EY, phải chứng minh “net zero” bằng cách… mua tín chỉ carbon từ dự án do tụi nó tổ chức.
      </ArticleParagraph>

      <ArticleParagraph>
        Đó là vì sao có sự vẽ đường chính sách cho xe điện và “xanh hoá” chuỗi cung ứng cũng như sửa luật cho phù hợp với dây xích ESG. Song song với đó tao sẽ lột trần mấy đứa “tu sĩ” tk21 này khoác áo chuyên gia kinh tế lên giảng đạo để tô son lên xác chết bịp bợm người dân thế nào.
      </ArticleParagraph>

      <ArticleParagraph>
        <strong>Đoạn nửa sau bài này</strong> là phân tích về cái chính sách vi mô một cách vô lý, phi thực tế và cách nó vẽ đường cho xe Vinfast chạy thế nào, soi báo cáo tài chính VinHomes, đống nợ nần của bọn phân lô bán nền, doanh số bán xe Vinfast thực tế, Xanh SM chèn ép tài xế. Vì đây là cơ sở để chứng minh với các định chế tài chính phương Tây “chúng tôi thực hiện đầy đủ” và cơ hội cho Vinfast khỏi chết.
      </ArticleParagraph>

      <ArticleParagraph>
        Đứa nào kêu “cảm tính”, “3que”, “cali” là tự phơi bày cái bản chất ngu xuẩn của mình và chưa từng đọc hết bài này. Nếu không được trả tiền thì tao xin phép cười ỉa vô sự ngây thơ vô số tội tụi nó. Không phải tụi nó sợ mày “bị dắt mũi”, “lệch đường lối” hay gì hết mà <strong>chỉ sợ tụi mày biết rõ luật chơi để tụi nó không còn lái cho nó dễ</strong>. Giống như lôi mày vô Casino, ngồi vào bàn nhưng không biết luật gì còn thằng nhà cái thì nắm đằng chuôi từ đầu chỉ có thua trắng. Còn nếu tụi mày biết luật rồi, tao không dám chắc có thắng cược hay không nhưng ít ra sẽ đỡ thua nhiều hơn hoặc là rời bàn, dừng cuộc chơi tại chỗ và ngừng tin những gì cái miệng đớp tiền hót mật vào tai.
      </ArticleParagraph>

      <ArticleParagraph>
        Tao để sẵn các con số liệu, dẫn nguồn đầy đủ rồi đấy cứ thoải mái mà dùng Google, A.I, Sách vở double-check.
      </ArticleParagraph>

      <ArticleImage
        src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/cover.jpg"
        alt="Cartooning Capitalism"
        caption="Cartooning Capitalism — Bản chất của sự câu kết chính sách và tư bản thân hữu"
        priority
      />

      {/* ------------------------------------------------------------ */}
      {/* SECTION 1: CHỈ THỊ 20                                        */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="chi-thi-20-menh-lenh"
        title="Trong Chỉ thị 20: Chính phủ từ thừa nhận thực trạng chuyển từ hô hào sang cưỡng chế"
        subtitle="Mệnh lệnh tăng trưởng GDP 8% bằng mọi giá và trò tháo xích tín dụng cho bầy chó săn sân sau"
        badge="Chính sách & Tín dụng"
        icon={FileTextIcon}
        themeColor="amber"
      >
        <ArticleParagraph className="font-semibold text-foreground">
          Phần đầu tiên là mệnh lệnh đặt ra:
        </ArticleParagraph>

        <ArticleQuote
          quote="Tất cả im mồm, đoàn kết lại, đừng đấu đá nhau nữa. Tập trung làm việc. Bằng mọi giá phải kéo số tăng trưởng kinh tế (GDP) cả năm lên 8% trở lên. Không đạt là có chuyện."
          context="Mệnh lệnh thực tế từ số 1 Hoàng Hoa Thám"
          onCopy={() => handleCopyQuote("Tất cả im mồm, đoàn kết lại, đừng đấu đá nhau nữa. Tập trung làm việc. Bằng mọi giá phải kéo số tăng trưởng kinh tế (GDP) cả năm lên 8% trở lên. Không đạt là có chuyện.", "q1")}
          copied={copiedQuote === "q1"}
        />

        <ArticleParagraph>
          Số 1 Hoàng Hoa Thám đang thúc ép tiền chảy qua các gói &quot;cứu trợ&quot; các tập đoàn BĐS sân sau, các công ty quốc doanh thông qua đòn bẩy đổi dự án đấu thầu (được chỉ định) lấy tiền vay từ các ngân hàng thương mại để có tiền trả nợ cũ.
        </ArticleParagraph>

        <ArticleParagraph>
          Một nhà nước nhân danh XHCN mà bây giờ bỏ luôn <strong>cái trò phân bổ chỉ tiêu tín dụng (room) cho từng ngân hàng đi</strong>, để thị trường nó tự quyết định, miễn là an toàn trong giấc mơ đẹp nhất.
        </ArticleParagraph>

        <ArticleParagraph>
          Tức là đang đi ngược lại bản chất của nó, ép tiền phải chảy ra, người dân phải chi tiêu, doanh nghiệp đi vay để tạo ra bong bóng tăng trưởng ảo nhưng thực tế nền kinh tế đang bi đát thế này ai mà muốn mua nhiều?
        </ArticleParagraph>

        <ArticleParagraph>
          Tao biết sẽ có vài con chó lôi textbook kiểu Harvard về Kinh tế vĩ mô lên áp dụng cái nền kinh tế tư bản đỏ sân sau này thật lố bịch để biện hộ như sau:
        </ArticleParagraph>

        <div className="space-y-4 my-4">
          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">
              1. “Bỏ room tín dụng không đồng nghĩa với ép tiền chảy ra”
            </div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground italic">
              Nói như trẻ lên ba. Room tín dụng ở Việt Nam không chỉ là công cụ kỹ thuật, mà là cơ chế phân bổ vốn theo kiểu “giao chỉ tiêu”. Khi bỏ nó, không phải là để “tự do hóa tài chính”, mà là để các ngân hàng được quyền bơm tiền theo chỉ đạo mềm, theo lợi ích sân sau, không cần phê duyệt trên xuống từ NHNN. <strong>Tức là: tháo xích cho bầy chó săn tín dụng.</strong>
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">
              2. “Dân có thể gửi lại tiền nếu lãi suất cao”
            </div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground italic">
              Ngụy biện hở lưng. Vì phần lớn tiền không rơi vào tay dân, mà chảy qua các gói bơm, các dự án BT/PPP trá hình, vào túi tập đoàn. Dân không tiêu được vì không tiếp cận được dòng tín dụng ưu đãi, không phải vì “lãi suất cao nên gửi tiết kiệm” như nó tưởng.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">
              3. “Vay mượn không tạo bong bóng, doanh nghiệp nào cũng cần vốn vay”
            </div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground italic">
              Vay để sản xuất thì tốt, nhưng vấn đề là vay để đảo nợ, vay để mua đất, vay để trả lãi vay cũ, và vay dưới chuẩn để bơm báo cáo tăng trưởng. Đấy là công thức tạo bong bóng kiểu Evergrande, chứ đéo phải “mô hình Mỹ”.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">
              4. So Việt Nam với Mỹ
            </div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground italic">
              Sai tận gốc. Mỹ có hệ thống kiểm toán độc lập, Fed có cơ chế truyền thông rõ ràng, và nền kinh tế có sức tiêu thụ nội địa mạnh. Việt Nam là nền kinh tế nửa thị trường nửa chỉ đạo, nơi tập đoàn sân sau ngồi cùng bàn với cơ quan điều hành, chấm dự án với tay trong.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">
              5. Gào lên Econ 101, Trump, Fed, đầu ngành…
            </div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground italic">
              Làm màu kiểu con vẹt. Không biết rằng ở Việt Nam: 95% doanh nghiệp là SME; Tài sản thế chấp đéo đủ, nên không tiếp cận được vốn; Chỉ mấy thằng có chân sau mới vay được vốn ưu đãi.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleParagraph>
          Bọn “tu sĩ” tk21 như đám tài chính, ngân hàng, chuyên gia kinh tế nói tiếng Việt sẽ kể cho ta nghe mấy đống cứt dát vàng lỗ tai kiểu trên nói chung là cũng lặp lại cái văn <strong>“cả nước cùng khó, chính phủ làm đúng hướng, thông cảm đi” hay “chính sách là phù hợp với xu hướng phát triển chung”</strong> – mà éo nói phát triển chung là gì, theo ai, do ai định nghĩa, tiêu chuẩn nào, nguồn lực từ đâu.
        </ArticleParagraph>

        <ArticleParagraph>
          Chúng nó đọc báo chính thống, đọc cái gì cũng thấy “xu hướng phù hợp với phát triển chung”, mà không hiểu đang bị nhồi vào đầu một cơ chế <strong>“dân làm sai thì cải tạo, còn hệ thống sai thì gọi là tầm nhìn”</strong>.
        </ArticleParagraph>
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 2: BÀI GIẢNG ĐẠO ĐỨC TU SĨ TK21                      */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="bai-giang-tu-si-tk21"
        title="Và khi người dân - kẻ gánh chịu hậu quả sau cùng thì bắt lên nghe bài giảng về đạo đức kinh tế"
        subtitle="Vũ khí kiểm soát nhận thức bằng biệt ngữ chuyên môn và 4 đòn ngụy biện bịt miệng dư luận"
        badge="Ngụy biện Kỹ trị"
        icon={BookOpenIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Khi thằng dân đen nói: <em>&quot;Lũ chúng mày đang bơm tiền!&quot;</em>
        </ArticleParagraph>
        <ArticleParagraph>
          Thằng thầy tu (chuyên gia kinh tế) sẽ mỉm cười và đáp:
        </ArticleParagraph>

        <ArticleQuote
          quote="À không, anh dùng từ chưa chính xác. Đây không phải là 'bơm tiền'. Đây là Ngân hàng Trung ương đang thực hiện 'chính sách tiền tệ thích ứng' (accommodative monetary policy) thông qua các 'nghiệp vụ thị trường mở' (open market operations) để 'cung cấp thanh khoản' (providing liquidity) cho hệ thống."
          context="Tu sĩ kinh tế phản hồi"
        />

        <ArticleParagraph>
          &quot;Bơm tiền&quot; nghe như một hành động thô thiển và vô trách nhiệm. Nhưng &quot;cung cấp thanh khoản&quot; thì lại nghe như những người thợ sửa ống nước đang làm một việc cần thiết để hệ thống không bị khô cạn. &quot;Chính sách thích ứng&quot; thì nghe có vẻ thông minh và linh hoạt. Chúng nó đã dùng ngôn ngữ để biến một hành động đáng ngờ thành một nghiệp vụ kỹ thuật cao siêu.
        </ArticleParagraph>

        <ArticleParagraph>
          Thằng dân đen nói: <em>&quot;Chúng mày làm thế chỉ để cứu mấy thằng nhà giàu!&quot;</em>
        </ArticleParagraph>
        <ArticleParagraph>
          Thằng thầy tu sẽ thở dài, ra vẻ thông cảm với sự thiển cận của mày:
        </ArticleParagraph>

        <ArticleQuote
          quote="Tôi hiểu lo ngại của anh, nhưng mục tiêu của chúng tôi là 'ổn định kinh tế vĩ mô' (macroeconomic stability). Chúng tôi cần 'kích thích tổng cầu' (stimulating aggregate demand) để 'ngăn chặn rủi ro giảm phát' (preventing deflationary risks) và 'hỗ trợ phục hồi kinh tế' (supporting economic recovery), từ đó tạo ra công ăn việc làm cho người lao động."
          context="Tu sĩ kinh tế phản hồi"
        />

        <ArticleParagraph>
          Chúng nó sẽ không bao giờ thừa nhận là đang cứu các ngân hàng và các tập đoàn sân sau khỏi sụp đổ. Thay vào đó, chúng nó nói rằng đang cứu &quot;nền kinh tế&quot;, cứu &quot;việc làm&quot; của chính mày. Chúng nó vẽ ra một con quái vật đáng sợ tên là <strong>&quot;giảm phát&quot;</strong> (khi giá cả đi xuống). Giảm phát rất tệ cho những con nợ khổng lồ (như chính phủ và các tập đoàn lớn), nhưng lại có lợi cho người dân có tiền tiết kiệm. Bằng cách biến giảm phát thành kẻ thù chung, chúng nó đã hợp thức hóa hành động in tiền để bảo vệ lợi ích của giới con nợ.
        </ArticleParagraph>

        <ArticleParagraph>
          Khi thằng dân đen chỉ vào ổ bánh mì và nói: <em>&quot;Nhưng giá bánh mì tăng gấp rưỡi rồi!&quot;</em>
        </ArticleParagraph>
        <ArticleParagraph>
          Lúc này, thằng thầy tu sẽ gật gù với vẻ mặt đầy thông thái:
        </ArticleParagraph>

        <ArticleQuote
          quote="Đúng vậy, chúng tôi ghi nhận áp lực lạm phát hiện tại. Tuy nhiên, đây chủ yếu là 'lạm phát do chi phí đẩy' (cost-push inflation), gây ra bởi các 'cú sốc chuỗi cung ứng toàn cầu' (global supply chain shocks) và 'căng thẳng địa chính trị' (geopolitical tensions). Hơn nữa, 'kỳ vọng lạm phát' (inflationary expectations) của người dân cũng là một yếu tố góp phần."
          context="Tu sĩ kinh tế phản hồi"
        />

        <ArticleParagraph>
          Đây là đòn tung hỏa mù kinh điển. &quot;Giá cả tăng không phải vì có quá nhiều tiền đuổi theo quá ít hàng hóa. Không, không. Đó là lỗi của con tàu bị kẹt ở kênh đào Suez, lỗi của Putin, lỗi của mấy thằng Ả Rập, và... <strong>lỗi của chính mày</strong>. Lỗi của mày vì mày dám &apos;kỳ vọng&apos; rằng giá sẽ tăng, nên nó mới tăng.&quot; Đây là đỉnh cao của sự lươn lẹo: <strong>đổ lỗi cho nạn nhân</strong>.
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground">
          Nếu mày vẫn kiên quyết, thằng thầy tu sẽ tung ra đòn cuối cùng để kết liễu cuộc tranh luận:
        </ArticleParagraph>

        <ArticleQuote
          quote="Thực tế thì, 'mối quan hệ giữa cung tiền và lạm phát' (the relationship between money supply and inflation) nó rất phức tạp và có 'độ trễ chính sách' (policy lags). Nền kinh tế không vận hành theo một mô hình đơn giản như anh nghĩ. Cần phải có các phân tích định lượng sâu rộng mới có thể hiểu được hết các sắc thái."
          context="Tu sĩ kinh tế kết liễu tranh luận"
        />

        <ArticleParagraph>
          Đây là một đòn tấn công vào sự tự tin của mày. Nó ngầm nói rằng: <em>&quot;Mày ngu lắm, có học MBA hay tiến sĩ kinh tế đâu mà đòi hiểu. Cái logic đơn giản của mày chỉ là logic của thằng dân đen. Còn bọn tao, những thầy tu, mới nắm giữ chân lý phức tạp.&quot;</em>
        </ArticleParagraph>

        <ArticleParagraph>
          Bằng cách biến một quy luật nhân quả đơn giản (in nhiều tiền hơn thì tiền mất giá) thành một &quot;mối quan hệ phức tạp&quot;, chúng nó đã đóng sập cánh cửa tranh luận và tự đặt mình lên một cái bệ cao hơn. Toàn bộ đống jargon đó là một thứ vũ khí kiểm soát nhận thức. Nó không được tạo ra để giải thích. Nó được tạo ra để thống trị.
        </ArticleParagraph>

        <ArticleParagraph className="font-semibold text-foreground pt-3">
          Tiếp theo là hiện thực những gì chúng nó che giấu:
        </ArticleParagraph>

        <ArticleParagraph>
          Vì thiếu hụt ngân sách, áp lực nợ công nên Bộ Tài Chính phải điên cuồng thu thuế bù lại khoản lỗ, mục tiêu là thu vượt 20% dự toán, đặc biệt nhắm vào <strong>thương mại điện tử, kinh doanh online, ăn uống</strong>. Về đầu tư công, thông điệp rất rõ: <em>&quot;Tiêu tiền đi! Tiền có sẵn rồi mà không tiêu được là chết.&quot;</em> Phải giải ngân 100% kế hoạch. Thằng nào làm chậm thì cắt vốn chuyển cho thằng làm nhanh. Mấy dự án hạ tầng giao thông trọng điểm phải chạy hết tốc lực.
        </ArticleParagraph>

        <ArticleParagraph>
          Nhưng đoán xem khi tao đụng chạm vào điểm yếu huyệt thì tụi thầy tu đó sẽ tung ra 4 đòn phòng ngự nào?
        </ArticleParagraph>

        <div className="space-y-4 my-4">
          <ArticleCard variant="default">
            <div className="font-bold text-amber-500 text-sm">1. Đòn &quot;Tầm thường hóa&quot; - &quot;Chuyện này có gì mới đâu?&quot;</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Một thằng &quot;chuyên gia&quot; sẽ nói: <em>&quot;Vâng, đó về cơ bản là cách hoạt động của ngân hàng trung ương hiện đại. Nó chỉ là một bút toán kế toán, không phải &apos;ảo thuật&apos;. Đây là nghiệp vụ kỹ thuật tiêu chuẩn để quản lý cung tiền...&quot;</em> Biến sự phẫn nộ của dân nghèo khi tiền mất giá thành sự ngây thơ: <em>&quot;Mày ồn ào lên chỉ vì mày không có chuyên môn thôi.&quot;</em>
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-blue-500 text-sm">2. Đòn &quot;Cao cả hóa&quot; - &quot;Chúng tôi làm vậy để cứu thế giới!&quot;</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              <em>&quot;Chúng tôi không mở rộng bảng cân đối kế toán để cho vui. Chúng tôi làm vậy để thực hiện nhiệm vụ kép là duy trì toàn dụng lao động và ổn định giá cả, ngăn chặn một cuộc Đại suy thoái thứ hai...&quot;</em> Tự biến mình thành bác sĩ cứu mạng, biến người đặt câu hỏi thành kẻ nhà vô trách nhiệm.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-purple-500 text-sm">3. Đòn &quot;Hù dọa về sự thay thế&quot; - &quot;Vậy mày muốn tất cả sụp đổ à?&quot;</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              <em>&quot;Vậy lựa chọn thay thế là gì? Để cho hệ thống ngân hàng sụp đổ, các doanh nghiệp phá sản hàng loạt trong vòng xoáy giảm phát chết người?&quot;</em> Ngụy biện tạo lựa chọn kép sai lầm (false dichotomy) để đóng sập mọi thảo luận về giải pháp cải tổ gốc rễ.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-rose-500 text-sm">4. Đòn đánh ngầm: &quot;Dán nhãn Âm mưu&quot;</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              <em>&quot;Cách diễn giải này đang đơn giản hóa quá mức một vấn đề phức tạp và có nguy cơ gây hoang mang cho công chúng. Những lý thuyết này thường thiếu bằng chứng định lượng...&quot;</em> Tức là: <em>&quot;Chỉ bọn tao mới có quyền giải thích kinh thánh. Mày là kẻ ngoại đạo, tà giáo.&quot;</em>
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <MermaidDiagram
          title="SƠ ĐỒ: 4 ĐÒN NGỤY BIỆN & MA TRẬN TÂM LÝ CỦA GIỚI KỸ TRỊ"
          description="Cách giới tinh hoa và các 'thầy tu kinh tế' dùng thuật ngữ để dập tắt phản biện của người dân"
          chart={`
graph TD
    Question["Thằng Dân Đen Chất Vấn:<br/>In tiền cứu người giàu và Giá cả tăng gấp rưỡi!"] --> D1["1. Đòn TẦM THƯỜNG HÓA<br/>Đây là nghiệp vụ mở rộng thanh khoản thông thường, ai có chuyên môn đều biết"]
    Question --> D2["2. Đòn CAO CẢ HÓA<br/>Chúng tôi ổn định vĩ mô, kích thích tổng cầu, cứu việc làm cho người nghèo"]
    Question --> D3["3. Đòn HÙ DỌA THAY THẾ<br/>Vậy muốn hệ thống sụp đổ, ngân hàng vỡ nợ, kinh tế rơi vào giảm phát à?"]
    Question --> D4["4. Đòn DÁN NHÃN ÂM MƯU<br/>Lý thuyết thiếu định lượng, gây hoang mang, người ngoài ngành không hiểu được"]

    D1 --> Result["Kết Quả: Khóa Miệng Dân Đen và Hợp Thức Hóa In Tiền"]
    D2 --> Result
    D3 --> Result
    D4 --> Result

    style Question fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
    style D1 fill:#1e293b,stroke:#f59e0b,color:#fde68a
    style D2 fill:#1e293b,stroke:#3b82f6,color:#93c5fd
    style D3 fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style D4 fill:#1e293b,stroke:#f43f5e,color:#fecdd3
    style Result fill:#052e16,stroke:#10b981,stroke-width:2px,color:#a7f3d0
`}
        />

        <ArticleParagraph>
          Mày không bị ngu hay bị điên gì chỉ là cái hệ thống tụi nó thiết kế và vận hành để khiến tụi mày ngừng thắc mắc và hỏi những câu chí mạng. Giới tinh hoa duy trì quyền lực bằng <strong>sự phức tạp và bí ẩn</strong>. Kinh thánh của chúng là những bản báo cáo tài chính dày đặc, ngôn ngữ thiêng là &quot;tái cấu trúc nợ&quot;, &quot;thanh khoản&quot;, và nghi lễ là những cuộc họp kín. <strong>Sự ngu dốt của đám đông chính là bức tường thành vững chắc nhất bảo vệ cho quyền lực của giới tinh hoa.</strong>
        </ArticleParagraph>

        <ArticleParagraph>
          Đối với vấn đề môi trường, chúng đề xuất (hay ném đá dò đường) các biện pháp cưỡng chế chưa từng có như &quot;tạm thời ngừng cung cấp các dịch vụ điện, nước&quot;, &quot;hạ mức xếp hạng tín dụng&quot; đối với những cơ sở gây ô nhiễm nghiêm trọng. Kẻ thực hiện chỉ đạo này là bộ công an trong khi phạm vi đáng ra thuộc Bộ TN&MT.
        </ArticleParagraph>

        <ArticleParagraph>
          Và Thủ đô ra 1 cái mệnh lệnh hành chính không thể nào duy ý chí hơn: <strong>cấm xe máy vào tháng 7/2026</strong>. Đến 2028 cấm nốt Vành Đai 2, hạn chế ô tô và sang năm 2030 mở rộng ra Vành Đai 3. Họ còn nghiên cứu tăng các loại phí với xe xăng để bù khoản thâm hụt ngân sách.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-02.png"
          alt="Biểu đồ phân bổ tín dụng và chính sách môi trường"
          caption="Hình 02: Chỉ thị 20 biến chính sách môi trường thành công cụ điều phối tín dụng khẩn cấp"
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 3: CUI PRODEST? - 4 NHÓM HƯỞNG LỢI                   */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="cui-prodest-4-nhom-loi-ich"
        title="Cui prodest? Ai được lợi từ chính sách này?"
        subtitle="Bóc trần 4 nhóm cá mập đứng sau chia chác miếng bánh ngân sách và cơ chế độc quyền thị trường"
        badge="Lợi ích Sân sau"
        icon={BuildingIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Khi không thấy rõ thằng nhóm chính trị hay thế lực xã hội nào đang đứng sau mấy cái đề xuất hay chính sách nào đó, thì mày luôn phải hỏi: <strong>“Ai là đứa được hưởng lợi?” (Lenin, Báo Pravda số 84, ngày 11/4/1913)</strong>. Không quan trọng ai là kẻ trực tiếp đẩy cái chính sách đó ra đâu, bởi trong thời đại này, bất kỳ thằng nào có tiền cũng thuê được luật sư, nhà báo, nghị sĩ, giáo sư, thậm chí cả cha đạo để lên tiếng hộ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-03.jpg"
          alt="Escape the Grip of Greed and Envy"
          caption="Hình 03: Đạo đức giả của giới kỹ trị — Biến việc giải cứu con nợ thành 'sứ mệnh vĩ mô'"
        />

        <ArticleParagraph>
          Tao thấy tiền ngân sách vốn từ tiền thuế người dân đang chảy vào 4-5 túi chính:
        </ArticleParagraph>

        <div className="space-y-4 my-4">
          <ArticlePillarCard pillarNumber="1" title="Các tập đoàn Xây dựng - Hạ tầng - Bất động sản" badgeColor="amber">
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Đèn xanh cho guồng máy bơm tiền khổng lồ đổ vào các dự án cao tốc, cầu cống, sân bay bởi những gói thầu được chỉ định sẵn nhờ đi đêm với nhau chứ không nhờ năng lực. Giá vật liệu xây dựng (cát, đất, thép) được &quot;bình ổn&quot; để bảo đảm biên lợi nhuận cho các nhà cung cấp lớn có liên kết chặt chẽ.
            </ArticleParagraph>
          </ArticlePillarCard>

          <ArticlePillarCard pillarNumber="2" title="Các tập đoàn Công nghệ và Viễn thông" badgeColor="blue">
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Mỗi lần nghe từ khóa &quot;Chuyển đổi số quốc gia&quot;, &quot;Trung tâm dữ liệu quốc gia&quot;, &quot;Tích hợp VNeID&quot;, &quot;Camera an ninh giám sát&quot; là biết sẽ có dự án hàng ngàn, hàng chục ngàn tỷ VND chảy vào túi các công ty cung cấp phần cứng, phần mềm, lưu trữ đám mây đã được chọn mặt gửi vàng.
            </ArticleParagraph>
          </ArticlePillarCard>

          <ArticlePillarCard pillarNumber="3" title="Các Ngân hàng Thương mại Lớn" badgeColor="purple">
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Bỏ room tín dụng tha hồ bung tiền vào các tập đoàn sân sau ở các lĩnh vực hạ tầng, công nghệ, BĐS nhà ở xã hội. Nhưng tụi nó sợ nợ xấu nên đặt ra điều kiện khó nhằn không cho SME (chiếm 90% nền kinh tế thực) tiếp cận. Đại diện ACB thừa nhận trên CafeF: SME đang chết khát vốn mà chỉ khoảng 17-20% tiếp cận được ngân hàng. Gói bơm tiền 2,5 triệu tỷ đồng sẽ không bao giờ tới được các SME đang thở oxy.
            </ArticleParagraph>
          </ArticlePillarCard>

          <ArticlePillarCard pillarNumber="4" title="Các tập đoàn 'Kinh tế Xanh' và Năng lượng mới (VinFast)" badgeColor="red">
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Mỏ vàng cho các công ty xử lý rác thải, sản xuất xe điện, pin, hạ tầng trạm sạc. Lộ trình cấm xe máy ở Hà Nội là cuộc tái cấu trúc thị trường giao thông hàng tỷ USD, trao lợi thế tuyệt đối cho các nhà sản xuất xe điện và phương tiện &quot;xanh&quot;.
            </ArticleParagraph>
          </ArticlePillarCard>
        </div>

        <MermaidDiagram
          title="SƠ ĐỒ: CUI PRODEST? - MA TRẬN DÒNG TIỀN VÀ 4 NHÓM HƯỞNG LỢI"
          description="Dòng tiền ngân sách và tiền thuế nhân dân bị chuyển giao vào tay các nhóm cá mập thông qua chính sách"
          chart={`
graph TD
    TaxPayer["TIỀN THUẾ VÀ TÀI NGUYÊN QUỐC GIA<br/>Ngân sách nhà nước + Nợ công vay ODA/JETP"] --> Policy["CHÍNH SÁCH CÔNG VÀ CHỈ THỊ 20<br/>Bỏ room tín dụng, Cấm xe máy xăng, Ưu đãi thuế"]
    
    Policy --> G1["1. Bất Động Sản và Hạ Tầng<br/>Chỉ định gói thầu, cứu thanh khoản BĐS"]
    Policy --> G2["2. Công Nghệ Sân Sau Viettel/FPT/VNPT<br/>Camera ANPR 2.100 tỷ, Phần mềm phạt nguội"]
    Policy --> G3["3. Ngân Hàng Thương Mại Sân Sau<br/>Bơm tín dụng cho Chaebol, bóp chết 80% SME"]
    Policy --> G4["4. Xe Điện và Năng Lượng Mới VinFast<br/>Dọn sạch thị trường xe máy, Độc quyền trụ sạc"]

    G1 --> Oligarchs["GIỚI TƯ BẢN THÂN HỮU VÀ QUAN CHỨC THAM NHŨNG CHÍNH SÁCH"]
    G2 --> Oligarchs
    G3 --> Oligarchs
    G4 --> Oligarchs

    style TaxPayer fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
    style Policy fill:#78350f,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style G1 fill:#1e293b,stroke:#f59e0b,color:#fde68a
    style G2 fill:#1e293b,stroke:#3b82f6,color:#93c5fd
    style G3 fill:#1e293b,stroke:#a855f7,color:#e9d5ff
    style G4 fill:#1e293b,stroke:#f43f5e,color:#fecdd3
    style Oligarchs fill:#022c22,stroke:#10b981,stroke-width:2px,color:#a7f3d0
`}
        />

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-04.jpg"
          alt="Forget greenwashing, it's all about green-botching now"
          caption="Hình 04: Từ Greenwashing đến Green-botching — Trò chơi chính sách ép buộc người tiêu dùng"
        />
      </ArticleSection>

      {/* ------------------------------------------------------------ */}
      {/* SECTION 4: GREENWASHING & BẪY ESG                            */}
      {/* ------------------------------------------------------------ */}
      <ArticleSection
        id="greenwashing-va-bay-esg"
        title="Tay chơi lớn nhất không chỉ có VinFast: Mùi Greenwashing nồng nặc và Cartel GFANZ 130 ngàn tỷ USD"
        subtitle="Vũ khí Trái phiếu Xanh ICMA, bẫy xếp hạng tín nhiệm S&P CICERO và Moody's Vigeo Eiris"
        badge="Bẫy Thể chế Toàn cầu"
        icon={GlobeIcon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Có một cái mùi &quot;Greenwashing&quot; cực kỳ nồng nặc ở đây khi họ viện cớ đã ký COP26 và đám Seeder chạy bài bênh vực nhằm đạt mục tiêu cắt giảm 30% lượng khí Metan.
        </ArticleParagraph>

        <ArticleParagraph>
          Cái gọi là &quot;trách nhiệm chung&quot; thực ra để vận hành cỗ máy kiếm tiền khổng lồ là <strong>GFANZ (Glasgow Financial Alliance for Net Zero)</strong>. Đây là liên minh tài chính quy tụ hơn 450 ngân hàng, công ty bảo hiểm, quỹ đầu tư lớn nhất hành tinh như BlackRock, HSBC, Bank of America... quản lý khối tài sản lên tới <strong>130 ngàn tỷ đô la</strong> do Mark Carney và Michael Bloomberg đứng đầu. Chúng nó tham gia vì nhìn thấy cơ hội cho vay, đầu tư và bán các sản phẩm tài chính &quot;xanh&quot;.
        </ArticleParagraph>

        <ArticleParagraph>
          Chúng bán cho mày <strong>Carbon Credits</strong>: đống giấy lộn hợp thức hoá việc xả thải của Big Corp nhờ Điều 6 Thỏa thuận Paris. Một nhà máy ở Đức muốn tiếp tục xả thải chỉ cần mua tín chỉ từ dự án trồng rừng ở Việt Nam. Sổ sách ghi &quot;trung hòa carbon&quot; nhưng thực tế vẫn xả thải như cũ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-05.jpg"
          alt="Knutebuehler on X về sự đạo đức giả của giới tinh hoa"
          caption="Hình 05: Giới tinh hoa bay phi cơ riêng đi họp kêu gọi người dân cắt giảm khí thải"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-2">
          Ai kiếm tiền từ cỗ máy này?
        </ArticleParagraph>

        <ArticleParagraph>
          GFANZ tạo ra sàn giao dịch buôn carbon credit ăn phí giao dịch, phí tư vấn, biến không khí thành hàng hóa đầu cơ. Các công ty kiểm toán Big 4 (Deloitte, PwC, EY, KPMG) nhảy vào xác minh chứng nhận. Shell một mình mua tới gần 15 triệu carbon credit năm 2024 (gấp đôi thằng thứ hai), ExxonMobil, Chevron cũng nằm top. Nhưng <strong>87% trong số đó là hot-air</strong> chẳng đáng tin, không cắt giảm CO2 thực chất và bị coi là &quot;rác tín chỉ&quot;.
        </ArticleParagraph>

        <ArticleParagraph>
          GFANZ đến Việt Nam với gói <strong>JETP trị giá 15,5 tỷ USD</strong> gồm hai phần: 7,75 tỷ USD từ các chính phủ IPG (vay ưu đãi, viện trợ nhỏ giọt làm mồi nhử) và 7,75 tỷ USD từ liên minh GFANZ (tiền có rọ mõm: vay thương mại, đầu tư kiếm lời).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-06.png"
          alt="Greenwashing Cartoons"
          caption="Hình 06: Greenwashing — Tạo ra vấn đề để bán giải pháp tư vấn và chứng chỉ carbon"
        />

        <ArticleParagraph>
          Đằng sau &quot;Green Tech&quot; là gì? Việt Nam không được tự do mua sắm. Chuyên gia tư vấn phương Tây sang &quot;hỗ trợ&quot; viết tiêu chuẩn kỹ thuật có lợi cho công nghệ của Siemens (Đức), Vestas (Đan Mạch), General Electric (Mỹ). Tiền vay từ ngân hàng Pháp quay trở lại túi nhà thầu Pháp — một vòng tròn khép kín. Hợp đồng ép Hà Nội phải &quot;cải cách thể chế&quot;: minh bạch giá điện, mở cửa truyền tải điện cho tư nhân, mở toang thị trường cho thành viên GFANZ.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-07.jpg"
          alt="Trái phiếu xanh và tiêu chuẩn ESG"
          caption="Hình 07: Thước đo ESG được các định chế tài chính phương Tây dùng làm công cụ siết nợ"
        />

        <ArticleParagraph>
          Bỏ nhiệt điện than (nguồn rẻ, ổn định, tự chủ một phần) để chuyển sang năng lượng tái tạo đắt đỏ giúp các nhà sản xuất turbine gió Đức/Đan Mạch và pin mặt trời Trung Quốc hốt bạc. Tuyên bố &quot;chấm dứt xe động cơ đốt trong&quot; mở cửa cho Tesla và xe điện ngoại tràn vào.
        </ArticleParagraph>

        <ArticleParagraph>
          Hai vũ khí tài chính nguy hiểm nhất:
        </ArticleParagraph>

        <div className="space-y-4 my-3">
          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Vũ khí 1: Nguyên tắc Trái phiếu Xanh (GBP của ICMA)</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Quy định tiền vay chỉ được dùng cho dự án xanh định nghĩa trước. Phải thuê CICERO hay Vigeo Eiris xác minh. Nhưng <strong>CICERO đã bị S&P Global thâu tóm năm 2022</strong>, còn <strong>Vigeo Eiris bị Moody’s mua lại năm 2019</strong>. Mô hình &quot;Issuer Pays Model&quot; bắt kẻ đi vay trả tiền cho chính kẻ đánh giá mình — vừa đá bóng vừa thổi còi.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="default">
            <div className="font-bold text-foreground text-sm">Vũ khí 2: Điểm số liên quan ESG (ESG Relevance Scores)</div>
            <ArticleParagraph className="text-xs sm:text-sm text-muted-foreground">
              Fitch có thang điểm 1-5; Moody&apos;s có Credit Impact Score (CIS); S&P có ESG Credit Indicators. Điểm ESG thấp đồng nghĩa bị đánh tụt hạng tín nhiệm quốc gia và chi phí vay vốn tăng vọt. Tháng 1/2024, Fitch Ratings đã phát cảnh báo đe dọa hạ bậc tín nhiệm nợ công của Việt Nam và Philippines vì rủi ro lũ lụt.
            </ArticleParagraph>
          </ArticleCard>
        </div>

        <ArticleImage
          src="/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/fig-08.png"
          alt="Hệ thống chứng chỉ xanh toàn cầu"
          caption="Hình 08: Vòng lặp hoàn hảo — Gây ra biến đổi khí hậu rồi dùng tiêu chuẩn xanh để ép các nước đang phát triển vay nợ mua thiết bị"
        />

        <ArticleParagraph className="font-semibold text-foreground pt-2">
          Tại sao Hà Nội vẫn tham gia?
        </ArticleParagraph>

        <ArticleParagraph>
          Họ cần hàng trăm tỷ USD cho hạ tầng năng lượng đang thiếu hụt (nguyên nhân khiến Intel hủy mở rộng nhà máy chip năm 2023). Các tập đoàn lớn như Apple, Samsung, Nike đều cam kết xanh hóa chuỗi cung ứng; nếu không có năng lượng sạch họ sẽ dời công xưởng đi nước khác. Hiệp định EVFTA cũng ép buộc tuân thủ môi trường.
        </ArticleParagraph>

        <MermaidDiagram
          title="SƠ ĐỒ: BẪY TÍN DỤNG ESG & VÒNG KIM CÔ GFANZ 130 NGÀN TỶ USD"
          description="Cách liên minh tài chính toàn cầu và các tổ chức xếp hạng tín nhiệm ép buộc chính sách lên các nước đang phát triển"
          chart={`
graph TD
    GFANZ["LIÊN MINH TÀI CHÍNH TOÀN CẦU GFANZ 130.000 TỶ USD<br/>BlackRock, HSBC, Citi, Moodys, SP"] -->|1. Ép cam kết Net Zero COP26| JETP["Gói JETP 15.5 Tỷ USD (Vốn vay có rọ mõm)"]
    
    JETP -->|2. Điều kiện bắt buộc| Reform["Cải Cách Thể Chế:<br/>• Mở toang lưới điện truyền tải<br/>• Mua turbine gió Đức/Đan Mạch<br/>• Bỏ nhiệt điện than giá rẻ"]
    
    Rating["Tổ Chức Xếp Hạng Tín Nhiệm (Fitch, Moodys, SP)"] -->|3. Đe dọa hạ bậc ESG Relevance Score| VN_Gov["Chính Phủ và Bộ GTVT / TP. Hà Nội"]
    
    Reform --> VN_Gov
    
    VN_Gov -->|4. Ban hành Chỉ thị 20 và Cấm xe máy VĐ1 2026| Monopoly["Dọn Sạch Thị Trường Cho Xe Điện Thân Hữu<br/>VinFast, Taxi Xanh SM, V-GREEN"]
    
    Monopoly -->|5. Chuyển toàn bộ gánh nặng chi phí| Citizens["Người Dân Lao Động Gánh Hết:<br/>• Giá điện tăng vọt<br/>• Xe đắt + Phí thuê pin cố định<br/>• Phạt nguội tự động qua CCCD/ANPR"]

    style GFANZ fill:#1e293b,stroke:#3b82f6,stroke-width:2px,color:#93c5fd
    style JETP fill:#1e293b,stroke:#10b981,stroke-width:2px,color:#6ee7b7
    style Rating fill:#3b0764,stroke:#c084fc,stroke-width:2px,color:#f5d0fe
    style Reform fill:#1e293b,stroke:#f59e0b,color:#fde68a
    style VN_Gov fill:#78350f,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style Monopoly fill:#022c22,stroke:#10b981,stroke-width:2px,color:#a7f3d0
    style Citizens fill:#450a0a,stroke:#ef4444,stroke-width:2px,color:#fca5a5
`}
        />
      </ArticleSection>
    </div>
  );
}
