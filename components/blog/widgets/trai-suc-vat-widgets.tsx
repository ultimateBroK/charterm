"use client";

import { useState } from "react";
import { CpuIcon } from "lucide-react";
import { ArticleCard, ArticleParagraph } from "../blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { cn } from "@/lib/utils";

const SESAME_DIMENSIONS = [
  {
    id: "identity",
    name: "1. Đặc điểm nhân thân",
    desc: "Bằng cấp, nghề nghiệp, mức độ khai báo đời tư trần trụi",
    options: [
      { label: "Khai báo tối giản (ẩn danh)", points: 50, desc: "Bị nghi ngờ thiếu minh bạch, điểm thấp" },
      { label: "Bằng cử nhân + Thẻ nhân viên cty vừa", points: 100, desc: "Xác thực danh tính cơ bản" },
      { label: "Bằng Tiến sĩ/Thạc sĩ + Quản lý tập đoàn lớn", points: 160, desc: "Độ uy tín danh nghĩa cực cao trong mắt thuật toán" },
    ],
  },
  {
    id: "financial",
    name: "2. Năng lực tài chính",
    desc: "Nhà phố, xe hơi, số dư ngân hàng và tài sản cố định",
    options: [
      { label: "Công nhân ở trọ, đi xe buýt", points: 40, desc: "Bị thuật toán gán mác rủi ro cao" },
      { label: "Nhân viên văn phòng, có sổ tiết kiệm", points: 100, desc: "Dòng tiền ổn định trung bình" },
      { label: "Sở hữu BĐS, xe sang liên kết Alipay", points: 180, desc: "Thượng lưu mặc định được xem là uy tín" },
    ],
  },
  {
    id: "history",
    name: "3. Lịch sử tín dụng",
    desc: "Sử dụng ví trả sau Huabei và trả nợ đúng hạn",
    options: [
      { label: "Chưa từng vay / Trễ hạn nợ vặt", points: 40, desc: "Hồ sơ mờ nhạt hoặc bị trừ điểm ngầm" },
      { label: "Dùng ví trả sau đều đặn, trả đúng hạn", points: 120, desc: "Khách hàng tiêu dùng kiểu mẫu" },
      { label: "Lịch sử thanh toán hoàn hảo 5 năm liên tiếp", points: 180, desc: "Hạng tín dụng vàng" },
    ],
  },
  {
    id: "network",
    name: "4. Mạng lưới quan hệ",
    desc: "Thuật toán soi điểm số danh bạ bạn bè ('Ngưu tầm ngưu, mã tầm mã')",
    options: [
      { label: "Bạn bè nhiều người nợ nần, chây ì", points: 30, desc: "Bị kéo tụt điểm theo đàn vì chơi với người nợ xấu" },
      { label: "Bạn bè bình thường (điểm 600-650)", points: 90, desc: "Mức cân bằng trung tính" },
      { label: "Danh bạ toàn tinh hoa, đại gia điểm 800-900", points: 160, desc: "Được thuật toán kéo điểm uy tín lên vù vù" },
    ],
  },
  {
    id: "behavior",
    name: "5. Hành vi & Sở thích (Big Data)",
    desc: "Phân loại giỏ hàng Taobao / Tmall: Bỉm sữa vs Game/Bia rượu",
    options: [
      { label: "Mua game, đồ chơi người lớn, nạp quán net", points: 30, desc: "Gán nhãn 'lối sống không lành mạnh / trẻ trâu'" },
      { label: "Mua sắm tiêu dùng tổng hợp bình thường", points: 80, desc: "Không có tín hiệu hành vi đặc thù" },
      { label: "Thường xuyên mua tã bỉm, sữa, sách vở", points: 140, desc: "Gán nhãn 'người có trách nhiệm gia đình', cộng điểm" },
    ],
  },
];

export function TraiSucVatThreePillarsGrid() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-5">
      <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/20 space-y-2">
        <Badge variant="info" size="sm" className="font-mono text-micro">Mảng 1: Tài chính tư nhân</Badge>
        <h4 className="text-sm font-bold text-foreground">Sesame Credit (Alipay)</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Năm 2015, PBoC cấp phép cho 8 cty tư nhân (Ant Financial, Tencent) chạy thử nghiệm chấm điểm tín dụng cá nhân 350-950 điểm dựa trên 5 chiều dữ liệu tiêu dùng Taobao/Alipay để miễn tiền đặt cọc thuê xe, khách sạn.
        </p>
      </div>

      <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20 space-y-2">
        <Badge variant="destructive" size="sm" className="font-mono text-micro">Mảng 2: Tòa án Tối cao</Badge>
        <h4 className="text-sm font-bold text-foreground">Hệ thống Laolai (失信被执行人)</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Danh sách con nợ già mồm trốn thi hành án dân sự (<em>zxgk.court.gov.cn</em>). Chặn mua vé máy bay, tàu cao tốc theo logic <em>If/Then</em> lập trình đơn thuần khi có lệnh tòa án, không cần AI suy diễn.
        </p>
      </div>

      <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 space-y-2">
        <Badge variant="success" size="sm" className="font-mono text-micro">Mảng 3: Doanh nghiệp &amp; Quan chức</Badge>
        <h4 className="text-sm font-bold text-foreground">Danh sách Đỏ / Đen DN</h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Mục tiêu gốc của hệ thống: Phạt cty gian lận an toàn xây dựng, trốn thuế, hạn chế đấu thầu; và công cụ chính trị ép các hãng hàng không quốc tế đổi tên Đài Loan năm 2018.
        </p>
      </div>
    </div>
  );
}

export function SesameCreditSimulator() {
  const [selectedOptions, setSelectedOptions] = useState<number[]>([1, 1, 1, 1, 1]);

  const currentScore =
    350 +
    selectedOptions.reduce((acc, optIdx, dimIdx) => {
      return acc + SESAME_DIMENSIONS[dimIdx].options[optIdx].points;
    }, 0);

  return (
    <ArticleCard variant="indigo">
      <div className="space-y-1 mb-3">
        <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
          Trải nghiệm tương tác thuật toán
        </div>
        <h3 className="text-sm sm:text-base font-bold text-foreground">
          Mô phỏng 5 Chiều Dữ Liệu Chấm Điểm Sesame Credit (Ant Group / Alipay)
        </h3>
        <p className="text-xs text-muted-foreground">
          Tự tay điều chỉnh 5 tiêu chí để xem thuật toán xếp hạng và mở khóa đặc quyền xã hội
        </p>
      </div>
      <div className="space-y-5">
        {SESAME_DIMENSIONS.map((dim, dimIdx) => (
          <div key={dim.id} className="space-y-2 border-b border-border/40 pb-3 last:border-0">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-bold text-foreground">{dim.name}</span>
              <span className="text-[11px] text-muted-foreground italic">{dim.desc}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {dim.options.map((opt, optIdx) => {
                const isSelected = selectedOptions[dimIdx] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => {
                      const next = [...selectedOptions];
                      next[dimIdx] = optIdx;
                      setSelectedOptions(next);
                    }}
                    className={cn(
                      "p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer",
                      isSelected
                        ? "border-indigo-500 bg-indigo-500/15 text-foreground font-semibold shadow-xs ring-1 ring-indigo-500/30"
                        : "border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted/60",
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="truncate">{opt.label}</span>
                      <span className="font-mono text-micro font-bold text-indigo-700 dark:text-indigo-400">
                        +{opt.points}đ
                      </span>
                    </div>
                    <div className="text-micro opacity-80 line-clamp-2">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <div className="p-4 rounded-2xl border border-indigo-300 dark:border-indigo-500/40 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-transparent flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider">
              Điểm tín dụng Sesame giả lập:
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold font-mono text-indigo-700 dark:text-indigo-400">
                {currentScore}
              </span>
              <span className="text-xs text-muted-foreground font-mono">/ 950 điểm</span>
              <Badge variant="outline" className="ml-2 font-mono text-xs">
                {currentScore >= 750
                  ? "Hạng Kim Cương (VIP)"
                  : currentScore >= 650
                    ? "Hạng Ưu Tú"
                    : currentScore >= 550
                      ? "Hạng Trung Bình"
                      : "Hạng Thấp"}
              </Badge>
            </div>
          </div>
          <div className="text-right text-xs space-y-1">
            <div className="font-semibold text-foreground">Đặc quyền được mở khóa:</div>
            <div className="text-muted-foreground text-[11px]">
              {currentScore >= 700
                ? "Thuê xe hơi không cọc, đặt phòng KS cao cấp, hỗ trợ visa nhanh Singapore/Luxembourg"
                : currentScore >= 600
                  ? "Thuê xe đạp & sạc dự phòng không cần cọc, vay tiêu dùng lãi suất thấp"
                  : "Phải đặt cọc 100% tiền mặt cho mọi dịch vụ, giới hạn hạn mức tín dụng"}
            </div>
          </div>
        </div>
      </div>
    </ArticleCard>
  );
}

export function TraiSucVatRongchengTiersGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-4">
      <div className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 text-center">
        <div className="font-mono font-bold text-emerald-800 dark:text-emerald-300 text-base">Hạng AAA</div>
        <div className="text-[11px] text-muted-foreground">&gt; 1050 điểm</div>
        <div className="text-xs font-semibold text-foreground mt-1">Công dân gương mẫu</div>
        <div className="text-micro text-muted-foreground mt-0.5">Giảm giá tiền sưởi mùa đông, vay ưu đãi</div>
      </div>
      <div className="p-3.5 rounded-xl border border-blue-300 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 text-center">
        <div className="font-mono font-bold text-blue-800 dark:text-blue-300 text-base">Hạng A</div>
        <div className="text-[11px] text-muted-foreground">960 - 1049 điểm</div>
        <div className="text-xs font-semibold text-foreground mt-1">Dân thường</div>
        <div className="text-micro text-muted-foreground mt-0.5">Hưởng dịch vụ công bình thường</div>
      </div>
      <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 text-center">
        <div className="font-mono font-bold text-amber-800 dark:text-amber-300 text-base">Hạng B</div>
        <div className="text-[11px] text-muted-foreground">850 - 959 điểm</div>
        <div className="text-xs font-semibold text-foreground mt-1">Đối tượng theo dõi</div>
        <div className="text-micro text-muted-foreground mt-0.5">Hạn chế tiếp cận một số khoản vay</div>
      </div>
      <div className="p-3.5 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-950/20 text-center">
        <div className="font-mono font-bold text-rose-800 dark:text-rose-300 text-base">Hạng C &amp; D</div>
        <div className="text-[11px] text-muted-foreground">&lt; 849 điểm</div>
        <div className="text-xs font-semibold text-foreground mt-1">Đáy xã hội</div>
        <div className="text-micro text-muted-foreground mt-0.5">Bêu rếu trên màn hình LED, cấm thi công chức</div>
      </div>
    </div>
  );
}

export function TraiSucVatArchitectureCard() {
  return (
    <div className="p-5 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-card/80 space-y-3 my-4">
      <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
        <CpuIcon className="size-4" />
        <span>Cách hệ thống thực tế bắt buộc phải vận hành theo Khoa học Máy tính (CAP Theorem &amp; Silos):</span>
      </div>
      <ArticleParagraph className="text-xs">
        Nếu thiết kế hệ thống tập trung gom 1.4 tỷ bản ghi vào một cục database và cập nhật điểm theo thời gian thực mỗi giây thì đốt hết cụm server của AWS lẫn Google cũng không chạy nổi. Thực tế bắt buộc phải dùng <strong>Kiến trúc hướng sự kiện (Event-Driven)</strong>, <strong>Điện toán biên (Edge Computing)</strong> và <strong>Xử lý bất đồng bộ (Asynchronous Batch Processing)</strong>:
      </ArticleParagraph>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
          <div className="font-bold text-foreground mb-1">1. Edge Processing tại camera</div>
          <p className="text-muted-foreground text-[11px]">
            Camera AI nhận diện biển số &amp; khuôn mặt tại chỗ, chỉ gửi gói tin JSON bé tí tẹo (ID, thời gian, mã lỗi) về máy chủ giao thông để tránh nghẽn băng thông mạng.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
          <div className="font-bold text-foreground mb-1">2. Batch Processing Silos</div>
          <p className="text-muted-foreground text-[11px]">
            Dữ liệu nằm ở các tháp riêng (Thuế, Tòa án, Giao thông) độc lập. Chỉ khi đạt ngưỡng cưỡng chế (nợ thuế quá hạn), Tòa án mới bắn API cập nhật Danh sách đen.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-muted/40 border border-border/50">
          <div className="font-bold text-foreground mb-1">3. Query Check 1-bit siêu tốc</div>
          <p className="text-muted-foreground text-[11px]">
            Khi mua vé máy bay, hệ thống chỉ query đúng câu hỏi Yes/No: <em>“ID này có trong Blacklist không?”</em>. Phản hồi tính bằng mili-giây, scale được cho hàng tỷ giao dịch.
          </p>
        </div>
      </div>
    </div>
  );
}

export function DigitalPrivacyChecklist() {
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const toggleCheck = (id: string) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const privacyScore = Object.values(checkedItems).filter(Boolean).length;

  return (
    <ArticleCard variant="indigo">
      <div className="space-y-1 mb-3">
        <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
          Bộ công cụ tự vệ
        </div>
        <h3 className="text-sm sm:text-base font-bold text-foreground">
          Bảng Tự Đánh Giá Phòng Vệ Số (Digital Privacy Self-Audit)
        </h3>
        <p className="text-xs text-muted-foreground">
          Tích chọn các biện pháp bạn đã và đang áp dụng để bảo vệ quyền riêng tư cá nhân
        </p>
      </div>
      <div className="space-y-3">
        {[
          { id: "cash", label: "Ưu tiên dùng tiền mặt cho các chi tiêu sinh hoạt hằng ngày khi có thể để giữ khoảng tối tài chính" },
          { id: "minimal_data", label: "Chỉ khai báo thông tin bắt buộc theo luật, không nạp thêm dữ liệu tùy chọn trên app nhà nước" },
          { id: "separate_identities", label: "Tách biệt SIM rác / email ẩn danh cho các dịch vụ trực tuyến không trọng yếu" },
          { id: "secure_chat", label: "Không thảo luận chuyện nhạy cảm, tài chính trên Zalo hay các app trong nước" },
          { id: "device_security", label: "Bật mã hóa phần cứng, FaceID/TouchID và sao lưu dữ liệu quan trọng sang ổ cứng ngoại vi" },
        ].map((item) => (
          <label
            key={item.id}
            className={cn(
              "flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer",
              checkedItems[item.id]
                ? "border-indigo-500 bg-indigo-500/10 text-foreground font-medium"
                : "border-border/60 bg-muted/20 hover:bg-muted/40 text-muted-foreground",
            )}
          >
            <input
              type="checkbox"
              checked={!!checkedItems[item.id]}
              onChange={() => toggleCheck(item.id)}
              className="mt-0.5 rounded border-border text-indigo-600 focus:ring-indigo-500 size-4"
            />
            <span className="text-xs leading-relaxed">{item.label}</span>
          </label>
        ))}

        <div className="p-3 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between text-xs font-mono">
          <span>Điểm phòng vệ số của bạn:</span>
          <span className="font-bold text-indigo-700 dark:text-indigo-400">
            {privacyScore} / 5 ({privacyScore >= 4 ? "Rất Tốt" : privacyScore >= 2 ? "Tương Đối" : "Cần Cải Thiện Ngay"})
          </span>
        </div>
      </div>
    </ArticleCard>
  );
}
