"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BanIcon,
  BookmarkIcon,
  ClockIcon,
  CpuIcon,
  FileTextIcon,
  FileXIcon,
  FlameIcon,
  FlaskConicalIcon,
  GaugeIcon,
  Globe2Icon,
  PaletteIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SwordsIcon,
  TrendingDownIcon,
  XCircleIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleImage,
} from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";

export function ThamHoaRuleCompareGrid() {
  return (
    <div className="my-6 grid grid-cols-1 md:grid-cols-2 gap-4">
      <Card className="p-5 sm:p-6 border-blue-500/30 bg-blue-500/5 dark:bg-blue-950/20 relative overflow-hidden">
        <div className="flex items-center gap-2 mb-3">
          <Badge variant="outline" className="border-blue-500/50 bg-blue-500/10 text-blue-400 font-bold text-xs">
            Pháp quyền (Rule of Law)
          </Badge>
        </div>
        <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Phương Tây &amp; Nền Dân Chủ</h4>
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
        <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Độc Đảng &amp; Vùng Cấm Quyền Lực</h4>
        <p className="text-sm sm:text-[15px] text-foreground/80 leading-relaxed">
          Luật pháp trở thành công cụ cai trị. Cơ quan chức năng ngâm hồ sơ, điều tra viên bẻ cong chứng cứ, Viện Kiểm sát phê chuẩn theo chỉ đạo. Thẩm phán xử theo <em>án bỏ túi</em> từ Đảng ủy, còn luật sư chỉ mớm lời ép nhận tội.
        </p>
      </Card>
    </div>
  );
}

export function ThamHoaInternationalCases() {
  const [selectedCaseTab, setSelectedCaseTab] = useState<"ly-cuong" | "red-bull" | "chaebol">("ly-cuong");

  return (
    <ArticleCard variant="default">
      <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-3">
        <div>
          <h4 className="font-bold text-base sm:text-lg text-foreground">So sánh cách hành xử quốc tế khi giới tinh hoa đâm chết người</h4>
          <p className="text-sm text-muted-foreground">Tính chính danh dài hạn vs. Lợi ích phe nhóm ngắn hạn</p>
        </div>
        <Badge variant="outline" className="text-xs font-mono">Đối chiếu Quốc tế</Badge>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        <Button size="sm" variant={selectedCaseTab === "ly-cuong" ? "default" : "outline"} onClick={() => setSelectedCaseTab("ly-cuong")} className="text-xs sm:text-sm font-semibold">
          CN: Vụ Lý Cương (Trung Quốc 2010)
        </Button>
        <Button size="sm" variant={selectedCaseTab === "red-bull" ? "default" : "outline"} onClick={() => setSelectedCaseTab("red-bull")} className="text-xs sm:text-sm font-semibold">
          TH: Vụ Thái tử Red Bull (Thái Lan 2012)
        </Button>
        <Button size="sm" variant={selectedCaseTab === "chaebol" ? "default" : "outline"} onClick={() => setSelectedCaseTab("chaebol")} className="text-xs sm:text-sm font-semibold">
          KR: Cậu ấm Chaebol (Hàn Quốc)
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {selectedCaseTab === "ly-cuong" && (
          <motion.div key="ly-cuong" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <Badge variant="destructive" className="text-xs">Bài học: Thí chốt giữ tính chính danh</Badge>
            </div>
            <p>
              Vụ &quot;Bố tao là Lý Cương&quot; (2010): Phó GĐ Công an TP Bảo Định phải lên truyền hình khóc lóc xin lỗi rồi bị cách chức khỏi ngành. Con trai ông ta lãnh án 6 năm tù. Bắc Kinh trừng trị thẳng tay cả hai cha con để giữ tính chính danh của chế độ trước cơn giận dư luận.
            </p>
          </motion.div>
        )}
        {selectedCaseTab === "red-bull" && (
          <motion.div key="red-bull" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <Badge variant="destructive" className="text-xs">Bài học: Dùng tiền mua chuộc &amp; Bùng nổ biểu tình</Badge>
            </div>
            <p>
              Vụ Vorayuth Yoovidhya (gia tộc Red Bull): Năm 2012, cậu ấm này lái Ferrari đâm chết cảnh sát, rồi dùng tiền ngâm án 8-10 năm và mua chuộc công tố viên làm sai lệch tốc độ. Phong trào <em>#BoycottRedBull</em> bùng nổ, châm ngòi cho các cuộc biểu tình lớn của giới trẻ Thái Lan chống chính phủ quân sự. Cựu Phó Tổng chưởng lý sau đó lãnh án tù vì tội làm giả hồ sơ.
            </p>
          </motion.div>
        )}
        {selectedCaseTab === "chaebol" && (
          <motion.div key="chaebol" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="space-y-2.5 text-[15px] sm:text-[16px] text-foreground/85 bg-muted/40 p-4 sm:p-5 rounded-xl border border-border leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <Badge variant="destructive" className="text-xs">Bài học: Tư pháp độc lập &amp; Sức mạnh truyền thông</Badge>
            </div>
            <p>
              Luật sư Chaebol có giỏi cỡ nào cũng không lấp nổi sự soi xét của phe đối lập và báo chí độc lập. Khi lái xe say rượu hoặc dính ma túy gây tai nạn, các cậu ấm cô chiêu vẫn phải cúi đầu xin lỗi trước ống kính rồi đi tù.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </ArticleCard>
  );
}

export function ThamHoaInjuryCompareGrid() {
  return (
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
  );
}

export function ThamHoaSceneEvidenceGrid() {
  return (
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
  );
}

export function ThamHoaInvestigationTabs() {
  const [activeTab, setActiveTab] = useState<"speed" | "alcohol" | "errors" | "procedure">("speed");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 my-6">
        <Button size="sm" variant={activeTab === "speed" ? "default" : "outline"} onClick={() => setActiveTab("speed")} className="text-xs sm:text-sm font-semibold">
          <GaugeIcon className="size-3.5" /><span>Điểm bất thường về vận tốc 70-80 km/h</span>
        </Button>
        <Button size="sm" variant={activeTab === "alcohol" ? "default" : "outline"} onClick={() => setActiveTab("alcohol")} className="text-xs sm:text-sm font-semibold">
          <FlaskConicalIcon className="size-3.5" /><span>Màn kịch nồng độ cồn 0.000</span>
        </Button>
        <Button size="sm" variant={activeTab === "errors" ? "default" : "outline"} onClick={() => setActiveTab("errors")} className="text-xs sm:text-sm font-semibold">
          <FileTextIcon className="size-3.5" /><span>Biên bản chắp vá &amp; lỗi ngớ ngẩn</span>
        </Button>
        <Button size="sm" variant={activeTab === "procedure" ? "default" : "outline"} onClick={() => setActiveTab("procedure")} className="text-xs sm:text-sm font-semibold">
          <ClockIcon className="size-3.5" /><span>Vi phạm thời hạn tố tụng Đ172</span>
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "speed" && (
          <motion.div key="speed" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <ArticleCallout variant="warning" title="Tâm lý học hành vi: Không vết phanh trong ngõ 280m">
              <p className="text-base leading-relaxed mb-2 font-medium">
                Phố Nguyễn Huy Tự dài 280m, lòng đường xe chạy thực tế chỉ 3.5m - 4m. Chiếc BMW iW3 (tính cả 2 gương chiếu hậu) đã rộng 2.14m, chừa đúng 1.86m để hai xe tránh nhau. Tốc độ an toàn ở đây chỉ khoảng 20-30 km/h.
              </p>
              <p className="text-[15px] sm:text-[16px] leading-relaxed text-foreground/85">
                Để hất văng người cha hàng mét, nghiền nát chân nữ sinh và làm biến dạng đầu xe thép đúc, tốc độ va chạm phải đạt tối thiểu <strong>70-80 km/h</strong>. Tài xế tỉnh táo, cầm lái lâu năm gặp xe ngược chiều sẽ đạp phanh và đánh lái theo phản xạ. Chiếc BMW này lại lao thẳng, không để lại vết phanh cháy đường. Khả năng cao là tài xế hoảng loạn ghim chân ga, hoặc mất kiểm soát do chất kích thích.
              </p>
            </ArticleCallout>
          </motion.div>
        )}
        {activeTab === "alcohol" && (
          <motion.div key="alcohol" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <ArticleImage src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-17.png" alt="Biên bản kiểm tra nồng độ cồn" caption="Phiếu kết quả nồng độ cồn mập mờ được sử dụng làm bằng chứng tẩy trắng" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 bg-muted/40 border-amber-500/30">
                <h4 className="font-bold text-base text-foreground mb-2.5 flex items-center gap-2">
                  <AlertTriangleIcon className="size-4.5 text-amber-500" />Vi phạm Quyết định 933-QĐ/BYT
                </h4>
                <ul className="text-sm sm:text-[15px] space-y-2.5 text-foreground/85 list-disc pl-5 leading-relaxed">
                  <li>Quy định Bộ Y tế yêu cầu chuyển mẫu máu tới cơ sở y tế gần nhất trong vòng <strong>30 phút</strong>.</li>
                  <li>Tai nạn xảy ra ngày 30/5, nhưng đến <strong>ngày 31/5 công an mới bàn giao mẫu</strong> (trễ hơn 24 tiếng).</li>
                  <li>Đến <strong>4/6/2025 mới có kết quả</strong> (4-5 ngày sau, trong khi xét nghiệm sắc ký khí chỉ tốn 30 phút đến 2 tiếng).</li>
                  <li>Độ trễ 24-36 tiếng vừa đủ để gan đào thải sạch ethanol trong máu về mức 0.</li>
                </ul>
              </Card>
              <Card className="p-5 bg-muted/40 border-purple-500/30">
                <h4 className="font-bold text-base text-foreground mb-2.5 flex items-center gap-2">
                  <CpuIcon className="size-4.5 text-purple-400" />Vấn đề cồn nội sinh tự nhiên
                </h4>
                <ul className="text-sm sm:text-[15px] space-y-2.5 text-foreground/85 list-disc pl-5 leading-relaxed">
                  <li>Cơ thể người luôn có lượng cồn nội sinh do lên men đường tiêu hóa, dao động từ <strong>0.01 đến 0.03 mg/100ml</strong> (0.1 - 0.3 mmol/L).</li>
                  <li>Máy xét nghiệm sinh hóa máu bệnh viện không hiện số <code className="px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 font-mono font-bold text-foreground text-xs sm:text-sm">0.000</code> tròn trĩnh, mà ghi <em>&quot;Âm tính&quot; (Negative)</em> dưới ngưỡng cut-off.</li>
                  <li>VTV lại chiếu phiếu đo hơi thở không rõ ngày giờ với con số <code className="px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 font-mono font-bold text-foreground text-xs sm:text-sm">0.000</code> để qua mặt người xem thiếu chuyên môn.</li>
                </ul>
              </Card>
            </div>
          </motion.div>
        )}
        {activeTab === "errors" && (
          <motion.div key="errors" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <ArticleImage src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-19.png" alt="Văn bản biên bản nhiều lỗi sai chính tả và hành chính" caption="Văn bản hành chính nghiệp dư: Đầy lỗi gõ chữ, sai đơn vị hành chính và tên hung thủ" />
            <Card className="p-5 bg-muted/40 border-red-500/30">
              <h4 className="font-bold text-base text-foreground mb-3 flex items-center gap-2">
                <FileXIcon className="size-4.5 text-red-400" />Danh sách lỗi sai nghiêm trọng trong văn bản điều tra
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm text-foreground/85">
                <div className="p-3.5 rounded-lg bg-card border border-border">
                  <span className="font-bold text-foreground block mb-1 text-[15px]">1. Lỗi chính tả cơ bản</span>
                  Gõ sai từ <em>&quot;giao thông&quot;</em> thành <em>&quot;giao thong&quot;</em>; viết <em>&quot;dân tộc: kinh&quot;</em> (không viết hoa).
                </div>
                <div className="p-3.5 rounded-lg bg-card border border-border">
                  <span className="font-bold text-foreground block mb-1 text-[15px]">2. Sai tên thiết bị đo</span>
                  Viết sai tên máy đo đắt tiền từ <em>&quot;AlcoSense PRODIGY II&quot;</em> thành <em>&quot;AloSense&quot;</em>.
                </div>
                <div className="p-3.5 rounded-lg bg-card border border-border">
                  <span className="font-bold text-foreground block mb-1 text-[15px]">3. Sai lệch đơn vị hành chính</span>
                  Đơn bãi nại ghi <em>&quot;phường Hai Bà Trưng&quot;</em>, đơn vị chỉ được thành lập sau ngày sáp nhập 1/7/2025! VTV sau đó phải bôi mờ chi tiết này.
                </div>
                <div className="p-3.5 rounded-lg bg-card border border-border">
                  <span className="font-bold text-foreground block mb-1 text-[15px]">4. Sai tên đối tượng pháp lý</span>
                  Ghi tên <em>&quot;Nguyễn Sĩ Cương&quot;</em> (chữ i ngắn thay vì y dài) và thiếu số CCCD, biến đối tượng thành một người hoàn toàn khác trên mặt pháp lý.
                </div>
              </div>
            </Card>
          </motion.div>
        )}
        {activeTab === "procedure" && (
          <motion.div key="procedure" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <ArticleCallout variant="danger" title="Vi phạm nghiêm trọng Điều 172 Bộ luật Tố tụng Hình sự 2015">
              <p className="text-base leading-relaxed mb-2 font-medium">
                Theo Điều 172 BLTTHS 2015, thời hạn điều tra đối với tội phạm ít nghiêm trọng là tối đa <strong>02 tháng</strong>, vụ án phức tạp gia hạn không quá <strong>04 tháng</strong>. Như vậy, hạn chót theo luật định để cơ quan điều tra ra quyết định khởi tố hoặc đình chỉ vụ án là <strong>ngày 30/9/2025</strong>.
              </p>
              <p className="text-[15px] sm:text-[16px] leading-relaxed text-foreground/85">
                Trên thực tế, Công an TP Hà Nội và Viện Kiểm sát đã <strong>ngâm hồ sơ suốt 14+ tháng (hơn 444 ngày)</strong> mà không ra thông báo công khai hay quyết định tạm đình chỉ nào cho các bên liên quan. Cách làm này vi phạm nghiêm trọng trình tự tố tụng hình sự.
              </p>
            </ArticleCallout>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ThamHoaDigitalResistanceCard() {
  return (
    <ArticleCard variant="default">
      <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-3">
        <div>
          <h4 className="font-bold text-base sm:text-lg text-foreground">Nghệ thuật phản kháng phi tập trung của Gen Z: Vô hiệu hóa bẫy an ninh</h4>
          <p className="text-sm text-muted-foreground">Khi lòng trắc ẩn chiến thắng bộ máy tuyên truyền và bạo lực</p>
        </div>
        <Badge variant="outline" className="text-xs font-mono">Kháng cự số</Badge>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm text-foreground/85 my-2">
        <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
          <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
            <BookmarkIcon className="size-4 text-primary shrink-0" /><span>Nơ trắng trên cặp sách</span>
          </span>
          Học sinh và sinh viên rủ nhau thắt nơ trắng hoặc đen lên balo tưởng nhớ em Mina. Công an khó lòng lục soát hàng triệu chiếc cặp trên đường phố.
        </div>
        <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
          <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
            <Globe2Icon className="size-4 text-info shrink-0" /><span>Di tích kỹ thuật số &amp; VPN</span>
          </span>
          Họ dựng website thắp nến số, dịch hồ sơ vụ án sang 5 thứ tiếng (Anh, Trung, Nhật, Hàn) rồi rải lên X, Reddit, VOZ và Internet Archive.
        </div>
        <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
          <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
            <BanIcon className="size-4 text-destructive shrink-0" /><span>Né bẫy kích động biểu tình</span>
          </span>
          Họ bỏ qua các bài viết nặc danh xúi giục xuống đường gây rối, khiến xe thùng và dùi cui của lực lượng an ninh không có đất dùng.
        </div>
        <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
          <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
            <PaletteIcon className="size-4 text-warning shrink-0" /><span>Tranh vẽ &amp; Meme châm biếm</span>
          </span>
          Hàng ngàn bức vẽ (như loạt minh họa của heominiu) và thơ châm biếm lan rộng khắp mạng, dập cách nào cũng không hết.
        </div>
      </div>
      <div className="mt-4">
        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-31.png"
          alt="Tranh vẽ tưởng niệm em Mina của heominiu"
          caption="Tác phẩm nghệ thuật tưởng niệm em Mina của nghệ sĩ heominiu: 'Một cánh bướm gãy cánh'"
        />
      </div>
    </ArticleCard>
  );
}

export function ThamHoaGenZCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 my-6">
      <Card className="p-5 sm:p-6 bg-muted/40 border-border">
        <span className="text-[15px] sm:text-base font-bold text-foreground flex items-center gap-1.5 mb-1.5">
          <XCircleIcon className="size-4 text-muted-foreground shrink-0" /><span>Không Tài Sản, Không Nhà Ở</span>
        </span>
        <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
          Giá nhà gấp 30-50 lần thu nhập trung bình. Nhịn ăn 50 năm cũng không mua nổi căn hộ ngoại ô trước cơn sốt đất của liên minh quan chức - tài phiệt.
        </p>
      </Card>
      <Card className="p-5 sm:p-6 bg-muted/40 border-border">
        <span className="text-[15px] sm:text-base font-bold text-foreground flex items-center gap-1.5 mb-1.5">
          <XCircleIcon className="size-4 text-muted-foreground shrink-0" /><span>Không An Sinh, Bất Bình Đẳng</span>
        </span>
        <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
          Gian lận Chuyên Tuyên Quang cướp mất niềm tin khoa cử. Lương khởi điểm 6-8 triệu nhưng gánh nặng chi phí sinh hoạt và phòng trọ tù túng đè bẹp hy vọng.
        </p>
      </Card>
      <Card className="p-5 sm:p-6 bg-red-500/10 border-red-500/30">
        <span className="text-[15px] sm:text-base font-bold text-red-400 flex items-center gap-1.5 mb-1.5">
          <FlameIcon className="size-4 text-red-400 shrink-0" /><span>Không Còn Gì Để Mất</span>
        </span>
        <p className="text-sm sm:text-[14.5px] text-foreground/85 leading-relaxed">
          Thuế má, công an hay dọa mất ghế chỉ hiệu nghiệm với người có tài sản để mất. Gen Z trắng tay, nên họ chẳng còn gì để sợ.
        </p>
      </Card>
    </div>
  );
}

export function ThamHoaFdiRiskCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6">
      <Card className="p-5 sm:p-6 bg-muted/40 border-amber-500/30">
        <h4 className="font-bold text-base sm:text-lg text-foreground mb-2 flex items-center gap-2">
          <ShieldAlertIcon className="size-4.5 text-amber-500" />
          Nguy cơ trừng phạt thương mại Mục 301 (USTR)
        </h4>
        <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
          Chính quyền Mỹ có thể viện dẫn việc kiểm duyệt internet và ép Meta xóa bài làm bằng chứng vi phạm Mục 301, từ đó đe dọa áp thuế 25-30% lên hàng dệt may, linh kiện điện tử Việt Nam và tiếp tục bác quy chế kinh tế thị trường.
        </p>
      </Card>
      <Card className="p-5 sm:p-6 bg-muted/40 border-red-500/30">
        <h4 className="font-bold text-base sm:text-lg text-foreground mb-2 flex items-center gap-2">
          <TrendingDownIcon className="size-4.5 text-red-500" />
          Sự thoái vốn của dòng vốn FDI chất lượng cao
        </h4>
        <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
          Nhà đầu tư nước ngoài ngần ngại rót vốn vào nơi luật pháp bị bẻ cong theo độ dày ví tiền và vai vế chính trị. Dòng vốn có nguy cơ chảy sang Malaysia, Indonesia và Ấn Độ.
        </p>
      </Card>
    </div>
  );
}

export function ThamHoaForecastScenarios() {
  const [selectedScenario, setSelectedScenario] = useState<"scenario-1" | "scenario-2">("scenario-1");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 my-6">
        <Button size="sm" variant={selectedScenario === "scenario-1" ? "default" : "outline"} onClick={() => setSelectedScenario("scenario-1")} className="text-xs sm:text-sm font-semibold">
          <ShieldCheckIcon className="size-3.5" /><span>Kịch bản 1: Hạ cánh an toàn &amp; Im lặng đồng lõa</span>
        </Button>
        <Button size="sm" variant={selectedScenario === "scenario-2" ? "default" : "outline"} onClick={() => setSelectedScenario("scenario-2")} className="text-xs sm:text-sm font-semibold">
          <SwordsIcon className="size-3.5" /><span>Kịch bản 2: Đốt lò thanh trừng phe phái</span>
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {selectedScenario === "scenario-1" && (
          <motion.div key="scenario-1" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
            <Card className="p-5 sm:p-6 bg-muted/40 border-blue-500/30">
              <Badge variant="outline" className="border-blue-500/50 text-blue-400 mb-2.5 font-bold text-xs">Khả năng xảy ra: Cao (70%)</Badge>
              <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Bảo toàn vây cánh &amp; Chờ dư luận lắng xuống</h4>
              <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed mb-3">
                Bà Thanh giữ nguyên ghế Bộ trưởng vì nắm quá nhiều hồ sơ nhạy cảm từ thời công tác ở Lạng Sơn, Ban Tuyên giáo đến Văn phòng Trung ương Đảng. Bộ máy truyền thông có thể tung các drama showbiz lớn để hút sự chú ý, đẩy Gốc cây 55 dần vào quên lãng.
              </p>
              <p className="text-sm text-amber-500 font-medium">
                Đổi lại, thể chế mất sạch tính chính danh và niềm tin của thế hệ trẻ vào pháp luật.
              </p>
            </Card>
          </motion.div>
        )}
        {selectedScenario === "scenario-2" && (
          <motion.div key="scenario-2" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-3">
            <Card className="p-5 sm:p-6 bg-muted/40 border-red-500/30">
              <Badge variant="outline" className="border-red-500/50 text-red-400 mb-2.5 font-bold text-xs">Khả năng xảy ra: Trung bình (30%)</Badge>
              <h4 className="font-bold text-base sm:text-lg text-foreground mb-2">Thanh trừng theo quy trình &quot;Đốt lò&quot;</h4>
              <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed mb-3">
                Nếu các phe đối lập trong Đảng quyết tâm ra tay, họ sẽ lần lại sai phạm đất đai và kinh tế cửa khẩu thời bà Thanh làm Bí thư Tỉnh ủy Lạng Sơn (2017–2021). Bước tiếp theo là cắt dần thời lượng xuất hiện trên Báo Nhân dân, rồi ép viết đơn &quot;xin thôi chức vụ vì lý do sức khỏe&quot;.
              </p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
