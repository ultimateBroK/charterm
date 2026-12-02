"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  SearchIcon,
  AlertOctagonIcon,
  FileTextIcon,
  GavelIcon,
  ClockIcon,
  ShieldAlertIcon,
  FileCheckIcon,
  FileXIcon,
  AlertTriangleIcon,
  EyeOffIcon,
  CpuIcon,
  Building2Icon,
  HelpCircleIcon,
  GaugeIcon,
  FlaskConicalIcon,
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticleImage,
} from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { cn } from "@/lib/utils";

export function Part2NghiVanChayAnVaHoSoDieuTra() {
  const [activeTab, setActiveTab] = useState<"speed" | "alcohol" | "errors" | "procedure">("speed");

  return (
    <>
      {/* ========================================================================= */}
      {/* SECTION 3: Các Nghi Vấn Đáng Ngờ & Màn Kịch Hồ Sơ */}
      {/* ========================================================================= */}
      <ArticleSection
        id="nghi-van-chay-an-ho-so"
        title="Các Nghi Vấn Đáng Ngờ, Màn Kịch Nồng Độ Cồn & Lỗi Sai Hành Chính"
        subtitle="Phân tích những điểm bất thường trong biên bản hiện trường, kết quả đo nồng độ cồn 0.000 và 14 tháng đình trệ hồ sơ."
        icon={SearchIcon}
      >
        <ArticleParagraph>
          Khi phân tích chi tiết hồ sơ hiện trường, biên bản kiểm tra và dữ liệu vật lý của vụ tai nạn, hàng loạt lỗ hổng ngớ ngẩn và bất thường liên tiếp lộ diện — chứng minh rõ ràng một nỗ lực vụng về nhằm <strong>&quot;hợp thức hóa kịch bản chạy tội&quot;</strong> sau hậu trường.
        </ArticleParagraph>

        {/* Interactive Tab Switcher for Investigation Inconsistencies */}
        <div className="flex flex-wrap gap-2 my-6">
          <Button
            size="sm"
            variant={activeTab === "speed" ? "default" : "outline"}
            onClick={() => setActiveTab("speed")}
            className="text-xs sm:text-sm font-semibold"
          >
            <GaugeIcon className="size-3.5" />
            <span>Nghịch lý vận tốc 70-80 km/h</span>
          </Button>
          <Button
            size="sm"
            variant={activeTab === "alcohol" ? "default" : "outline"}
            onClick={() => setActiveTab("alcohol")}
            className="text-xs sm:text-sm font-semibold"
          >
            <FlaskConicalIcon className="size-3.5" />
            <span>Màn kịch nồng độ cồn 0.000</span>
          </Button>
          <Button
            size="sm"
            variant={activeTab === "errors" ? "default" : "outline"}
            onClick={() => setActiveTab("errors")}
            className="text-xs sm:text-sm font-semibold"
          >
            <FileTextIcon className="size-3.5" />
            <span>Biên bản chắp vá &amp; lỗi ngớ ngẩn</span>
          </Button>
          <Button
            size="sm"
            variant={activeTab === "procedure" ? "default" : "outline"}
            onClick={() => setActiveTab("procedure")}
            className="text-xs sm:text-sm font-semibold"
          >
            <ClockIcon className="size-3.5" />
            <span>Vi phạm thời hạn tố tụng Đ172</span>
          </Button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === "speed" && (
            <motion.div
              key="speed"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-4"
            >
              <ArticleCallout variant="warning" title="Tâm lý học hành vi: Không vết phanh trong ngõ 280m">
                <p className="text-base leading-relaxed mb-2 font-medium">
                  Phố Nguyễn Huy Tự dài 280m, bề rộng thực tế lưu thông chỉ còn 3.5m - 4m. Chiều rộng xe BMW iW3 (tính cả 2 gương chiếu hậu) là 2.14m, chỉ chừa lại đúng 1.86m cho toàn bộ không gian tránh nhau. Tốc độ an toàn tối đa chỉ là 20-30 km/h.
                </p>
                <p className="text-[15px] sm:text-[16px] leading-relaxed text-foreground/85">
                  Lực đâm hất văng người cha hàng mét, nghiền nát chân nữ sinh và làm biến dạng toàn bộ phần đầu xe thép đúc đòi hỏi vận tốc va chạm tối thiểu <strong>70-80 km/h</strong>. Một tài xế tỉnh táo lâu năm khi gặp chướng ngại vật ngược chiều sẽ đạp phanh bản năng và đánh lái né tránh. Đằng này xe lao thẳng một mạch, không có vết phanh cháy đường — chỉ có thể do <em>hoảng loạn ghim chặt chân ga</em> hoặc <em>mất tập trung cực độ</em> dưới tác động của chất kích thích.
                </p>
              </ArticleCallout>
            </motion.div>
          )}

          {activeTab === "alcohol" && (
            <motion.div
              key="alcohol"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-4"
            >
              <ArticleImage
                src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-17.png"
                alt="Biên bản kiểm tra nồng độ cồn"
                caption="Phiếu kết quả nồng độ cồn mập mờ được sử dụng làm bằng chứng tẩy trắng"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-5 bg-muted/40 border-amber-500/30">
                  <h4 className="font-bold text-base text-foreground mb-2.5 flex items-center gap-2">
                    <AlertTriangleIcon className="size-4.5 text-amber-500" />
                    Vi phạm Quyết định 933-QĐ/BYT
                  </h4>
                  <ul className="text-sm sm:text-[15px] space-y-2.5 text-foreground/85 list-disc pl-5 leading-relaxed">
                    <li><strong>Quy định Bộ Y tế:</strong> Mẫu máu xét nghiệm phải chuyển tới cơ sở y tế gần nhất trong vòng <strong>30 phút</strong>.</li>
                    <li><strong>Thực tế vụ án:</strong> Tai nạn xảy ra ngày 30/5, nhưng đến tận <strong>ngày 31/5 mới bàn giao mẫu</strong> (chậm hơn 24 tiếng).</li>
                    <li><strong>Thời gian trả kết quả:</strong> Đến ngày <strong>4/6/2025 mới trả kết quả</strong> (mất 4-5 ngày, trong khi xét nghiệm sắc ký khí chỉ mất 30 phút đến 2 tiếng).</li>
                    <li><strong>Cơ chế đào thải:</strong> Khoảng trễ 24-36 tiếng là thời gian kinh điển để gan đào thải toàn bộ ethanol trong máu về 0.</li>
                  </ul>
                </Card>

                <Card className="p-5 bg-muted/40 border-purple-500/30">
                  <h4 className="font-bold text-base text-foreground mb-2.5 flex items-center gap-2">
                    <CpuIcon className="size-4.5 text-purple-400" />
                    Nghịch lý cồn nội sinh tự nhiên
                  </h4>
                  <ul className="text-sm sm:text-[15px] space-y-2.5 text-foreground/85 list-disc pl-5 leading-relaxed">
                    <li><strong>Cồn sinh học tự nhiên:</strong> Cơ thể người luôn có lượng cồn nội sinh do lên men đường tiêu hóa dao động từ <strong>0.01 đến 0.03 mg/100ml</strong> (0.1 - 0.3 mmol/L).</li>
                    <li><strong>Quy chuẩn xét nghiệm máu:</strong> Máy xét nghiệm sinh hóa máu bệnh viện không bao giờ hiện số <code className="px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 font-mono font-bold text-foreground text-xs sm:text-sm">0.000</code> tuyệt đối mà sẽ ghi <em>&quot;Âm tính&quot; (Negative)</em> dưới ngưỡng cut-off.</li>
                    <li><strong>Thủ thuật truyền thông:</strong> VTV chỉ chiếu phiếu đo hơi thở không rõ ngày giờ với số <code className="px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/30 font-mono font-bold text-foreground text-xs sm:text-sm">0.000</code> tròn trĩnh nhằm lòe đám đông thiếu chuyên môn.</li>
                  </ul>
                </Card>
              </div>
            </motion.div>
          )}

          {activeTab === "errors" && (
            <motion.div
              key="errors"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-4"
            >
              <ArticleImage
                src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-19.png"
                alt="Văn bản biên bản nhiều lỗi sai chính tả và hành chính"
                caption="Văn bản hành chính nghiệp dư: Đầy lỗi gõ chữ, sai đơn vị hành chính và tên hung thủ"
              />

              <Card className="p-5 bg-muted/40 border-red-500/30">
                <h4 className="font-bold text-base text-foreground mb-3 flex items-center gap-2">
                  <FileXIcon className="size-4.5 text-red-400" />
                  Danh sách lỗi sai nghiêm trọng trong văn bản điều tra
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
                    <span className="font-bold text-foreground block mb-1 text-[15px]">3. Nghịch lý đơn vị hành chính</span>
                    Đơn bãi nại ghi <em>&quot;phường Hai Bà Trưng&quot;</em> — đơn vị chỉ được thành lập sau ngày sáp nhập 1/7/2025! VTV sau đó phải bôi mờ chi tiết này.
                  </div>
                  <div className="p-3.5 rounded-lg bg-card border border-border">
                    <span className="font-bold text-foreground block mb-1 text-[15px]">4. Sai tên đối tượng pháp lý</span>
                    Ghi tên <em>&quot;Nguyễn Sĩ Cương&quot;</em> (chữ i ngắn thay vì y dài) và thiếu số CCCD — biến đối tượng thành một người hoàn toàn khác trên mặt pháp lý.
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {activeTab === "procedure" && (
            <motion.div
              key="procedure"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-4"
            >
              <ArticleCallout variant="danger" title="Vi phạm nghiêm trọng Điều 172 Bộ luật Tố tụng Hình sự 2015">
                <p className="text-base leading-relaxed mb-2 font-medium">
                  Theo Điều 172 BLTTHS 2015, thời hạn điều tra đối với tội phạm ít nghiêm trọng là tối đa <strong>02 tháng</strong>, vụ án phức tạp gia hạn không quá <strong>04 tháng</strong>. Như vậy, hạn chót theo luật định để cơ quan điều tra ra quyết định khởi tố hoặc đình chỉ vụ án là <strong>ngày 30/9/2025</strong>.
                </p>
                <p className="text-[15px] sm:text-[16px] leading-relaxed text-foreground/85">
                  Thực tế, vụ án đã bị <strong>ngâm giấm suốt 14+ tháng (hơn 444 ngày)</strong> trong sự im lặng tuyệt đối của Công an TP Hà Nội và Viện Kiểm sát, không hề có quyết định tạm đình chỉ công khai hay thông báo cho các bên liên quan. Đây là hành vi vi phạm nghiêm trọng quy trình tố tụng hình sự.
                </p>
              </ArticleCallout>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Khung Pháp Lý: Điều 260 BLHS */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <GavelIcon className="size-5 text-red-500" />
          Khung Hình Phạt Điều 260 BLHS & Kẽ Hở Chạy Án
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <Card className="p-5 sm:p-6 bg-muted/30 border-blue-500/30">
            <Badge variant="outline" className="border-blue-500/50 text-blue-400 mb-2.5 text-xs font-bold">
              Khoản 1 Điều 260 BLHS (Tội nghiêm trọng)
            </Badge>
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-1.5">Lỗi vô ý, không có nồng độ cồn</h4>
            <p className="text-sm sm:text-[15px] text-foreground/80 leading-relaxed mb-2.5">
              Làm chết 01 người, gây thương tích cho 01 người (ông Hùng): Khung hình phạt từ <strong>01 năm đến 05 năm tù giam</strong>.
            </p>
            <p className="text-sm text-amber-500 font-medium">
              → Mục tiêu chạy án: Ép kết quả cồn về 0 để kéo từ Khoản 2 xuống Khoản 1, từ đó tìm đường áp dụng Điều 29 BLHS miễn truy cứu TNHS!
            </p>
          </Card>

          <Card className="p-5 sm:p-6 bg-muted/30 border-red-500/30">
            <Badge variant="outline" className="border-red-500/50 text-red-400 mb-2.5 text-xs font-bold">
              Khoản 2 Điều 260 BLHS (Tội rất nghiêm trọng)
            </Badge>
            <h4 className="font-bold text-base sm:text-lg text-foreground mb-1.5">Có cồn/ma túy hoặc bỏ trốn không cứu giúp</h4>
            <p className="text-sm sm:text-[15px] text-foreground/80 leading-relaxed mb-2.5">
              Khung hình phạt từ <strong>03 năm đến 10 năm tù giam</strong>. Án phạt bắt buộc tù giam, việc bồi thường tiền hay bãi nại <strong>hoàn toàn không có giá trị đình chỉ vụ án</strong>.
            </p>
            <p className="text-sm text-red-400 font-medium">
              → Đâm chết người rồi bỏ trốn khỏi hiện trường là tình tiết tăng nặng định khung không thể chối cãi!
            </p>
          </Card>
        </div>
      </ArticleSection>
    </>
  );
}
