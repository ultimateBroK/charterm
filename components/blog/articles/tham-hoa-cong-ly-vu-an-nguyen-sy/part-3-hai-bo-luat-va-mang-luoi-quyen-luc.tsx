"use client";

import React from "react";
import { motion } from "motion/react";
import {
  Building2Icon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  UsersIcon,
  CrownIcon,
  LockIcon,
  FlameIcon,
  AwardIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  NetworkIcon,
  LayersIcon,
  BadgeCheckIcon,
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleImage,
} from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { cn } from "@/lib/utils";

export function Part3HaiBoLuatVaMangLuoiQuyenLuc() {
  return (
    <>
      {/* ========================================================================= */}
      {/* SECTION 4: “Hai Bộ Luật” & Cơ Chế Đặc Quyền Nomenklatura */}
      {/* ========================================================================= */}
      <ArticleSection
        id="hai-bo-luat-dac-quyen-dang-vien"
        title="“Hai Bộ Luật” & Cơ Chế Đặc Quyền Nomenklatura Của Giới Tinh Hoa"
        subtitle="Vì sao cùng một hành vi gây tai nạn chết người lại có hai tốc độ tố tụng và hai tiêu chuẩn xử lý hoàn toàn khác biệt."
        icon={Building2Icon}
      >
        <ArticleParagraph>
          Tại sao một lão già đã về hưu như Nguyễn Sỹ Cương lại được hưởng đặc quyền &quot;bình đẳng hơn&quot; phần còn lại của xã hội? Bởi vì trong hệ thống chính trị Việt Nam, luôn tồn tại song song hai bộ luật:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <Card className="p-5 sm:p-6 bg-muted/30 border-border">
            <Badge variant="outline" className="border-blue-500/50 text-blue-400 mb-2.5 font-bold text-xs">
              1. Luật công khai dành cho 95 triệu dân đen
            </Badge>
            <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed">
              Bị giám sát, điều tra, khởi tố, tạm giam hỏa tốc và tuyên án nghiêm ngặt bởi toàn bộ bộ máy công quyền (Công an, Viện kiểm sát, Tòa án). Đâm chết người là bị còng tay tống giam vào Hỏa Lò chờ ngày ra tòa.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 bg-red-500/10 border-red-500/30">
            <Badge variant="outline" className="border-red-500/50 text-red-400 mb-2.5 font-bold text-xs">
              2. Mật lệnh tối cao dành cho Đảng viên cấp cao
            </Badge>
            <p className="text-sm sm:text-[15px] text-foreground/85 leading-relaxed">
              Không ghi trên bất kỳ bộ luật hành chính nào nhưng chi phối toàn diện tư pháp: <strong>Không được để một Đảng viên bị xét xử trước khi Đảng ủy nội bộ ra quyết định kỷ luật (Quy định 69-QĐ/TW)</strong>. Thẻ Đảng đóng vai trò như một <em>kim bài miễn tử</em> đứng trên luật pháp.
            </p>
          </Card>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-21.jpg"
          alt="All animals are equal, but some animals are more equal than others - Animal Farm"
          caption="Trại súc vật của George Orwell: Tất cả loài vật đều bình đẳng, nhưng một số loài bình đẳng hơn loài khác"
        />

        {/* Xuất Thân Tinh Hoa Của Nguyễn Sỹ Cương */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <CrownIcon className="size-5 text-amber-500" />
          Hồ Sơ Chính Trị Của Nguyễn Sỹ Cương: Tầng Lớp Tinh Hoa Chóp Bu
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-6">
          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">Đảng tịch & Lý luận</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Vào Đảng 17/12/1986</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Cao cấp Lý luận Chính trị — nấc thang đào tạo cán bộ chóp bu.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">Chánh Thanh tra Bộ Nội vụ</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Giai đoạn 2008 – 2011</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Nắm thóp mọi sai phạm, chạy chức chạy quyền của quan chức địa phương.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">Đại biểu Quốc hội</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Khóa XIII & XIV (10 năm)</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Đoàn ĐBQH tỉnh Ninh Thuận theo cơ chế &quot;Đảng cử dân bầu&quot;.</p>
          </Card>

          <Card className="p-4 bg-muted/40 border-border">
            <span className="text-xs text-muted-foreground block font-mono">Ủy ban Đối ngoại Quốc hội</span>
            <span className="text-sm font-bold text-foreground block mt-0.5">Phó Chủ nhiệm (Hàm Thứ trưởng)</span>
            <p className="text-xs sm:text-[13px] text-foreground/75 mt-1.5 leading-relaxed">Chủ tịch nhóm Nghị sĩ VN - Thổ Nhĩ Kỳ, hộ chiếu ngoại giao VIP.</p>
          </Card>
        </div>
      </ArticleSection>

      {/* ========================================================================= */}
      {/* SECTION 5: Mạng Lưới Quyền Lực & Vùng Cấm Hưng Yên */}
      {/* ========================================================================= */}
      <ArticleSection
        id="mang-luoi-quyen-luc-hung-yen"
        title="Chiếc Ô Quyền Lực Phe Cánh Hưng Yên & Sự Thăng Tiến Của Lâm Thị Phương Thanh"
        subtitle="Truy vết mối liên hệ nhân sự cấp cao và hành trình quyền lực giúp hồ sơ vụ án rơi vào vùng im lặng kéo dài."
        icon={NetworkIcon}
      >
        <ArticleParagraph>
          Lâm Thị Phương Thanh — vợ của Nguyễn Sỹ Cương — khi xảy ra tai nạn đang giữ cương vị <strong>Phó Chánh Văn phòng Thường trực Văn phòng Trung ương Đảng</strong> (cơ quan &quot;gác cổng&quot; trực tiếp cho Bộ Chính trị và Ban Bí thư).
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-22.png"
          alt="Đại hội Chi bộ Văn phòng Tổng Bí thư ngày 3/7/2025"
          caption="Ảnh chụp tại Đại hội Chi bộ Văn phòng Tổng Bí thư ngày 3/7/2025 — chỉ 34 ngày sau vụ tai nạn đẫm máu"
        />

        <ArticleCallout variant="danger" title="Mối quan hệ thân hữu với Đệ nhất Phu nhân Ngô Phương Ly">
          <p className="text-[15px] sm:text-base leading-relaxed">
            Bà Thanh được biết đến là bạn thân của <strong>Ngô Phương Ly</strong> (Trưởng phòng Văn hóa Nghệ thuật - Ban Văn nghệ VTV, phu nhân Tổng Bí thư Tô Lâm). Trong chuyến công du cấp nhà nước tới Hàn Quốc vào tháng 8/2025, bà Thanh đã trực tiếp tháp tùng phu nhân Ngô Phương Ly.
          </p>
        </ArticleCallout>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-23.png"
          alt="Bà Lâm Thị Phương Thanh tháp tùng bà Ngô Phương Ly trong chuyến công du Hàn Quốc 8/2025"
          caption="Bà Lâm Thị Phương Thanh tháp tùng bà Ngô Phương Ly trong chuyến công du Hàn Quốc vào tháng 8/2025"
        />

        {/* Lộ Trình Thăng Tiến Thần Tốc Bất Chấp Án Mạng */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <BadgeCheckIcon className="size-5 text-emerald-500" />
          Lộ Trình Thăng Tiến Thần Tốc Đạp Lên Mọi Quy Chuẩn Đạo Đức
        </h3>

        <div className="space-y-3.5 my-6">
          <div className="p-4 sm:p-5 rounded-xl bg-muted/40 border border-border flex items-start gap-3.5">
            <span className="font-mono font-bold text-xs sm:text-sm px-3 py-1 rounded bg-red-500/20 text-red-400 shrink-0">
              30/05/2025
            </span>
            <div className="text-sm sm:text-[15px]">
              <span className="font-bold text-foreground block text-base">Vụ tai nạn BMW đâm chết nữ sinh 18 tuổi</span>
              <p className="text-foreground/75 mt-1 leading-relaxed">Bà Thanh có mặt trên xe, cùng chồng rời khỏi hiện trường và kích hoạt bộ máy bưng bít thông tin.</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-muted/40 border border-border flex items-start gap-3.5">
            <span className="font-mono font-bold text-xs sm:text-sm px-3 py-1 rounded bg-amber-500/20 text-amber-400 shrink-0">
              31/12/2025
            </span>
            <div className="text-sm sm:text-[15px]">
              <span className="font-bold text-foreground block text-base">Nhậm chức Thứ trưởng Thường trực Bộ VHTT-DL (7 tháng sau vụ án)</span>
              <p className="text-foreground/75 mt-1 leading-relaxed">Nắm quyền chỉ đạo Cục Báo chí, kiểm duyệt toàn diện các trang tin điện tử và mạng xã hội.</p>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-muted/40 border border-border flex items-start gap-3.5">
            <span className="font-mono font-bold text-xs sm:text-sm px-3 py-1 rounded bg-emerald-500/20 text-emerald-400 shrink-0">
              04/2026
            </span>
            <div className="text-sm sm:text-[15px]">
              <span className="font-bold text-foreground block text-base">Thăng chức Bộ trưởng Bộ Văn hóa, Thể thao và Du lịch (11 tháng sau vụ án)</span>
              <p className="text-foreground/75 mt-1 leading-relaxed">Trở thành Bí thư Đảng ủy Bộ, Ủy viên BCH Trung ương Đảng khóa XIV, Đại biểu Quốc hội khóa XVI.</p>
            </div>
          </div>
        </div>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-24.png"
          alt="Bà Lâm Thị Phương Thanh nhận quyết định Thứ trưởng Bộ VHTT-DL"
          caption="Bà Lâm Thị Phương Thanh (áo dài xanh, thứ 3 từ phải sang) tại lễ công bố quyết định Thứ trưởng ngày 31/12/2025"
        />

        <ArticleParagraph>
          Nếu vụ án bị xử lý công khai theo đúng pháp luật, không chỉ bà Thanh phải chấm dứt sự nghiệp chính trị vì vi phạm Quy định 58-QĐ/TW, mà các đối thủ chính trị trong Đảng sẽ sử dụng cơ hội này để đánh sập chuỗi bổ nhiệm của Ban Tổ chức Trung ương, tạo phản ứng domino lên toàn bộ phe cánh Hưng Yên. Đó là lý do toàn bộ hệ thống sẵn sàng <strong>đạp đổ Thượng tôn Pháp luật</strong> để cứu một chiếc ghế Bộ trưởng!
        </ArticleParagraph>
      </ArticleSection>
    </>
  );
}
