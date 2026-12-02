"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  RadioIcon,
  GlobeIcon,
  TrendingDownIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  GavelIcon,
  FileTextIcon,
  AlertTriangleIcon,
  ScaleIcon,
  EyeIcon,
  BuildingIcon,
  HelpCircleIcon,
  CoinsIcon,
  CompassIcon,
  AwardIcon,
  TvIcon,
  SwordsIcon,
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
} from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { cn } from "@/lib/utils";

export function Part5PhongSuVtv1PhanUngQuocTeVaDuBao() {
  const [selectedScenario, setSelectedScenario] = useState<"scenario-1" | "scenario-2">("scenario-1");

  return (
    <>
      {/* ========================================================================= */}
      {/* SECTION 9: Bản Tin Thời Sự VTV1 & Sự Bóp Méo Pháp Lý */}
      {/* ========================================================================= */}
      <ArticleSection
        id="phong-su-vtv1-man-kich-tay-trang"
        title="Bản Tin Thời Sự VTV1 19h30 Ngày 17/8/2026: Vở Kịch Tẩy Trắng Phản Tác Dụng"
        subtitle="Giải phẫu bản tin truyền hình công bố đơn bãi nại sau 444 ngày im lặng và phản ứng ngược từ dư luận."
        icon={TvIcon}
      >
        <ArticleParagraph>
          Sau 444 ngày im lặng tuyệt đối, tối ngày 17/8/2026, Bản tin Thời sự 19h30 trên sóng VTV1 đã phát sóng một phóng sự dài 6 phút nhằm &quot;minh bạch hóa vụ việc&quot; nhưng thực chất là một màn kịch tẩy trắng vụng về, làm bùng lên làn sóng phẫn nộ dữ dội hơn gấp bội.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-42.jpg"
          alt="Hình ảnh phóng sự thời sự VTV1 ngày 17/8/2026"
          caption="Phóng sự VTV1 19h30 ngày 17/8/2026 công khai thừa nhận đối tượng N.S.C chính là Nguyễn Sỹ Cương"
        />

        {/* Vở Kịch 4 Bên Trên Sóng Truyền Hình Quốc Gia */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <GavelIcon className="size-5 text-red-500" />
          Vở Kịch 4 Bên & Lập Luận &quot;Đền Tiền Là Trắng Án&quot; Phi Lý
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-6">
          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">1. Cơ quan Điều tra</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Đại tá Nguyễn Đức Long</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Phó GĐ Công an Hà Nội: Tuyên bố cồn bằng 0, Cương &quot;đủ điều kiện miễn trách nhiệm hình sự&quot;.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">2. Viện Kiểm sát</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Ngô Hồng Sơn</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Phó Viện trưởng VKSND TP Hà Nội: Gật đầu đồng thuận, từ bỏ vai trò kiểm sát tư pháp độc lập.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">3. Luật sư Bào chữa</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Nguyễn Hồng Bách</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Cty Luật Hồng Bách: Nói vòng vo &quot;theo quy định pháp luật&quot; vì không dám bịa ra điều luật miễn tố.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">4. Truyền thông Nhà nước</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">BTV Khánh Trang - Tuấn Dương</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Đến nhà người cha quay góc lưng, ép phát biểu &quot;đồng thuận với kết luận công an&quot;.</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-43.jpg"
            alt="Đại tá Nguyễn Đức Long và các chức sắc phát biểu trên VTV"
            caption="Đại tá Nguyễn Đức Long phát biểu tuyên bố miễn trách nhiệm hình sự cho hung thủ"
          />

          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-44.jpg"
            alt="Thiếu tướng Nguyễn Quốc Toản phát biểu chụp mũ thế lực thù địch"
            caption="Thiếu tướng Nguyễn Quốc Toản: Chụp mũ đòi hỏi công lý của Gen Z là 'thế lực thù địch kích động'"
          />
        </div>

        <ArticleCallout variant="danger" title="Bản chất pháp lý: Không thể miễn truy cứu TNHS theo Điều 29 BLHS!">
          <ul className="text-sm sm:text-[15px] space-y-2.5 list-disc pl-5 leading-relaxed text-foreground/85">
            <li><strong>Án khởi tố không theo yêu cầu bị hại:</strong> Theo Điều 155 BLTTHS 2015, tội phạm giao thông gây hậu quả làm chết người (Khoản 1 hoặc Khoản 2 Điều 260 BLHS) bắt buộc phải khởi tố và xét xử công khai, không phụ thuộc vào đơn bãi nại của gia đình nạn nhân.</li>
            <li><strong>Tiền bồi thường chỉ là tình tiết giảm nhẹ:</strong> Việc bồi thường dân sự chỉ có giá trị khi Tòa án lượng hình (Điều 51 BLHS), hoàn toàn không thể làm căn cứ để cơ quan công an tự ý &quot;tha bổng&quot; trắng án trước khi xét xử.</li>
            <li><strong>Sự đảo ngược quy trình tố tụng:</strong> Công an tự cho mình quyền của Thẩm phán và Viện Kiểm sát, tạo tiền lệ nguy hiểm rằng <em>&quot;Cứ có tiền và quan hệ là đâm chết người xong đền tiền là xong&quot;</em>.</li>
          </ul>
        </ArticleCallout>
      </ArticleSection>

      {/* ========================================================================= */}
      {/* SECTION 10: Phản Ứng Quốc Tế & Rủi Ro Ngoại Giao Kinh Tế */}
      {/* ========================================================================= */}
      <ArticleSection
        id="phan-ung-quoc-te-kinh-te-fdi"
        title="Làn Sóng Báo Chí Quốc Tế & Cú Đòn Giáng Vào Niềm Tin FDI"
        subtitle="Tín hiệu rủi ro pháp quyền khi các hãng tin và giới đầu tư nước ngoài quan sát cách vận hành của hệ thống tư pháp."
        icon={GlobeIcon}
      >
        <ArticleParagraph>
          Việc VTV tự tay thừa nhận đối tượng N.S.C chính là cựu Đại biểu Quốc hội Nguyễn Sỹ Cương đã vô tình cung cấp nguồn tin chính thống có thể trích dẫn cho các hãng thông tấn hàng đầu thế giới.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-45.jpg"
          alt="Báo chí quốc tế Reuters, AFP, NYT đưa tin về vụ án và Cây Công Lý"
          caption="Hàng loạt hãng thông tấn quốc tế (Reuters, AFP, New York Times, Bloomberg, CNA, Straits Times) đồng loạt đưa tin"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
          <Card className="p-5 sm:p-6 bg-muted/40 border-amber-500/30">
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-2 flex items-center gap-2">
              <ShieldAlertIcon className="size-4.5 text-amber-500" />
              Nguy cơ trừng phạt thương mại Mục 301 (USTR)
            </h4>
            <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
              Chính quyền Mỹ có thể sử dụng việc can thiệp kiểm duyệt internet và ép buộc Meta xóa bài như bằng chứng vi phạm Mục 301, đe dọa áp thuế 25-30% lên hàng dệt may và linh kiện điện tử Việt Nam; đồng thời tiếp tục từ chối công nhận quy chế kinh tế thị trường.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 bg-muted/40 border-red-500/30">
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-2 flex items-center gap-2">
              <TrendingDownIcon className="size-4.5 text-red-500" />
              Sự thoái vốn của dòng vốn FDI chất lượng cao
            </h4>
            <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
              Các nhà đầu tư quốc tế từ chối đổ vốn vào một môi trường pháp lý nơi luật pháp bị bẻ cong theo độ dày của ví tiền và vai vế chính trị, chuyển hướng dòng vốn sang Malaysia, Indonesia và Ấn Độ.
            </p>
          </Card>
        </div>
      </ArticleSection>

      {/* ========================================================================= */}
      {/* SECTION 11: Dự Báo 2 Kịch Bản & Kết Luận Khảo Cứu */}
      {/* ========================================================================= */}
      <ArticleSection
        id="du-bao-ket-luan-hai-kich-ban"
        title="Dự Báo Tương Lai: 2 Kịch Bản Chính Trị & Sự Sụp Đổ Của Niềm Tin Thể Chế"
        subtitle="Hai ngã rẽ xử lý khủng hoảng tính chính danh và bài học dài hạn cho kỷ cương pháp lý."
        icon={ScaleIcon}
      >
        <div className="flex flex-wrap gap-2 my-6">
          <Button
            size="sm"
            variant={selectedScenario === "scenario-1" ? "default" : "outline"}
            onClick={() => setSelectedScenario("scenario-1")}
            className="text-xs sm:text-sm font-semibold"
          >
            <ShieldCheckIcon className="size-3.5" />
            <span>Kịch bản 1: Hạ cánh an toàn &amp; Im lặng đồng lõa</span>
          </Button>
          <Button
            size="sm"
            variant={selectedScenario === "scenario-2" ? "default" : "outline"}
            onClick={() => setSelectedScenario("scenario-2")}
            className="text-xs sm:text-sm font-semibold"
          >
            <SwordsIcon className="size-3.5" />
            <span>Kịch bản 2: Đốt lò thanh trừng phe phái</span>
          </Button>
        </div>

        <AnimatePresence mode="wait">
          {selectedScenario === "scenario-1" && (
            <motion.div
              key="scenario-1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-3"
            >
              <Card className="p-5 sm:p-6 bg-muted/40 border-blue-500/30">
                <Badge variant="outline" className="border-blue-500/50 text-blue-400 mb-2.5 font-bold text-xs">
                  Khả năng xảy ra: Cao (70%)
                </Badge>
                <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Bảo toàn vây cánh & Chờ dư luận lắng xuống</h4>
                <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed mb-3">
                  Bà Thanh tiếp tục giữ ghế Bộ trưởng vì nắm giữ quá nhiều bí mật nhạy cảm trong thời gian công tác tại Lạng Sơn, Ban Tuyên giáo và Văn phòng Trung ương Đảng. Bộ máy sẽ tung ra các drama showbiz lớn khác để thu hút sự chú ý của đám đông, chôn vùi Gốc cây 55 vào quên lãng.
                </p>
                <p className="text-sm text-amber-500 font-medium">
                  → Cái giá phải trả: Mất sạch tính chính danh và niềm tin của toàn bộ thế hệ trẻ vào pháp luật!
                </p>
              </Card>
            </motion.div>
          )}

          {selectedScenario === "scenario-2" && (
            <motion.div
              key="scenario-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-3"
            >
              <Card className="p-5 sm:p-6 bg-muted/40 border-red-500/30">
                <Badge variant="outline" className="border-red-500/50 text-red-400 mb-2.5 font-bold text-xs">
                  Khả năng xảy ra: Trung bình (30%)
                </Badge>
                <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Thanh trừng theo quy trình &quot;Đốt lò&quot;</h4>
                <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed mb-3">
                  Nếu các phe đối lập trong Đảng quyết tâm tấn công, quy trình thanh trừng sẽ đi từ việc khui lại sai phạm đất đai và kinh tế cửa khẩu thời bà Thanh làm Bí thư Tỉnh ủy Lạng Sơn (2017–2021). Sau đó là cắt giảm thời lượng xuất hiện trên Báo Nhân dân và ép viết đơn &quot;xin thôi chức vụ vì lý do sức khỏe&quot;.
                </p>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="my-8">
          <ArticleQuote
            quote="Hãy để các giai cấp thống trị run sợ trước một cuộc cách mạng cộng sản. Giai cấp vô sản không có gì để mất ngoài xiềng xích của mình. Họ có cả một thế giới để giành lấy."
            context="Karl Marx • Tuyên ngôn của Đảng Cộng sản (1848)"
          />
        </div>

        <ArticleParagraph>
          Thể chế công an trị có thể thắng trong một ván cờ chính trị ngắn hạn để giữ lấy chiếc ghế Bộ trưởng, nhưng đã vĩnh viễn đánh mất niềm tin của một thế hệ không còn gì để mất. Khi người trẻ lựa chọn <strong>&quot;Nằm thẳng&quot; và từ chối tái sinh</strong>, mọi xiềng xích bóc lột của chế độ sẽ tự động biến thành tro bụi của lịch sử.
        </ArticleParagraph>
      </ArticleSection>
    </>
  );
}
