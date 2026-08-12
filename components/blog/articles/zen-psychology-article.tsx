"use client";

import { motion } from "motion/react";
import {
  BrainIcon,
  HeartIcon,
  ShieldCheckIcon,
  SparklesIcon,
  CheckCircle2Icon,
  FlameIcon,
  QuoteIcon,
  ScaleIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";

export function ZenPsychologyArticle() {
  return (
    <article className="space-y-8 max-w-4xl mx-auto text-foreground leading-relaxed">
      {/* Intro Section */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="space-y-4 text-sm sm:text-base leading-relaxed text-muted-foreground"
      >
        <p className="first-letter:text-4xl first-letter:font-extrabold first-letter:text-primary first-letter:mr-2 first-letter:float-left">
          Trong thế giới giao dịch tài chính tốc độ cao, ranh giới giữa thành công bền vững và sự phá sản không nằm ở chỉ báo RSI hay đường trung bình EMA. Nó nằm ở khả năng làm chủ tâm trí trong những khoảnh khắc căng thẳng tột độ.
        </p>
        <p>
          Triết lý Zen (Thiền) và Stoicism (Chủ nghĩa Khắc kỷ) mang đến cho trader một bộ khung tư duy vượt thời gian: coi thị trường là một tấm gương phản chiếu chính tâm trí người giao dịch, chứ không phải kẻ thù cần phải “đánh bại”.
        </p>
      </motion.section>

      {/* Quote Banner */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:p-8"
      >
        <QuoteIcon className="absolute right-4 bottom-4 size-20 text-emerald-500/10 pointer-events-none" />
        <p className="text-base sm:text-lg font-serif italic text-emerald-600 dark:text-emerald-400">
          “Bạn không thể kiểm soát sóng biển thị trường, nhưng bạn hoàn toàn có thể học cách lướt trên những con sóng đó bằng sự tĩnh lặng nội tâm.”
        </p>
        <span className="mt-3 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
          — Triết lý Zen Trading
        </span>
      </motion.div>

      {/* Main Principles Grid */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="space-y-6"
      >
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <BrainIcon className="size-5 text-emerald-500" />
          4 Trụ Cột Tâm Lý Zen Trong Giao Dịch
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-emerald-500/40 transition-colors">
            <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm">
              <CheckCircle2Icon className="size-4" />
              1. Chấp Nhận Xác Suất (Acceptance)
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mọi lệnh vào đều có khả năng thua lỗ. Zen dạy trader ngừng phán xét lệnh thua là 'thất bại', mà coi đó là chi phí kinh doanh tự nhiên của hệ thống.
            </p>
          </Card>

          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-emerald-500/40 transition-colors">
            <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm">
              <ScaleIcon className="size-4" />
              2. Buông Bỏ Cảm Xúc Thắng Thua
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không hưng phấn khi thắng, không căm thù khi thua. Giữ tâm trí ở trạng thái 'Bình thường tâm' (Shoshin) giúp bạn ra quyết định chuẩn xác theo kế hoạch.
            </p>
          </Card>

          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-emerald-500/40 transition-colors">
            <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm">
              <ShieldCheckIcon className="size-4" />
              3. Kỷ Luật Tuyệt Đối Với Stoploss
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Stoploss là tấm lá chắn bảo vệ tài khoản. Kéo stoploss hay nới rộng khoảng lỗ là hành vi chối bỏ thực tại — điều đi ngược lại tinh thần Zen.
            </p>
          </Card>

          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-emerald-500/40 transition-colors">
            <div className="flex items-center gap-2 text-emerald-500 font-bold text-sm">
              <SparklesIcon className="size-4" />
              4. Hiện Diện Trong Khoảnh Khắc
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Không dằn dặt vì cú nuối tiếc quá khứ, không lo sợ tương lai chưa xảy ra. Tập trung 100% vào thiết lập giao dịch hiện tại ngay trước mắt.
            </p>
          </Card>
        </div>
      </motion.section>

      {/* Practical Action Checklist */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="rounded-2xl border border-border/50 bg-card/40 p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-foreground flex items-center gap-2">
          <FlameIcon className="size-4 text-amber-500" />
          Bài Tập Thực Hành Hàng Ngày
        </h3>
        <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="text-emerald-500 font-bold">•</span>
            <span><strong>Thiền 5 phút trước khi mở bảng điện:</strong> Thả lỏng cơ thể, quan sát nhịp thở để tách rời cảm xúc cá nhân khỏi biểu đồ.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-500 font-bold">•</span>
            <span><strong>Viết nhật ký cảm xúc (Trading Journal):</strong> Ghi lại trạng thái tâm lý trước và sau mỗi lệnh thay vì chỉ ghi con số lời/lỗ.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-emerald-500 font-bold">•</span>
            <span><strong>Quy tắc 3 lệnh:</strong> Nếu thua liền 2 lệnh trong một phiên, hãy rời khỏi màn hình để bảo toàn sự minh mẫn.</span>
          </li>
        </ul>
      </motion.section>
    </article>
  );
}
