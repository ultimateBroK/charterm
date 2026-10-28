"use client";

import { useState } from "react";
import {
  SlidersIcon,
  ShieldCheckIcon,
  ClockIcon,
  SendIcon,
  PlayIcon,
  TargetIcon,
  CheckIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";

export function EdgeConfigView() {
  // Edge 1: Timing & Killzones
  const [londonOpen, setLondonOpen] = useState(true);
  const [nyAmOpen, setNyAmOpen] = useState(true);
  const [silverBullet, setSilverBullet] = useState(true);
  const [asianDeadZoneSuppressed, setAsianDeadZoneSuppressed] = useState(true);

  // Edge 2: Macro News Blackout Shield
  const [newsBufferMinutes, setNewsBufferMinutes] = useState<number>(30);
  const [blockNfp, setBlockNfp] = useState(true);
  const [blockCpi, setBlockCpi] = useState(true);
  const [blockFomc, setBlockFomc] = useState(true);

  // Edge 3: 9-Point Scorecard Threshold
  const [minScore, setMinScore] = useState<number>(7);
  const [minRr, setMinRr] = useState<number>(2.0);
  const [rejectGradeB, setRejectGradeB] = useState(true);

  // Edge 4: Execution Engine
  const [defaultExecutionModel, setDefaultExecutionModel] = useState<"limit_ce" | "retest" | "confirmation">("limit_ce");
  const [riskPercent, setRiskPercent] = useState<number>(0.5);

  // Edge 5: Integration Bridges
  const [sendTelegramWithChart, setSendTelegramWithChart] = useState(true);
  const [autoMt5Execute, setAutoMt5Execute] = useState(false);

  const handleSave = () => {
    toast.success("Đã lưu cấu hình Lợi Thế Độc Quyền (Proprietary Quant Edge) thành công!");
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto">
      {/* Edge Strategy Overview Card */}
      <LiquidGlass
        variant="hud"
        className="p-4 rounded-xl border border-primary/30 flex items-start gap-3 bg-primary/5"
      >
        <div className="w-10 h-10 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0 mt-0.5">
          <SlidersIcon className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="text-base font-bold text-foreground">
            Khế Ước Thể Chế (Institutional Confluence Triad)
          </h3>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Hệ thống loại bỏ hoàn toàn các chỉ báo bán lẻ trễ hạn (RSI, MACD) và vận hành dựa trên 5 lợi thế độc quyền:
            (1) Dòng tiền phiên Killzone, (2) Đóng băng trước tin tức đỏ, (3) Thước đo khắt khe Grade A (≥7/9 điểm),
            (4) Lệnh Limit CE 50% tối ưu R:R, và (5) Cơ chế xác nhận nến đóng không repaint.
          </p>
        </div>
      </LiquidGlass>

      {/* Grid of 5 Edge Configurations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Card 1: Session & Killzone Timing */}
        <Card className="p-4 rounded-xl border border-border/40 bg-card/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <ClockIcon className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold text-foreground">1. Timing & Killzones</span>
              </div>
              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-400">
                ACTIVE
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Chỉ kích hoạt tín hiệu khi có sự tham gia của tổ chức tài chính lớn.
            </p>

            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span>London Open (13:00–16:00 VN)</span>
                <Switch checked={londonOpen} onCheckedChange={setLondonOpen} />
              </div>
              <div className="flex items-center justify-between">
                <span>New York AM Open (18:30–21:30 VN)</span>
                <Switch checked={nyAmOpen} onCheckedChange={setNyAmOpen} />
              </div>
              <div className="flex items-center justify-between">
                <span>ICT Silver Bullet Window</span>
                <Switch checked={silverBullet} onCheckedChange={setSilverBullet} />
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border/20">
                <span className="text-rose-400">Triệt tiêu phiên Á đi ngang (Asian Dead Zone)</span>
                <Switch checked={asianDeadZoneSuppressed} onCheckedChange={setAsianDeadZoneSuppressed} />
              </div>
            </div>
          </div>
        </Card>

        {/* Card 2: Macro News Blackout Shield */}
        <Card className="p-4 rounded-xl border border-border/40 bg-card/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <ShieldCheckIcon className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-bold text-foreground">2. Lá Chắn Tin Đỏ (News Shield)</span>
              </div>
              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-400">
                ±{newsBufferMinutes} PHÚT
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Đóng băng quét tín hiệu trước và sau tin High-Impact để tránh trượt giá.
            </p>

            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span>Thời gian đệm an toàn:</span>
                <div className="flex gap-1">
                  {[15, 30, 60].map((m) => (
                    <Button
                      key={m}
                      variant={newsBufferMinutes === m ? "default" : "outline"}
                      size="sm"
                      onClick={() => setNewsBufferMinutes(m)}
                      className="h-6 px-2 text-[10px]"
                    >
                      ±{m}m
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span>Chặn tin CPI (Lạm phát Mỹ)</span>
                <Switch checked={blockCpi} onCheckedChange={setBlockCpi} />
              </div>
              <div className="flex items-center justify-between">
                <span>Chặn tin NFP (Bảng lương phi nông nghiệp)</span>
                <Switch checked={blockNfp} onCheckedChange={setBlockNfp} />
              </div>
              <div className="flex items-center justify-between">
                <span>Chặn tin FOMC & Quyết định Lãi suất</span>
                <Switch checked={blockFomc} onCheckedChange={setBlockFomc} />
              </div>
            </div>
          </div>
        </Card>

        {/* Card 3: 9-Point Scorecard Gatekeeper */}
        <Card className="p-4 rounded-xl border border-border/40 bg-card/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TargetIcon className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-foreground">3. Scorecard Thể Chế A+</span>
              </div>
              <Badge className="bg-primary/20 text-primary border-primary/40 text-[10px]">
                GRADE A (≥{minScore}/9)
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Bộ lọc 9 tiêu chí khắt khe: HTF Trend, POI Freshness, MSS, Sweep, R:R ≥ 2.0.
            </p>

            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span>Điểm sàn kích hoạt (Score Threshold):</span>
                <div className="flex gap-1">
                  {[7, 8, 9].map((score) => (
                    <Button
                      key={score}
                      variant={minScore === score ? "default" : "outline"}
                      size="sm"
                      onClick={() => setMinScore(score)}
                      className="h-6 px-2 text-[10px]"
                    >
                      ≥ {score}/9
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span>Tỷ lệ R:R kế hoạch tối thiểu:</span>
                <div className="flex gap-1">
                  {[1.5, 2.0, 3.0].map((rr) => (
                    <Button
                      key={rr}
                      variant={minRr === rr ? "default" : "outline"}
                      size="sm"
                      onClick={() => setMinRr(rr)}
                      className="h-6 px-2 text-[10px]"
                    >
                      1:{rr}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-border/20">
                <span className="text-muted-foreground">Từ chối toàn bộ Grade B (&lt;7) & C</span>
                <Switch checked={rejectGradeB} onCheckedChange={setRejectGradeB} />
              </div>
            </div>
          </div>
        </Card>

        {/* Card 4: Limit CE 50% Execution Engine */}
        <Card className="p-4 rounded-xl border border-border/40 bg-card/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <SlidersIcon className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-foreground">4. Khớp Lệnh & Quản Trị Vốn</span>
              </div>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                {defaultExecutionModel}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Không FOMO giá thị trường. Khớp tại 50% FVG/OB Consequent Encroachment.
            </p>

            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span>Mô hình thực thi ưu tiên:</span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "limit_ce", label: "Limit CE 50%" },
                      { id: "retest", label: "Retest" },
                    ] as const
                  ).map((m) => (
                    <Button
                      key={m.id}
                      variant={defaultExecutionModel === m.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setDefaultExecutionModel(m.id)}
                      className="h-6 px-2 text-[10px]"
                    >
                      {m.label}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span>Rủi ro mỗi lệnh (% Balance):</span>
                <div className="flex gap-1">
                  {[0.25, 0.5, 1.0].map((r) => (
                    <Button
                      key={r}
                      variant={riskPercent === r ? "default" : "outline"}
                      size="sm"
                      onClick={() => setRiskPercent(r)}
                      className="h-6 px-2 text-[10px]"
                    >
                      {r}%
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Card 5: Automation Bridges (Telegram & MT5) */}
      <Card className="p-4 rounded-xl border border-border/40 bg-card/70">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <SendIcon className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">5. Tự Động Hóa Dispatch & MT5 Execution</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mb-3">
          Cấu hình kết nối thông báo Telegram và đẩy lệnh tự động sang MT5 MCP Client.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-background/50 border border-border/20 flex items-center justify-between">
            <div>
              <div className="font-semibold text-foreground">Gửi Biểu Đồ Kèm Tín Hiệu Telegram</div>
              <div className="text-[11px] text-muted-foreground">Render hình ảnh nến Sharp chuyên nghiệp</div>
            </div>
            <Switch checked={sendTelegramWithChart} onCheckedChange={setSendTelegramWithChart} />
          </div>

          <div className="p-3 rounded-lg bg-background/50 border border-border/20 flex items-center justify-between">
            <div>
              <div className="font-semibold text-rose-400">Tự Động Đặt Lệnh Chờ MT5</div>
              <div className="text-[11px] text-muted-foreground">Chỉ kích hoạt khi đạt Grade A và có kết nối MT5</div>
            </div>
            <Switch checked={autoMt5Execute} onCheckedChange={setAutoMt5Execute} />
          </div>
        </div>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} className="gap-2 px-6">
          <CheckIcon className="w-4 h-4" />
          <span>Lưu Cấu Hình Lợi Thế</span>
        </Button>
      </div>
    </div>
  );
}
