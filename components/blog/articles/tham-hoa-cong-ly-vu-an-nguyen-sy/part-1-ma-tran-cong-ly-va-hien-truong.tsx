"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ScaleIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  EyeIcon,
  CarIcon,
  UserXIcon,
  HeartPulseIcon,
  ActivityIcon,
  GlobeIcon,
  FileWarningIcon,
  ArrowRightIcon,
  InfoIcon,
  Maximize2Icon,
  CheckCircle2Icon,
  ClockIcon,
  BuildingIcon,
  UsersIcon,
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

export function Part1MaTranCongLyVaHienTruong() {
  const [selectedCaseTab, setSelectedCaseTab] = useState<"ly-cuong" | "red-bull" | "chaebol">("ly-cuong");

  return (
    <>
      <ArticleSection
        id="loi-noi-dau-ma-tran-cong-ly"
        title="Lời Nói Đầu & Ma Trận 'Công Lý' Trong Thể Chế Rule By Law"
        subtitle="Vụ án nằm ở đâu trong trật tự quyền lực vận hành theo 'rule by law' thay vì 'rule of law'."
        icon={ScaleIcon}
      >
        <ArticleQuote
          quote="Nếu đã muốn bê lên VTV thì phải chụp đủ cả bài, đừng cắt đại 1 đoạn làm mẫu thế lực thù địch, phản động."
          context="Bocchi981, tác giả khảo cứu r/VietTalk"
        />

        <ArticleParagraph>
          Người ta nói Nữ thần công lý (<em>Justitia</em>) là người đàn bà bị mù, tay cầm cân phân định thiện ác. Chiếc khăn bịt mắt giúp bà không thấy bị cáo giàu nghèo hay sang hèn để xử cho công bằng.
        </ArticleParagraph>

        <ArticleParagraph>
          Nhưng hãy tự hỏi: <strong>Có chắc chiếc khăn đó không phải đạo cụ sân khấu?</strong> Ai dám bảo dưới lớp vải trắng không phải đôi mắt ti hí đang cân xem bên nào đặt cục vàng nặng hơn, rồi nghiêng cán cân về phía đồng tiền và quyền lực?
        </ArticleParagraph>

        {/* Ma Trận So Sánh Rule of Law vs Rule by Law */}
        <div className="my-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5 sm:p-6 border-blue-500/30 bg-blue-500/5 dark:bg-blue-950/20 relative overflow-hidden">
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="outline" className="border-blue-500/50 bg-blue-500/10 text-blue-400 font-bold text-xs">
                Pháp quyền (Rule of Law)
              </Badge>
            </div>
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Phương Tây & Nền Dân Chủ</h4>
            <p className="text-sm sm:text-[15px] text-foreground/80 leading-relaxed">
              Luật pháp đứng trên mọi cá nhân. Tài phiệt vẫn có thể đốt tiền thuê luật sư và truyền thông, nhưng tư pháp độc lập, báo chí tự do và quyền giám sát của cử tri giữ nguyên lằn ranh răn đe.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 border-red-500/30 bg-red-500/5 dark:bg-red-950/20 relative overflow-hidden">
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="outline" className="border-red-500/50 bg-red-500/10 text-red-400 font-bold text-xs">
                Pháp trị (Rule by Law)
              </Badge>
            </div>
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Độc Đảng & Vùng Cấm Quyền Lực</h4>
            <p className="text-sm sm:text-[15px] text-foreground/80 leading-relaxed">
              Luật pháp trở thành công cụ cai trị. Cơ quan chức năng ngâm hồ sơ, điều tra viên bẻ cong chứng cứ, Viện Kiểm sát phê chuẩn theo chỉ đạo. Thẩm phán xử theo <em>án bỏ túi</em> từ Đảng ủy, còn luật sư chỉ mớm lời ép nhận tội.
            </p>
          </Card>
        </div>

        {/* 3 Trường Hợp Quốc Tế So Sánh */}
        <ArticleCard variant="default">
          <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-3">
            <div>
              <h4 className="font-bold text-base sm:text-lg text-foreground">So sánh cách hành xử quốc tế khi giới tinh hoa đâm chết người</h4>
              <p className="text-sm text-muted-foreground">Tính chính danh dài hạn vs. Lợi ích phe nhóm ngắn hạn</p>
            </div>
            <Badge variant="outline" className="text-xs font-mono">Đối chiếu Quốc tế</Badge>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            <Button
              size="sm"
              variant={selectedCaseTab === "ly-cuong" ? "default" : "outline"}
              onClick={() => setSelectedCaseTab("ly-cuong")}
              className="text-xs sm:text-sm font-semibold"
            >
              CN: Vụ Lý Cương (Trung Quốc 2010)
            </Button>
            <Button
              size="sm"
              variant={selectedCaseTab === "red-bull" ? "default" : "outline"}
              onClick={() => setSelectedCaseTab("red-bull")}
              className="text-xs sm:text-sm font-semibold"
            >
              TH: Vụ Thái tử Red Bull (Thái Lan 2012)
            </Button>
            <Button
              size="sm"
              variant={selectedCaseTab === "chaebol" ? "default" : "outline"}
              onClick={() => setSelectedCaseTab("chaebol")}
              className="text-xs sm:text-sm font-semibold"
            >
              KR: Cậu ấm Chaebol (Hàn Quốc)
            </Button>
          </div>

          <AnimatePresence mode="wait">
            {selectedCaseTab === "ly-cuong" && (
              <motion.div
                key="ly-cuong"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed"
              >
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <Badge variant="destructive" className="text-xs">Bài học: Thí chốt giữ tính chính danh</Badge>
                </div>
                <p>
                  Vụ &quot;Bố tao là Lý Cương&quot; (2010): Phó GĐ Công an TP Bảo Định phải lên truyền hình khóc lóc xin lỗi rồi bị cách chức khỏi ngành. Con trai ông ta lãnh án 6 năm tù. Bắc Kinh trừng trị thẳng tay cả hai cha con để giữ tính chính danh của chế độ trước cơn giận dư luận.
                </p>
              </motion.div>
            )}

            {selectedCaseTab === "red-bull" && (
              <motion.div
                key="red-bull"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed"
              >
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <Badge variant="destructive" className="text-xs">Bài học: Dùng tiền mua chuộc & Bùng nổ biểu tình</Badge>
                </div>
                <p>
                  Vụ Vorayuth Yoovidhya (gia tộc Red Bull): Năm 2012, cậu ấm này lái Ferrari đâm chết cảnh sát, rồi dùng tiền ngâm án 8-10 năm và mua chuộc công tố viên làm sai lệch tốc độ. Phong trào <em>#BoycottRedBull</em> bùng nổ, châm ngòi cho các cuộc biểu tình lớn của giới trẻ Thái Lan chống chính phủ quân sự. Cựu Phó Tổng chưởng lý sau đó lãnh án tù vì tội làm giả hồ sơ.
                </p>
              </motion.div>
            )}

            {selectedCaseTab === "chaebol" && (
              <motion.div
                key="chaebol"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed"
              >
                <div className="flex items-center gap-2 font-bold text-foreground">
                  <Badge variant="destructive" className="text-xs">Bài học: Tư pháp độc lập & Sức mạnh truyền thông</Badge>
                </div>
                <p>
                  Luật sư Chaebol có giỏi cỡ nào cũng không lấp nổi sự soi xét của phe đối lập và báo chí độc lập. Khi lái xe say rượu hoặc dính ma túy gây tai nạn, các cậu ấm cô chiêu vẫn phải cúi đầu xin lỗi trước ống kính rồi đi tù.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </ArticleCard>
      </ArticleSection>

      <ArticleSection
        id="dien-bien-tai-nan-30-5-2025"
        title="Diễn Biến Vụ Tai Nạn Kinh Hoàng Ngày 30/5/2025 Trên Phố Nguyễn Huy Tự"
        subtitle="Tái dựng hiện trường va chạm trên tuyến phố rộng chưa đầy 4 mét và tình tiết người đi cùng rời khỏi xe."
        icon={CarIcon}
      >
        <ArticleParagraph>
          Đường Nguyễn Huy Tự (quận Hai Bà Trưng, Hà Nội) dài vỏn vẹn 280m, rộng khoảng 6m. Ô tô đỗ kín một bên khiến lòng đường thực tế cho xe chạy chỉ còn 3.5m đến 4m.
        </ArticleParagraph>

        <div className="my-6 space-y-4">
          <ArticleCallout variant="danger" title="Thời điểm và cơ chế va chạm lúc 13h10 - 13h15 ngày 30/5/2025">
            <p className="text-sm sm:text-base leading-relaxed">
              Ông Đỗ Việt Hùng chở con gái Đỗ Ngọc Phương Thùy (Mina, sinh năm 2007) đi đúng làn trên xe máy Honda SH (BKS 29-D1-567.66). Chiếc BMW iW3 (BKS 30H-369.09) do Nguyễn Sỹ Cương cầm lái bất ngờ lao sang làn ngược chiều với tốc độ ước tính 70-80 km/h. Xe đâm trực diện chiếc SH rồi găm thẳng vào gốc cây số 55.
            </p>
          </ArticleCallout>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-02.png"
          alt="Hiện trường vụ tai nạn ô tô BMW đâm nát xe máy tại gốc cây số 55"
          caption="Hiện trường thảm khốc tại gốc cây số 55: Chiếc xe BMW biến dạng đầu, xe SH bị quăng xa"
        />

        {/* Phân tích động năng và thương tích y khoa */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <HeartPulseIcon className="size-5 text-red-500" />
          Động Năng Va Chạm & Thương Tích Của Nạn Nhân
        </h3>

        <ArticleParagraph>
          Trong cơ học va chạm, người ngồi sau xe máy luôn lãnh đủ rủi ro: không có điểm tì, khuất tầm nhìn và chịu toàn bộ xung lực tại điểm va chạm đầu tiên (Point of Impact). Cơ thể em Mina bị ép chặt như nhân bánh mì giữa đầu xe BMW nặng 2.2 tấn bằng thép đúc và thân cây cổ thụ số 55.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-08.png"
          alt="Hình ảnh sơ đồ và hiện trường thương tích"
          caption="Chấn thương đứt lìa chi và tổn thương đa cơ quan ngay tại hiện trường gốc cây số 55"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <Card className="p-4 sm:p-5 bg-muted/30 border-red-500/20">
            <h4 className="font-bold text-sm sm:text-base text-foreground mb-2.5 flex items-center gap-2">
              <ActivityIcon className="size-4.5 text-red-400" />
              Chẩn đoán y khoa Bệnh viện 108 (Mina - 18 tuổi)
            </h4>
            <ul className="text-sm space-y-2 text-foreground/85 list-disc pl-5 leading-relaxed">
              <li>Sốc chấn thương, sốc giảm thể tích máu cấp nghiêm trọng</li>
              <li>Chấn thương ngực kín, gãy xương sườn 7-11 phải, tràn khí màng phổi phải 2/3</li>
              <li>Vỡ gan độ 3 và vỡ khung chậu phức tạp</li>
              <li>Tổn thương tầng sinh môn đặc biệt nghiêm trọng</li>
              <li>Cắt cụt 1/3 trên đùi phải ngay tại chỗ, gãy hở xương đùi trái</li>
              <li>Phải phẫu thuật thắt động mạch chậu trong 2 bên, làm hậu môn nhân tạo</li>
            </ul>
          </Card>

          <Card className="p-4 sm:p-5 bg-muted/30 border-blue-500/20">
            <h4 className="font-bold text-sm sm:text-base text-foreground mb-2.5 flex items-center gap-2">
              <ShieldCheckIcon className="size-4.5 text-blue-400" />
              Trạng thái tài xế BMW Nguyễn Sỹ Cương
            </h4>
            <ul className="text-sm space-y-2 text-foreground/85 list-disc pl-5 leading-relaxed">
              <li>Khung đầu xe BMW có vùng hấp thụ xung lực để tiêu tán động năng</li>
              <li>Khung cabin thép siêu cường UHSS và Boron giữ nguyên khoang lái</li>
              <li>Túi khí bung và bộ căng đai khẩn cấp giữ chặt người ngồi trong</li>
              <li>Tài xế <strong>hoàn toàn lành lặn, không hề hấn gì</strong></li>
              <li>Tự mở cửa bước ra sau 14 giây trong áo sơ mi sọc caro</li>
            </ul>
          </Card>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-10.png"
          alt="Bệnh án Bệnh viện Quân y 108 của nữ sinh Mina"
          caption="Hồ sơ bệnh án phẫu thuật cấp cứu của em Mina tại Bệnh viện Trung ương Quân đội 108"
        />

        <ArticleParagraph>
          Em Mina cầm cự suốt 8 ngày với cơ thể vỡ nát hơn 90%. Đến <strong>22 giờ 07 phút ngày 7 tháng 6 năm 2025</strong>, em trút hơi thở cuối cùng. Kỳ thi tốt nghiệp THPT và cánh cổng đại học lúc đó chỉ còn cách em hơn 10 ngày.
        </ArticleParagraph>

        {/* Thái Độ Của Hung Thủ & Sự Xuất Hiện Của Người Phụ Nữ Ghế Phụ */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <UserXIcon className="size-5 text-amber-500" />
          Hành Vi Dửng Dưng, Người Phụ Nữ Ghế Phụ & Cuộc Đào Tẩu Khỏi Hiện Trường
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <div className="space-y-2">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-12.png"
              alt="Nguyễn Sỹ Cương đứng nhìn hiện trường sau tai nạn"
              caption="Nguyễn Sỹ Cương (khoanh đỏ) chống nạnh, chắp tay sau lưng nhìn nạn nhân nằm bất động"
            />
            <p className="text-sm text-foreground/80 leading-relaxed">
              Ở giây 29-31, Cương bước xuống xe, chống nạnh nhìn người cha ngất xỉu và cô bé đứt lìa chân. Ông ta không hô hoán cấp cứu, cũng chẳng gọi 115.
            </p>
          </div>

          <div className="space-y-2">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-13.png"
              alt="Nguyễn Sỹ Cương quay lại xe tính bài chạy tội"
              caption="Cương quay lưng bước vội về phía cửa xe để bàn mưu tính kế"
            />
            <p className="text-sm text-foreground/80 leading-relaxed">
              Đến giây 45, Cương mở cửa ghế lái trao đổi gấp với người bên trong. Đầu óc ông ta lúc đó dồn vào chuyện cứu cái ghế và danh tiếng chính trị.
            </p>
          </div>

          <div className="space-y-2">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-14.png"
              alt="Người phụ nữ mặc áo đen bước ra khỏi ghế phụ BMW"
              caption="Người phụ nữ mặc áo đen, tóc ngắn bước ra từ ghế phụ rồi nhanh chóng rời khỏi hiện trường"
            />
            <p className="text-sm text-foreground/80 leading-relaxed">
              Từ ghế phụ, một người phụ nữ cầm túi xách bước ra rồi vội vã rời đi. Báo chí trong nước ỉm nhẹm chi tiết này.
            </p>
          </div>
        </div>

        <ArticleCallout variant="warning" title="Nghi vấn nhân dạng: Ai là người phụ nữ ngồi ghế phụ?">
          <p className="text-base leading-relaxed mb-2 font-medium">
            Theo phân tích nhân dạng và lịch trình ngoại giao Trung ương, người phụ nữ ngồi ghế phụ có kiểu tóc và vóc dáng trùng khớp với <strong>Lâm Thị Phương Thanh</strong> (khi đó là Phó Chánh Văn phòng Thường trực Trung ương Đảng, nay là Bộ trưởng Bộ VHTT-DL).
          </p>
          <ul className="text-sm sm:text-[15px] space-y-2 list-disc pl-5 text-foreground/80 leading-relaxed">
            <li>Lúc 13h15 là cuối giờ nghỉ trưa, các quan chức từ nhà riêng hoặc quán ăn quay về trụ sở Trung ương Đảng (Ba Đình), cách phố Nguyễn Huy Tự chỉ 10-15 phút ô tô.</li>
            <li>Từ hiện trường đi tới Trụ sở TW Đảng (4.5km), Văn phòng Quốc hội (4.2km), hay khu biệt thự Hoàng Diệu / Tây Hồ đều nối thẳng một trục giao thông.</li>
            <li>Ngày 29-30/5/2025, Văn phòng TW Đảng đón tiếp đoàn đại biểu cấp cao Lào (Thongsalith Mangnomek do Lê Hoài Trung tháp tùng).</li>
          </ul>
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-15.png"
          alt="Thông tin bà Lâm Thị Phương Thanh nhận chức"
          caption="Hình ảnh bà Lâm Thị Phương Thanh với mái tóc ngắn tương đồng tại buổi lễ trao quyết định"
        />
      </ArticleSection>
    </>
  );
}
