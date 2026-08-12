"use client";

import { motion } from "motion/react";
import {
  TrendingUpIcon,
  ZapIcon,
  LayersIcon,
  ShieldAlertIcon,
  GitBranchIcon,
  TargetIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function MarketStructureArticle() {
  return (
    <article className="space-y-8 max-w-4xl mx-auto text-foreground leading-relaxed">
      {/* Intro */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="space-y-4 text-sm sm:text-base leading-relaxed text-muted-foreground"
      >
        <p className="first-letter:text-4xl first-letter:font-extrabold first-letter:text-amber-500 first-letter:mr-2 first-letter:float-left">
          Thị trường tài chính không vận hành một cách ngẫu nhiên. Đằng sau những cây nến dao động mạnh là thuật toán định giá liên ngân hàng (IPDA) và dòng tiền của các quỹ đầu tư lớn (Smart Money).
        </p>
        <p>
          Để tránh trở thành 'thanh khoản' cho các tổ chức tài chính lớn, trader cá nhân cần nắm vững cấu trúc thị trường (Market Structure), nhận diện bẫy Sweep Liquidity và các vùng FVG (Fair Value Gap).
        </p>
      </motion.section>

      {/* SMC Concepts Grid */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="space-y-6"
      >
        <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <LayersIcon className="size-5 text-amber-500" />
          3 Yếu Tố Cốt Lõi Trong Cấu Trúc Smart Money
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-amber-500/40 transition-colors">
            <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-500 font-mono">
              Concept 01
            </Badge>
            <h3 className="text-sm font-bold text-foreground">BOS & CHoCH</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Xác định sự tiếp diễn xu hướng (Break of Structure) hoặc dấu hiệu đảo chiều cấu trúc (Change of Character) ở khung thời gian lớn.
            </p>
          </Card>

          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-amber-500/40 transition-colors">
            <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-500 font-mono">
              Concept 02
            </Badge>
            <h3 className="text-sm font-bold text-foreground">Liquidity Sweeps</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Các thuật toán quét qua các vùng đỉnh/đáy cũ (Equal Highs / Equal Lows) để kích hoạt lệnh cắt lỗ của đám đông trước khi đẩy giá đi đúng hướng.
            </p>
          </Card>

          <Card className="p-5 border-border/50 bg-card/60 space-y-2 hover:border-amber-500/40 transition-colors">
            <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-500 font-mono">
              Concept 03
            </Badge>
            <h3 className="text-sm font-bold text-foreground">Fair Value Gap (FVG)</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Khoảng trống thanh khoản được tạo ra bởi sự mất cân bằng giữa cung và cầu. Giá thường có xu hướng quay về lấp đầy (fill FVG) trước khi tiếp tục hành trình.
            </p>
          </Card>
        </div>
      </motion.section>

      {/* Visual Workflow Diagram */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-foreground flex items-center gap-2">
          <TargetIcon className="size-4 text-amber-500" />
          Quy Trình Giao Dịch Chuẩn SMC
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl border border-border/40 bg-card/80 text-xs">
            <span className="font-mono text-amber-500 font-bold block mb-1">Bước 1</span>
            Xác định Bias H4/D1
          </div>
          <div className="p-3 rounded-xl border border-border/40 bg-card/80 text-xs">
            <span className="font-mono text-amber-500 font-bold block mb-1">Bước 2</span>
            Tìm vùng Liquidity Pools
          </div>
          <div className="p-3 rounded-xl border border-border/40 bg-card/80 text-xs">
            <span className="font-mono text-amber-500 font-bold block mb-1">Bước 3</span>
            Chờ tin hiệu CHoCH M15
          </div>
          <div className="p-3 rounded-xl border border-border/40 bg-card/80 text-xs">
            <span className="font-mono text-amber-500 font-bold block mb-1">Bước 4</span>
            Vào lệnh tại OTE / FVG
          </div>
        </div>
      </motion.section>
    </article>
  );
}
