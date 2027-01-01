"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { BrainIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const GRAND_INQUISITOR_TEMPTATIONS = [
  {
    id: "miracle",
    num: "1",
    name: "Phép Màu (Miracle)",
    sub: "Biến đá thành bánh mì",
    quote: "“Hãy cho họ bánh mì, rồi nhân loại sẽ chạy theo ngài như một đàn cừu.”",
    desc: "Người ta thà làm nô lệ ngoan ngoãn cho kẻ cho họ ăn, còn hơn là được tự do lựa chọn mà phải chịu cảnh chết đói. Nhu cầu no bụng dập tắt mọi khát khao phẩm giá.",
    theme: "border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-400",
  },
  {
    id: "mystery",
    num: "2",
    name: "Điều Bí Ẩn (Mystery)",
    sub: "Gieo mình từ nóc đền thờ",
    quote: "“Con người cần những điều bí ẩn siêu nhiên để củng cố đức tin, chứ không cần một sự lựa chọn tự do.”",
    desc: "Đám đông không muốn đối diện với sự mông lung của hiện thực; họ cần một giáo điều thần bí hoặc một kịch bản số phận được vẽ sẵn để tôn thờ vô điều kiện.",
    theme: "border-purple-200 bg-purple-50/80 text-purple-950 dark:border-purple-500/30 dark:bg-purple-950/20 dark:text-purple-400",
  },
  {
    id: "authority",
    num: "3",
    name: "Uy Quyền (Authority)",
    sub: "Quỳ lạy để nhận lấy các vương quốc trần gian",
    quote: "“Một quyền lực tối thượng trên toàn thế giới để tất cả cùng quy phục và xóa bỏ sự lựa chọn.”",
    desc: "Thứ nhân loại khao khát nhất là xóa bỏ hoàn toàn gánh nặng phải tự quyết định. Tòa án Dị giáo lấy đi tự do để ban cho họ hạnh phúc yếu đuối của những đứa trẻ được chăn dắt.",
    theme: "border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/20 dark:text-rose-400",
  },
];

const SUCCESS_CASE_STUDIES = [
  {
    id: "spain",
    country: "ES (Tây Ban Nha)",
    title: "Cái Chết Của Bạo Chúa Franco & Con Ngựa Thành Troy (1975)",
    points: [
      "Di chúc sai lầm của Franco: Trao quyền cho Vua Juan Carlos I vì tưởng ông là bù nhìn ngoan ngoãn; nhưng nhà vua đã dùng chính uy quyền được trao để tháo dỡ toàn bộ chế độ.",
      "Tầng lớp trung lưu trỗi dậy: 'Phép màu kinh tế' tạo ra thế hệ thành thị có học thức, khao khát dân chủ nhưng đòi hỏi chuyển đổi ôn hòa vì sợ tái diễn nội chiến.",
      "Mặc cả của giới tinh hoa: Ký kết 'Hiệp ước Lãng quên' (Pact of Forgetting) chấp nhận ân xá để tránh vòng xoáy hận thù trả đũa.",
      "Củ cà rốt Cộng đồng châu Âu: Tấm vé gia nhập EEC/EU buộc Tây Ban Nha phải duy trì nền dân chủ ổn định nếu không muốn bị cô lập.",
    ],
  },
  {
    id: "korea",
    country: "KR (Hàn Quốc)",
    title: "Khi Con Rồng Kinh Tế Đòi Hỏi Linh Hồn Dân Chủ (1987)",
    points: [
      "Mâu thuẫn nội tại của phát triển: Nền kinh tế công nghệ cao cần lực lượng lao động có học thức, nhưng người có tri thức lại không chấp nhận bị chăn dắt như cừu.",
      "Xã hội dân sự kiên cường: Phong trào sinh viên, công đoàn và tổ chức nhà thờ bền bỉ phản kháng sau thảm sát Gwangju 1980.",
      "Giới hạn của bạo lực: Phong trào Dân chủ Tháng Sáu 1987 đẩy Chun Doo-hwan vào thế kẹt: Hoặc tạo Thiên An Môn thứ hai phá hủy kinh tế trước Olympic Seoul 1988, hoặc nhượng bộ.",
      "Nội bộ rạn nứt: Roh Tae-woo bất ngờ 'phản thùng' chấp nhận bầu cử trực tiếp để tự bảo tồn; Mỹ gia tăng áp lực ngoại giao ngăn chặn đàn áp đẫm máu.",
    ],
  },
];

export function GrandInquisitorExplorer() {
  const [activeTemptation, setActiveTemptation] = useState<string>("miracle");
  const current =
    GRAND_INQUISITOR_TEMPTATIONS.find((t) => t.id === activeTemptation) ??
    GRAND_INQUISITOR_TEMPTATIONS[0];

  return (
    <div className="my-6 rounded-2xl border border-purple-200/90 dark:border-purple-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400 uppercase flex items-center gap-2">
          <BrainIcon className="size-4" /> 3 Cám Dỗ Của Đại Phán Quan
        </div>
        <span className="text-[11px] text-muted-foreground font-mono">
          Bấm từng cám dỗ để khám phá
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {GRAND_INQUISITOR_TEMPTATIONS.map((tmp) => (
          <button
            key={tmp.id}
            type="button"
            onClick={() => setActiveTemptation(tmp.id)}
            className={cn(
              "p-3 rounded-xl border text-left transition-all cursor-pointer space-y-1",
              activeTemptation === tmp.id
                ? `${tmp.theme} ring-2 ring-purple-500/40 shadow-xs`
                : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground",
            )}
          >
            <div className="text-micro font-mono font-bold">Cám dỗ #{tmp.num}</div>
            <div className="text-xs font-bold text-foreground">{tmp.name}</div>
          </button>
        ))}
      </div>

      <motion.div
        key={current.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={cn("rounded-xl border p-4 sm:p-5 space-y-3", current.theme)}
      >
        <div className="text-sm font-bold text-foreground">
          #{current.num}. {current.name}:{" "}
          <span className="text-xs font-normal text-muted-foreground">{current.sub}</span>
        </div>
        <p className="text-xs sm:text-sm font-sans italic text-foreground font-medium leading-relaxed">
          {current.quote}
        </p>
        <div className="text-xs text-muted-foreground leading-relaxed pt-2 border-t border-border/40">
          {current.desc}
        </div>
      </motion.div>
    </div>
  );
}

export function TransitionCaseStudyTabs() {
  const [activeCase, setActiveCase] = useState<string>("spain");
  const current =
    SUCCESS_CASE_STUDIES.find((c) => c.id === activeCase) ?? SUCCESS_CASE_STUDIES[0];

  return (
    <div className="my-6 rounded-2xl border border-purple-200/90 dark:border-purple-500/30 bg-card p-4 sm:p-6 space-y-4 shadow-2xs">
      <div className="flex items-center gap-2">
        {SUCCESS_CASE_STUDIES.map((cs) => (
          <button
            key={cs.id}
            type="button"
            onClick={() => setActiveCase(cs.id)}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer",
              activeCase === cs.id
                ? "border-purple-600 bg-purple-50 text-purple-700 dark:border-purple-500 dark:bg-purple-500/20 dark:text-purple-300 shadow-2xs"
                : "border-border/80 bg-background/80 hover:bg-accent text-muted-foreground",
            )}
          >
            {cs.country}
          </button>
        ))}
      </div>

      <motion.div
        key={current.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="space-y-3"
      >
        <div className="text-sm font-bold text-purple-700 dark:text-purple-400">
          {current.title}
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-foreground/90 list-disc list-inside">
          {current.points.map((pt) => (
            <li key={pt} className="leading-relaxed">
              {pt}
            </li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}
