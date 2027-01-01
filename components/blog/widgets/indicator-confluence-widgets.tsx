"use client";

import { useMemo, useState } from "react";
import { CheckCircle2Icon, ClockIcon } from "lucide-react";
import { ArticleCard, ArticleParagraph } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Progress } from "@/components/panelui/progress";
import { cn } from "@/lib/utils";

type ScorecardItem = {
  id: string;
  layer: string;
  title: string;
  detail: string;
  defaultChecked: boolean;
};

const SCORECARD_ITEMS: ScorecardItem[] = [
  {
    id: "bias_mtf",
    layer: "Lớp 1, Bias",
    title: "1. Đồng thuận MTF >= 75% & Thuận EMA 89",
    detail: "H4/H1 cùng hướng lệnh; nếu đánh đảo chiều phải nằm tại vùng HTF cực trị.",
    defaultChecked: true,
  },
  {
    id: "htf_location",
    layer: "Lớp 2, Location",
    title: "2. Chạm vùng giá trị HTF (PDH/PDL, PWH/PWL hoặc VWAP/Pivot)",
    detail: "Không mở lệnh lơ lửng giữa khoảng trống; giá phải phản ứng tại mốc định lượng.",
    defaultChecked: true,
  },
  {
    id: "liquidity_sweep",
    layer: "Lớp 3, Liquidity",
    title: "3. Đã có Sweep thanh khoản (EQH/EQL, Asia H/L, PDH/PDL)",
    detail: "Xuất hiện wick_1bar hoặc reclaim_2bar xác nhận phe yếu đã bị rũ bỏ.",
    defaultChecked: true,
  },
  {
    id: "fresh_ob",
    layer: "Lớp 3, Execution",
    title: "4. Order Block / Breaker Block tươi + Displacement & FVG",
    detail: "Khối OB/BB chưa bị test trước đó và được tạo ra bởi xung lực nến thân dài.",
    defaultChecked: true,
  },
  {
    id: "entry_ce",
    layer: "Lớp 3, Execution",
    title: "5. Điểm vào chuẩn 50% Mean Threshold / FVG CE",
    detail: "Kiên nhẫn chờ giá hồi về vùng Discount (BUY) hoặc Premium (SELL) để tối ưu SL.",
    defaultChecked: true,
  },
  {
    id: "killzone",
    layer: "Lớp 4, Timing",
    title: "6. Nằm trong cửa sổ ICT Killzone (London hoặc NY AM/PM)",
    detail: "Tránh khung giờ chuyển giao Á-Âu thanh khoản thấp và giờ rollover.",
    defaultChecked: true,
  },
  {
    id: "market_break_clear",
    layer: "Lớp 4, Timing",
    title: "7. Sạch tin đỏ & Không vướng Market Break (>= 12h)",
    detail: "Không mở lệnh sát giờ công bố CPI/NFP/FOMC hoặc ngay trước giờ đóng cửa cuối tuần.",
    defaultChecked: true,
  },
  {
    id: "rr_ratio",
    layer: "Quản trị rủi ro",
    title: "8. Tỷ lệ R:R tối thiểu >= 2,0:1 (TP trước bể đối diện)",
    detail: "Đường tới Pivot R1/R2 hoặc PDH/PDL thông thoáng, không bị tường HTF chặn ngay sát Entry.",
    defaultChecked: true,
  },
  {
    id: "safe_sl_cap",
    layer: "Quản trị rủi ro",
    title: "9. SL ngoài vùng SL Exposure & Rủi ro <= 0,5% (Chưa chạm trần ngày)",
    detail: "SL giấu sau râu sweep/OB + đệm ATR; tổng lệnh ngày <= 3 và chưa mất quá 1,5% ngày.",
    defaultChecked: false,
  },
];

const EXPECTANCY_SCENARIOS = [
  {
    combo: "1 chỉ báo đơn (RSI hoặc EMA cắt)",
    wr: "31%",
    rr: "1:1,5",
    exp: "-0,23R / lệnh",
    after60: "-13,5R (-6,75%)",
    verdict: "Kỳ vọng âm: càng đánh nhiều càng bào tài khoản",
  },
  {
    combo: "3 chỉ báo trùng lớp (RSI + Stoch + MACD)",
    wr: "33%",
    rr: "1:1,6",
    exp: "-0,14R / lệnh",
    after60: "-8,5R (-4,25%)",
    verdict: "Ảo giác xác nhận: vào trễ, SL rộng, TP hẹp",
  },
  {
    combo: "4 lớp hợp lưu nhưng cắt non bằng tay",
    wr: "43%",
    rr: "1:1,1",
    exp: "-0,10R / lệnh",
    after60: "-5,8R (-2,90%)",
    verdict: "Lấy mất toàn bộ phần thưởng R:R của hệ thống tốt",
  },
  {
    combo: "4 lớp trực giao + Set & Forget (>= 7/9 điểm)",
    wr: "43%",
    rr: "1:2,5",
    exp: "+0,51R / lệnh",
    after60: "+30,3R (+15,15%)",
    verdict: "Đậu Phase 1 (+8%) quanh lệnh #32, rút thưởng bền vững",
  },
];

const FIVE_TRAPS = [
  {
    num: 1,
    badge: "red" as const,
    title: "Bật chế độ Full 9 chỉ báo rồi đứng hình vì xung đột",
    body: "Khi màn hình phủ kín đường VWAP, Pivot R1–R5, EMA 89, hàng loạt hộp OB và nhãn Killzone, bất kỳ vùng giá nào cũng có một đường nằm gần đó. Hệ quả là bạn luôn tìm thấy lý do để sợ hãi, bỏ lỡ kèo chuẩn hoặc vào lệnh khi xung lực đã kết thúc. Quy tắc: chỉ dùng tối đa 1 preset theo từng bước.",
  },
  {
    num: 2,
    badge: "amber" as const,
    title: "Nhân bản cùng một lớp thông tin (Ảo giác đa cộng tuyến)",
    body: "Đặt 3 chỉ báo dao động động lượng (như RSI, Stochastic, MACD) cạnh nhau không tạo ra 3 phiếu xác nhận độc lập, vì cả 3 chỉ đang vẽ lại cùng một biến tốc độ giá quá khứ dưới 3 góc nhìn khác nhau. Hợp lưu thật phải kết hợp 4 câu hỏi khác nhau: Xu hướng (MTF/EMA) + Vị trí (HTF/VWAP) + Thanh khoản (OB/Sweep) + Giờ (Killzone).",
  },
  {
    num: 3,
    badge: "red" as const,
    title: "Đặt Stop Loss ngay trên mũi bể thanh khoản (Lỗi SL Exposure)",
    body: "Nhiều trader tìm đúng Order Block nhưng lại đặt SL sát rạt ngay dưới đáy Equal Lows (EQL) hoặc PDL cách đó chỉ vài pip. Thuật toán săn thanh khoản thường chọc xuyên qua mốc đó đúng 5–10 pip rồi mới đảo chiều. Luôn đẩy SL ra ngoài ranh giới bể thanh khoản cộng thêm 0,25 ATR.",
  },
  {
    num: 4,
    badge: "blue" as const,
    title: "Đánh theo tín hiệu Order Block ở khung giờ thanh khoản chết",
    body: "Một khối +OB rất đẹp hình thành lúc 12:00 trưa VN (giữa khoảng nghỉ Á–Âu) hoặc 02:00 sáng (cuối phiên Mỹ) không có dòng tiền tổ chức đứng sau để đẩy giá đi xa. Kèo hợp lưu chỉ có xác suất cao khi kích hoạt trong London hoặc NY AM/PM Killzone.",
  },
  {
    num: 5,
    badge: "amber" as const,
    title: "Dùng chỉ báo để biện minh cho việc dời SL và cắt lãi non",
    body: "Thấy giá chạm đường R1 hoặc EMA 89 trên khung M1 rồi vội đóng tay lệnh đang hướng tới +3R ở H1 là cách nhanh nhất biến hệ thống có kỳ vọng dương (+0,51R) thành lỗ ròng. Khi đã chấm >= 7/9 điểm và bấm lệnh, hãy khóa kịch bản Set & Forget đến khi chạm SL hoặc TP.",
  },
];

const DAILY_ROUTINE_STEPS = [
  {
    step: "Bước 1, 13:30 VN (Trước London 30 phút)",
    preset: "clean → trend_mtf",
    action: "Kiểm tra bảng MTF Dashboard trên các cặp chính (XAUUSD, EURUSD, GBPUSD). Chọn tối đa 2 mã có đồng thuận >= 75% hoặc cấu trúc H4/H1 sạch nhất trong ngày.",
  },
  {
    step: "Bước 2, 13:45 VN (Chọn Combo theo bối cảnh)",
    preset: "trend_pullback / range_reversion",
    action: "Nếu đồng thuận >= 75% dùng trend_pullback; nếu MTF báo hasConflict chuyển sang range_reversion hoặc sweep_reversal để đánh dấu PDH/PDL, Asia H/L và kiểm tra tin đỏ.",
  },
  {
    step: "Bước 3, 14:00 – 17:00 VN (London) & 20:30 – 23:00 VN (NY AM)",
    preset: "trend_pullback / sweep_reversal",
    action: "Chờ giá quét bể thanh khoản (Sweep) hoặc hồi về 50% Mean Threshold của +OB/-OB hợp lưu VWAP/Pivot trên khung M15/M5.",
  },
  {
    step: "Bước 4, Trước khi bấm nút đặt lệnh",
    preset: "smc_pro (30 giây kiểm tra)",
    action: "Chấm điểm A+ Scorecard >= 7/9, xác nhận R:R >= 2,0:1, kiểm tra SL Exposure không vướng EQH/EQL và tính lot theo 0,25%–0,50% vốn.",
  },
  {
    step: "Bước 5, Sau khi lệnh khớp & cuối ngày",
    preset: "clean (Set & Forget)",
    action: "Giữ nguyên SL/TP gốc (Set & Forget). Cuối ngày đối chiếu nhật ký thực tế với kết quả Shadow và dừng nếu chạm trần 3 lệnh/ngày hoặc -2R.",
  },
];


function ConfluenceScorecardLab() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, item.defaultChecked])),
  );

  const score = useMemo(
    () => SCORECARD_ITEMS.reduce((acc, item) => acc + (checked[item.id] ? 1 : 0), 0),
    [checked],
  );

  const gradeInfo = useMemo(() => {
    if (score >= 8) {
      return {
        grade: "A+, THIẾT LẬP VÀNG",
        badgeVariant: "success" as const,
        progressColor: "success" as const,
        riskText: "0,50% vốn (Full size chuẩn quỹ)",
        presetText: "Dùng trend_pullback (hoặc sweep_reversal) đặt Limit 50% MT hoặc Retest, giữ nguyên TP 2,5R–3,5R.",
        summary: "Đủ chuẩn thực thi tự động (MIN_EXECUTABLE_SCORE = 8/9): cả 4 lớp Xu hướng, Vị trí, Thanh khoản và Thời điểm đều đồng pha.",
      };
    }
    if (score === 7) {
      return {
        grade: "A, ĐỦ CHUẨN VÀO LỆNH",
        badgeVariant: "info" as const,
        progressColor: "info" as const,
        riskText: "0,25% – 0,35% vốn (Giảm nhẹ kích thước)",
        presetText: "Yêu cầu nến M5 xác nhận (confirmation) trước khi vào, chốt 50% tại TP1.",
        summary: "Đạt ngưỡng tối thiểu 7/9 để vào lệnh có kỷ luật. Nếu thiếu tiêu chí an toàn SL hoặc Risk, hãy chỉnh lại SL/Lot trước khi gửi lệnh.",
      };
    }
    if (score >= 5) {
      return {
        grade: "B, CHỜ THÊM HỢP LƯU",
        badgeVariant: "warning" as const,
        progressColor: "warning" as const,
        riskText: "0% (Chỉ quan sát và đặt Alert)",
        presetText: "Chuyển sang trend_mtf hoặc sweep_reversal để chờ giá hồi về POI hoặc quét thanh khoản.",
        summary: "Thiết lập chưa đủ 4 lớp trực giao. Vào lệnh ở mức 5–6 điểm là nguyên nhân chính kéo Win Rate xuống dưới 35%.",
      };
    }
    return {
      grade: "C, BỎ QUA",
      badgeVariant: "destructive" as const,
      progressColor: "destructive" as const,
      riskText: "0% (Đóng chart)",
      presetText: "Giữ clean hoặc nghỉ ngoài Killzone.",
      summary: "Thiếu cả xu hướng lẫn điểm tựa thanh khoản. Đứng ngoài bảo toàn vốn cũng là một quyết định kiếm tiền.",
    };
  }, [score]);

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const applyPresetState = (mode: "aplus" | "weak" | "reset") => {
    if (mode === "aplus") {
      setChecked(Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, true])));
      return;
    }
    if (mode === "weak") {
      setChecked(
        Object.fromEntries(
          SCORECARD_ITEMS.map((item, idx) => [item.id, idx === 0 || idx === 3 || idx === 5 || idx === 7]),
        ),
      );
      return;
    }
    setChecked(Object.fromEntries(SCORECARD_ITEMS.map((item) => [item.id, item.defaultChecked])));
  };

  return (
    <ArticleCard variant="emerald" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Interactive Pre-Trade Gate, Thang chấm 9 điểm A+
          </div>
          <h4 className="font-serif text-base sm:text-lg font-semibold text-foreground mt-0.5">
            Bộ chấm điểm Hợp lưu trước khi mở lệnh
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="xs" variant="outline" onClick={() => applyPresetState("aplus")}>
            Kịch bản 9/9 A+
          </Button>
          <Button size="xs" variant="outline" onClick={() => applyPresetState("weak")}>
            Kịch bản thiếu lớp (4/9)
          </Button>
          <Button size="xs" variant="ghost" onClick={() => applyPresetState("reset")}>
            Mặc định (8/9)
          </Button>
        </div>
      </div>

      <div className="rounded-xl border border-border-subtle bg-muted/30 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
              {score} / 9
            </span>
            <Badge variant={gradeInfo.badgeVariant} size="sm" className="font-mono">
              {gradeInfo.grade}
            </Badge>
          </div>
          <div className="text-xs font-mono text-muted-foreground">
            Khối lượng khuyến nghị: <strong className="text-foreground">{gradeInfo.riskText}</strong>
          </div>
        </div>

        <Progress
          value={(score / 9) * 100}
          color={gradeInfo.progressColor}
          size="md"
          label="Mức độ hội tụ 4 lớp chỉ báo"
          valueLabel={`${Math.round((score / 9) * 100)}%`}
        />

        <p className="text-xs sm:text-sm text-foreground leading-relaxed">{gradeInfo.summary}</p>
        <p className="text-xs font-mono text-muted-foreground">
          Hành động khuyến nghị: <span className="text-foreground">{gradeInfo.presetText}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {SCORECARD_ITEMS.map((item) => {
          const isOn = Boolean(checked[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggleItem(item.id)}
              className={cn(
                "text-left rounded-xl border p-3 transition-colors space-y-1.5 cursor-pointer",
                isOn
                  ? "border-primary/45 bg-primary/8"
                  : "border-border-subtle bg-card hover:bg-muted/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-micro font-mono uppercase tracking-wider text-muted-foreground">
                  {item.layer}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px] font-mono font-semibold",
                    isOn ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                  )}
                >
                  <CheckCircle2Icon className="size-3.5" />
                  <span>{isOn ? "Đạt" : "Chưa"}</span>
                </span>
              </div>
              <div className="text-xs font-semibold text-foreground leading-snug">{item.title}</div>
              <div className="text-[11px] text-muted-foreground leading-relaxed">{item.detail}</div>
            </button>
          );
        })}
      </div>
    </ArticleCard>
  );
}


export { ConfluenceScorecardLab };

export function IndicatorFourLayersGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ArticleCard variant="blue">
            <h4 className="font-serif text-base font-semibold text-foreground">
              1. Độ dài Swing thích ứng &amp; Bộ lọc Mean Threshold 50%
            </h4>
            <ArticleParagraph>
              Khi tính <strong>Order Blocks (+OB/-OB)</strong> và <strong>Breaker Blocks (+BB/-BB)</strong>, Charterm không dùng một thông số lookback cố định cho mọi khung thời gian. Khung ngắn (M1–M15) dùng <code>swingLen = 3</code> để bắt kịp nhịp đảo chiều phiên; M30–H1 dùng <code>swingLen = 4</code>; từ H4 trở lên dùng <code>swingLen = 5</code> để lọc nhiễu râu nến. Đường <strong>50% Mean Threshold (MT)</strong> ở chính giữa khối OB đóng vai trò mốc cân bằng để nâng tỷ lệ R:R thay vì đặt lệnh mù quáng ở mép ngoài.
            </ArticleParagraph>
          </ArticleCard>

          <ArticleCard variant="amber">
            <h4 className="font-serif text-base font-semibold text-foreground">
              2. Bể thanh khoản 4 trạng thái &amp; Cảnh báo SL Exposure
            </h4>
            <ArticleParagraph>
              Thay vì chỉ vẽ vài đường ngang tĩnh, <strong>Liquidity Sweeps</strong> phân biệt rõ 2 cơ chế quét: <code>wick_1bar</code> (chọc râu rút chân ngay trong 1 nến) và <code>reclaim_2bar</code> (phá giả rồi nến kế tiếp đóng ngược lại vào vùng cũ). Đồng thời, cơ chế <strong>SL Exposure</strong> tự động đối chiếu Stop Loss của vị thế đang mở với các bể <code>EQH/EQL/PDH/PDL</code> để cảnh báo nếu SL của bạn đang đặt làm mồi cho cú quét tiếp theo.
            </ArticleParagraph>
          </ArticleCard>
        </div>
  );
}

export function IndicatorPresetsGrid() {
  return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <ArticleCard variant="default">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 1, Chỉ bật Nến Trơn (Tắt hết 3 nút)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Nếu chỉ nhìn nến trơn từ 06:00 đến 09:00, bạn chỉ thấy giá đi ngang quanh <code>2638–2644</code> rồi bất ngờ sập mạnh xuyên <code>2635</code> lúc 08:30–09:00. Phần lớn trader thiếu bản đồ sẽ bán đuổi theo cây nến đỏ lúc 08:30 hoặc hoảng loạn khi thấy cú giật ngược lúc 09:00.
            </p>
          </ArticleCard>

          <ArticleCard variant="blue">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 2, Bật lớp HTF / VWAP &amp; Pivot
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Đường <code>PDL (2634.50)</code> lập tức giải thích lý do giá lao xuống vùng <code>2634</code>: đó là bể dừng lỗ của người mua ngày hôm trước. Phía trên, cụm <code>VWAP &amp; Pivot P (2638.20)</code> định vị trục cân bằng ngày, còn <code>R1 (2650.50)</code> và <code>PDH (2662.50)</code> vạch sẵn 2 mốc chốt lời tự nhiên.
            </p>
          </ArticleCard>

          <ArticleCard variant="amber">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 3, Bật +OB 50% MT (2636.20–2639.80)
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Sau khi nến 09:15–09:30 phóng mạnh tạo Displacement và phá cấu trúc lên <code>2649.80</code>, hệ thống khóa được khối <strong>Bullish +OB</strong> có đường <strong>50% MT tại 2638.00</strong>, trùng khít với đường VWAP và Pivot P (<code>2638.20</code>). Ba thước đo độc lập hội tụ về cùng một vùng giá rộng chưa tới $2.
            </p>
          </ArticleCard>

          <ArticleCard variant="emerald">
            <h4 className="font-serif text-sm sm:text-base font-semibold text-foreground">
              Bước 4, Bật Sweep &amp; Thực thi SL/TP
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Cây nến lúc 09:00 đã quét sạch thanh khoản dưới PDL (<code>sweepExtreme = 2631.80</code>). Khi giá hồi về vùng hợp lưu lúc 10:15, lệnh BUY tại <code>2638.50</code> đặt <strong>SL an toàn ở 2630.50</strong> (dưới mũi râu sweep $1,30, rủi ro $8/oz). Đạt TP1 ở <code>2650.50</code> (+1,5R → dời BE) và chạm TP2 ở <code>2662.50</code> (+3,0R) vào đầu phiên NY AM.
            </p>
          </ArticleCard>
        </div>
  );
}

export function IndicatorRoutineCard() {
  return (
        <ArticleCard variant="default" className="space-y-3">
          {DAILY_ROUTINE_STEPS.map((item) => (
            <div
              key={item.step}
              className="flex flex-col sm:flex-row sm:items-start gap-2.5 pb-3 last:pb-0 border-b last:border-b-0 border-border-subtle"
            >
              <div className="sm:w-64 shrink-0 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ClockIcon className="size-3.5 text-primary shrink-0" />
                  <span>{item.step}</span>
                </div>
                <Badge variant="outline" size="sm" className="font-mono text-[11px]">
                  Preset: {item.preset}
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{item.action}</p>
            </div>
          ))}
        </ArticleCard>
  );
}
