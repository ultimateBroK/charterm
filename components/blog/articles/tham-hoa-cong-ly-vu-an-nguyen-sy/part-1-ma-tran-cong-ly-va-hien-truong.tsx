"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function Part1MaTranCongLyVaHienTruong() {
  const [selectedCaseTab, setSelectedCaseTab] = useState<"ly-cuong" | "red-bull" | "chaebol">("ly-cuong");

  return (
    <>
      {/* ========================================================================= */}
      {/* SECTION 1: Lời Nói Đầu & Ma Trận Công Lý */}
      {/* ========================================================================= */}
      <ArticleSection
        id="loi-noi-dau-ma-tran-cong-ly"
        title="Lời Nói Đầu & Ma Trận 'Công Lý' Trong Thể Chế Rule By Law"
        icon={ScaleIcon}
      >
        <ArticleQuote
          quote="Nếu đã muốn bê lên VTV thì phải chụp đủ cả bài, đừng cắt đại 1 đoạn làm mẫu thế lực thù địch, phản động."
          context="Bocchi981 • Tác giả khảo cứu r/VietTalk"
        />

        <ArticleParagraph>
          Người ta nói rằng Nữ thần công lý (<em>Justitia</em>) là một người đàn bà bị mù, cầm chiếc cân để phân định thiện ác, lẽ phải và mang chiếc khăn bịt mắt để không nhìn thấy bị cáo thuộc loại giàu nghèo, sang hèn thế nào nhằm phân xử công bằng.
        </ArticleParagraph>

        <ArticleParagraph>
          Nhưng hãy tự hỏi: <strong>Có chắc chiếc khăn đó không phải là một đạo cụ sân khấu?</strong> Làm sao dám chắc bên dưới lớp vải trắng không phải là một đôi mắt ti hí, tính toán xem bên nào đặt cục vàng nặng hơn để nghiêng cán cân về phía đồng tiền và quyền lực?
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
              Luật pháp đứng trên mọi cá nhân. Dù có cuộc chiến đốt tiền thuê luật sư và truyền thông của các tập đoàn tài phiệt, nhưng nền tư pháp độc lập, báo chí tự do và quyền giám sát của cử tri vẫn duy trì giới hạn răn đe không thể vượt qua.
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
              Luật pháp biến thành công cụ cai trị. Hồ sơ bị ngâm giấm, điều tra viên làm sai lệch chứng cứ, Viện Kiểm sát phê chuẩn theo chỉ đạo, Thẩm phán xử theo <em>Án bỏ túi</em> (Pre-determined verdict) từ Đảng ủy, còn luật sư chỉ biết mớm lời ép nhận tội.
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
              🇨🇳 Vụ Lý Cương (Trung Quốc 2010)
            </Button>
            <Button
              size="sm"
              variant={selectedCaseTab === "red-bull" ? "default" : "outline"}
              onClick={() => setSelectedCaseTab("red-bull")}
              className="text-xs sm:text-sm font-semibold"
            >
              🇹🇭 Vụ Thái tử Red Bull (Thái Lan 2012)
            </Button>
            <Button
              size="sm"
              variant={selectedCaseTab === "chaebol" ? "default" : "outline"}
              onClick={() => setSelectedCaseTab("chaebol")}
              className="text-xs sm:text-sm font-semibold"
            >
              🇰🇷 Cậu ấm Chaebol (Hàn Quốc)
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
                  Vụ &quot;Bố tao là Lý Cương&quot; (2010): Phó GĐ Công an TP Bảo Định phải lên truyền hình khóc lóc xin lỗi và bị cách chức biến khỏi ngành. Thằng con trai bị tống giam 6 năm tù. Bắc Kinh chọn cách trừng trị nghiêm khắc hai cha con để bảo toàn tính chính danh của chế độ trước cơn phẫn nộ của dư luận.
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
                  Vụ Vorayuth Yoovidhya (Gia tộc Red Bull): Lái Ferrari đâm chết cảnh sát năm 2012, dùng tiền ngâm án suốt 8-10 năm và mua chuộc công tố viên làm sai lệch tốc độ. Hậu quả là phong trào <em>#BoycottRedBull</em> bùng nổ, châm ngòi cho các cuộc biểu tình lịch sử của giới trẻ Thái Lan chống lại chính phủ quân sự. Cựu Phó Tổng chưởng lý sau đó phải nhận án tù vì tội làm giả hồ sơ.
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
                  Dù đám luật sư Chaebol có giỏi cỡ nào, trước sự soi xét của phe đối lập và báo chí độc lập, các cậu ấm cô chiêu lái xe say rượu/ma túy gây tai nạn vẫn phải cúi đầu xin lỗi trước ống kính và đi tù giam nghiêm ngặt.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </ArticleCard>
      </ArticleSection>

      {/* ========================================================================= */}
      {/* SECTION 2: Diễn Biến Tai Nạn Ngày 30/5/2025 */}
      {/* ========================================================================= */}
      <ArticleSection
        id="dien-bien-tai-nan-30-5-2025"
        title="Diễn Biến Vụ Tai Nạn Kinh Hoàng Ngày 30/5/2025 Trên Phố Nguyễn Huy Tự"
        icon={CarIcon}
      >
        <ArticleParagraph>
          Đường Nguyễn Huy Tự (quận Hai Bà Trưng, Hà Nội) có chiều dài vỏn vẹn 280m, chiều rộng khoảng 6m. Tuyến đường này thường xuyên bị thu hẹp lòng đường do ô tô đỗ một bên, lòng đường thực tế lưu thông chỉ còn khoảng 3.5m đến 4m.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/cover.jpg"
          alt="Bản đồ khu vực đường Nguyễn Huy Tự"
          caption="Bản đồ khu vực đường Nguyễn Huy Tự, nơi xảy ra vụ tai nạn ngày 30/5/2025"
        />

        <div className="my-6 space-y-4">
          <ArticleCallout variant="danger" title="Thời điểm và cơ chế va chạm lúc 13h10 - 13h15 ngày 30/5/2025">
            <p className="text-sm sm:text-base leading-relaxed">
              Hai bố con ông Đỗ Việt Hùng và con gái Đỗ Ngọc Phương Thùy (Mina, sinh năm 2007) đang di chuyển đúng làn đường trên xe máy Honda SH (BKS 29-D1-567.66). Bất ngờ, chiếc BMW iW3 (BKS 30H-369.09) do Nguyễn Sỹ Cương cầm lái lao sang phần đường ngược chiều với vận tốc ước tính 70-80 km/h, đâm trực diện xe máy rồi găm thẳng vào gốc cây số 55.
            </p>
          </ArticleCallout>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-02.png"
          alt="Hiện trường vụ tai nạn ô tô BMW đâm nát xe máy tại gốc cây số 55"
          caption="Hiện trường thảm khốc tại gốc cây số 55: Chiếc xe BMW biến dạng đầu, xe SH bị quăng xa"
        />

        {/* Phân Tích Giải Phẫu Học & Động Năng Y Khoa */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <HeartPulseIcon className="size-5 text-red-500" />
          Giải Mã Động Năng & Thương Tích Tàn Khốc Của Nạn Nhân
        </h3>

        <ArticleParagraph>
          Trong cơ học va chạm, người ngồi sau xe máy luôn chịu rủi ro lớn nhất: không có điểm tì che chắn, bị khuất tầm nhìn và hấp thụ toàn bộ xung lực tại điểm va chạm đầu tiên (Point of Impact). Cơ thể em Mina bị kẹp trong thế &quot;bánh mì kẹp thịt&quot; giữa đầu xe BMW nặng 2.2 tấn bằng thép đúc và thân cây cổ thụ số 55.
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
              <li><strong>Sốc chấn thương:</strong> Sốc giảm thể tích máu cấp nghiêm trọng</li>
              <li><strong>Chấn thương ngực kín:</strong> Gãy xương sườn 7-11 phải, tràn khí màng phổi phải 2/3</li>
              <li><strong>Tổn thương tạng & chậu:</strong> Vỡ gan độ 3, vỡ khung chậu phức tạp</li>
              <li><strong>Tổn thương tầng sinh môn:</strong> Mức độ đặc biệt nghiêm trọng</li>
              <li><strong>Tổn thương chi:</strong> Cắt cụt 1/3 trên đùi phải ngay tại chỗ; gãy hở xương đùi trái</li>
              <li><strong>Can thiệp:</strong> Phẫu thuật thắt động mạch chậu trong 2 bên, làm hậu môn nhân tạo</li>
            </ul>
          </Card>

          <Card className="p-4 sm:p-5 bg-muted/30 border-blue-500/20">
            <h4 className="font-bold text-sm sm:text-base text-foreground mb-2.5 flex items-center gap-2">
              <ShieldCheckIcon className="size-4.5 text-blue-400" />
              Trạng thái tài xế BMW Nguyễn Sỹ Cương
            </h4>
            <ul className="text-sm space-y-2 text-foreground/85 list-disc pl-5 leading-relaxed">
              <li><strong>Vùng hấp thụ xung lực:</strong> Khung xe BMW tiêu tán động năng an toàn</li>
              <li><strong>Khung cabin UHSS & Boron:</strong> Thép siêu cường bảo vệ khoang lái tuyệt đối</li>
              <li><strong>Hệ thống an toàn:</strong> Túi khí nổ và bộ căng đai khẩn cấp giữ chặt người lái</li>
              <li><strong>Tình trạng thương tích:</strong> <strong>Hoàn toàn lành lặn, không hề hấn gì</strong></li>
              <li><strong>Hành vi sau va chạm:</strong> Tự bước ra khỏi xe sau 14 giây trong bộ quần áo sơ mi sọc caro</li>
            </ul>
          </Card>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-10.png"
          alt="Bệnh án Bệnh viện Quân y 108 của nữ sinh Mina"
          caption="Hồ sơ bệnh án phẫu thuật cấp cứu của em Mina tại Bệnh viện Trung ương Quân đội 108"
        />

        <ArticleParagraph>
          Sau 8 ngày kiên cường chống chọi với những cơn đau buốt tận tủy xương và cơ thể vỡ nát hơn 90%, em Mina đã trút hơi thở cuối cùng vào lúc <strong>22 giờ 07 phút ngày 7 tháng 6 năm 2025</strong> — chỉ cách kỳ thi tốt nghiệp THPT và cánh cổng đại học vỏn vẹn hơn 10 ngày.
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
              <strong>Giây thứ 29-31:</strong> Cương bước xuống xe, chống nạnh dửng dưng nhìn người cha ngất xỉu và đứa con gái đứt lìa chân, không hề hô hoán cấp cứu hay gọi 115.
            </p>
          </div>

          <div className="space-y-2">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-13.png"
              alt="Nguyễn Sỹ Cương quay lại xe tính bài chạy tội"
              caption="Cương quay lưng bước vội về phía cửa xe để bàn mưu tính kế"
            />
            <p className="text-sm text-foreground/80 leading-relaxed">
              <strong>Giây thứ 45:</strong> Cương mở cửa ghế lái để trao đổi khẩn cấp với người bên trong. Đầu óc chỉ tập trung tính bài cứu cái ghế và danh tiếng chính trị.
            </p>
          </div>

          <div className="space-y-2">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-14.png"
              alt="Người phụ nữ mặc áo đen bước ra khỏi ghế phụ BMW"
              caption="Người phụ nữ mặc áo đen, tóc ngắn bước ra từ ghế phụ rồi nhanh chóng rời khỏi hiện trường"
            />
            <p className="text-sm text-foreground/80 leading-relaxed">
              <strong>Người phụ nữ ghế phụ:</strong> Bước xuống xe với túi xách rồi vội vã rời khỏi hiện trường. Chi tiết này bị ỉm hoàn toàn trên báo chí truyền thông.
            </p>
          </div>
        </div>

        <ArticleCallout variant="warning" title="Nghi vấn nhân dạng: Ai là người phụ nữ ngồi ghế phụ?">
          <p className="text-base leading-relaxed mb-2 font-medium">
            Theo phân tích nhân dạng và lịch trình ngoại giao Trung ương, người phụ nữ ngồi ghế phụ có kiểu tóc và vóc dáng trùng khớp với <strong>Lâm Thị Phương Thanh</strong> (khi đó là Phó Chánh Văn phòng Thường trực Trung ương Đảng, nay là Bộ trưởng Bộ VHTT-DL).
          </p>
          <ul className="text-sm sm:text-[15px] space-y-2 list-disc pl-5 text-foreground/80 leading-relaxed">
            <li><strong>Thời điểm 13h15:</strong> Giờ nghỉ trưa kết thúc, các quan chức di chuyển từ nhà riêng/ăn trưa về trụ sở Trung ương Đảng (Ba Đình) cách phố Nguyễn Huy Tự chỉ 10-15 phút ô tô.</li>
            <li><strong>Khoảng cách di chuyển:</strong> Khoảng cách từ hiện trường tới Trụ sở TW Đảng (4.5km), Văn phòng Quốc hội (4.2km), khu biệt thự Hoàng Diệu / Tây Hồ đều nằm trên trục kết nối giao thông thẳng.</li>
            <li><strong>Lịch trình ngoại giao ngày 29-30/5/2025:</strong> Văn phòng TW Đảng đang đón tiếp đoàn đại biểu cấp cao Lào (Thongsalith Mangnomek do Lê Hoài Trung tháp tùng).</li>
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
