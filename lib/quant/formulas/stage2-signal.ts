import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";

export const stage2Formulas: FormulaDefinition[] = [
  {
    id: "2.1",
    stageId: 2,
    name: "Price Z-Score",
    nameVi: "Z-Score Độ Lệch Giá",
    formulaLatex: "z_t = \\frac{P_t - \\mu_n}{\\sigma_n}",
    summary: "Standardized distance of current price from its n-period rolling moving average.",
    summaryVi: "Khoảng cách chuẩn hóa của giá hiện tại so với đường trung bình di động n chu kỳ.",
    example: "P_t = 2050, μ_20 = 2020, σ_20 = 15 -> z = (2050 - 2020) / 15 = +2.00",
    failsWhen: "Trending markets with persistent regime shifts where mean reversion assumptions fail.",
    failsWhenVi: "Thị trường có xu hướng mạnh kéo dài, giả định giá quay về trung bình bị phá vỡ.",
    inputParams: [
      { key: "period", label: "Rolling Period (n)", labelVi: "Chu kỳ mẫu (n)", defaultValue: 20, min: 5, max: 200 },
      { key: "priceOverride", label: "Price Override (0 = Live)", labelVi: "Thử nghiệm mức giá (0 = Giá thực)", defaultValue: 0, min: 0, max: 1000000, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = Math.min(params.period || 20, ctx.bars.length);
      if (ctx.bars.length < 5) {
        return { value: 0, numericValue: 0, formatted: "0.00", status: "neutral", note: "Insufficient bars" };
      }

      const closes = ctx.bars.slice(-period).map((b) => b.close);
      const lastClose = closes[closes.length - 1] ?? 0;
      const curPrice =
        params.priceOverride && params.priceOverride > 0
          ? params.priceOverride
          : (ctx.currentPrice ?? lastClose);
      const mean = closes.reduce((a, b) => a + b, 0) / closes.length;
      const variance = closes.reduce((acc, c) => acc + Math.pow(c - mean, 2), 0) / (closes.length - 1);
      const sigma = Math.sqrt(variance) || 0.0001;

      const z = (curPrice - mean) / sigma;
      const status = Math.abs(z) > 2.5 ? "warning" : "ok";
      return {
        value: z,
        numericValue: z,
        formatted: `${z > 0 ? "+" : ""}${z.toFixed(2)}σ`,
        status,
        note: `Current: ${curPrice.toFixed(2)}, μ=${mean.toFixed(2)}, σ=${sigma.toFixed(2)}`,
        noteVi: `Giá: ${curPrice.toFixed(2)}, μ=${mean.toFixed(2)}, σ=${sigma.toFixed(2)}`,
        details: { zScore: z, currentPrice: curPrice, mean, sigma, period },
      };
    },
  },
  {
    id: "2.2",
    stageId: 2,
    name: "Exponential Moving Average (EMA)",
    nameVi: "Đường Trung Bình Hàm Mũ (EMA)",
    formulaLatex: "EMA_t = \\alpha P_t + (1 - \\alpha) EMA_{t-1}, \\quad \\alpha = \\frac{2}{n+1}",
    summary: "Smooth directional filter with exponential memory decay giving weight α to newest price.",
    summaryVi: "Bộ lọc xu hướng mượt với hệ số suy giảm hàm mũ gán trọng số α cho mức giá mới nhất.",
    example: "n = 20 -> α = 2/21 ≈ 0.0952. Smoothly tracks trend without severe lag.",
    failsWhen: "Whipsaw choppy consolidation ranges where moving average crosses produce consecutive false signals.",
    failsWhenVi: "Thị trường đi ngang biên hẹp tạo nhiều tín hiệu cắt giả liên tiếp gây mòn tài khoản.",
    inputParams: [
      { key: "period", label: "EMA Period (n)", labelVi: "Chu kỳ EMA (n)", defaultValue: 20, min: 2, max: 200 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = params.period || 20;
      if (ctx.bars.length < 2) {
        return { value: 0, numericValue: 0, formatted: "0.00", status: "neutral", note: "Insufficient bars" };
      }

      const alpha = 2 / (period + 1);
      let ema = ctx.bars[0]!.close;
      for (let i = 1; i < ctx.bars.length; i++) {
        ema = alpha * ctx.bars[i]!.close + (1 - alpha) * ema;
      }

      const lastClose = ctx.bars[ctx.bars.length - 1]!.close;
      const diffPct = ((lastClose - ema) / ema) * 100;

      return {
        value: ema,
        numericValue: ema,
        formatted: `${ema.toFixed(2)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`,
        status: "ok",
        note: `EMA(${period}) α=${alpha.toFixed(4)}`,
        noteVi: `EMA(${period}) α=${alpha.toFixed(4)}`,
        details: { ema, lastClose, diffPct, alpha, period },
      };
    },
  },
  {
    id: "2.3",
    stageId: 2,
    name: "Momentum 12-1",
    nameVi: "Động Lượng Trung Hạn (12-1 Momentum)",
    formulaLatex: "\\text{Mom}_{12-1} = \\frac{P_{t-21}}{P_{t-252}} - 1",
    summary: "Jegadeesh-Titman classical cross-sectional momentum skipping immediate past month (21 bars) to avoid 1-month reversal.",
    summaryVi: "Động lượng cổ điển Jegadeesh-Titman loại bỏ tháng gần nhất (21 nến) để tránh hiện tượng hồi giá ngắn hạn.",
    example: "P_{t-21} = 2100, P_{t-252} = 1800 -> Mom = (2100/1800) - 1 = +16.67%",
    failsWhen: "Violent momentum crashes at major macro turning points when market leadership rotates sharply.",
    failsWhenVi: "Giai đoạn thị trường đảo chiều vĩ mô gắt gao khiến dòng tiền xoay trục đột ngột.",
    inputParams: [
      { key: "shortLag", label: "Skip Recent (bars)", labelVi: "Bỏ qua nến gần", defaultValue: 21, min: 1, max: 50 },
      { key: "longLag", label: "Lookback (bars)", labelVi: "Chu kỳ nhìn lại", defaultValue: 120, min: 25, max: 500 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const shortLag = Math.min(params.shortLag || 21, Math.floor(ctx.bars.length / 4));
      const longLag = Math.min(params.longLag || 120, ctx.bars.length - 1);

      if (ctx.bars.length <= shortLag + 5) {
        return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral", note: "Insufficient bars" };
      }

      const pShort = ctx.bars[ctx.bars.length - 1 - shortLag]?.close ?? 0;
      const pLong = ctx.bars[Math.max(0, ctx.bars.length - 1 - longLag)]?.close ?? 0;

      if (pLong <= 0 || pShort <= 0) {
        return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral" };
      }

      const mom = (pShort / pLong) - 1;
      const status = mom > 0.05 ? "ok" : mom < -0.05 ? "warning" : "neutral";

      return {
        value: mom,
        numericValue: mom,
        formatted: `${(mom * 100).toFixed(2)}%`,
        status,
        note: `P(t-${shortLag})=${pShort.toFixed(2)} vs P(t-${longLag})=${pLong.toFixed(2)}`,
        noteVi: `Giá t-${shortLag}: ${pShort.toFixed(2)} so với t-${longLag}: ${pLong.toFixed(2)}`,
        details: { mom, pShort, pLong, shortLag, longLag },
      };
    },
  },
  {
    id: "2.4",
    stageId: 2,
    name: "Relative Strength Index (RSI)",
    nameVi: "Chỉ Số Sức Mạnh Tương Đối (RSI)",
    formulaLatex: "RSI = 100 - \\frac{100}{1 + RS}, \\quad RS = \\frac{\\text{AvgGain}_{14}}{\\text{AvgLoss}_{14}}",
    summary: "Wilder's 14-period bounded oscillator measuring internal speed and magnitude of directional price movements.",
    summaryVi: "Dao động giới hạn 14 chu kỳ của Wilder đo lường tốc độ và cường độ dịch chuyển giá nội tại.",
    example: "AvgGain = 1.2, AvgLoss = 0.4 -> RS = 3.0 -> RSI = 100 - 100/4 = 75.0 (Overbought)",
    failsWhen: "Strong parabolic trends where RSI remains pegged in overbought/oversold (>80 / <20) for months.",
    failsWhenVi: "Xu hướng parabol mạnh khi RSI duy trì ở vùng quá mua/quá bán liên tục khiến bắt đỉnh đáy thua lỗ.",
    inputParams: [
      { key: "period", label: "RSI Period", labelVi: "Chu kỳ RSI", defaultValue: 14, min: 2, max: 50 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = params.period || 14;
      if (ctx.bars.length <= period + 1) {
        return { value: 50, numericValue: 50, formatted: "50.00", status: "neutral", note: "Insufficient bars" };
      }

      const gains: number[] = [];
      const losses: number[] = [];
      for (let i = 1; i < ctx.bars.length; i++) {
        const diff = ctx.bars[i]!.close - ctx.bars[i - 1]!.close;
        gains.push(diff > 0 ? diff : 0);
        losses.push(diff < 0 ? -diff : 0);
      }

      let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
      let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;

      for (let i = period; i < gains.length; i++) {
        avgGain = (avgGain * (period - 1) + gains[i]!) / period;
        avgLoss = (avgLoss * (period - 1) + losses[i]!) / period;
      }

      let rsi = 50;
      if (avgLoss === 0) {
        rsi = avgGain === 0 ? 50 : 100;
      } else {
        const rs = avgGain / avgLoss;
        rsi = 100 - 100 / (1 + rs);
      }

      const status = rsi >= 70 || rsi <= 30 ? "warning" : "ok";

      return {
        value: rsi,
        numericValue: rsi,
        formatted: rsi.toFixed(2),
        status,
        note: rsi >= 70 ? "Overbought zone" : rsi <= 30 ? "Oversold zone" : "Equilibrium zone",
        noteVi: rsi >= 70 ? "Vùng quá mua" : rsi <= 30 ? "Vùng quá bán" : "Vùng cân bằng",
        details: { rsi, avgGain, avgLoss, period },
      };
    },
  },
  {
    id: "2.5",
    stageId: 2,
    name: "Order Book Imbalance",
    nameVi: "Mất Cân Đối Sổ Lệnh (OFI / Imbalance)",
    formulaLatex: "I = \\frac{Q_{\\text{bid}} - Q_{\\text{ask}}}{Q_{\\text{bid}} + Q_{\\text{ask}}} \\in [-1, +1]",
    summary: "Normalized structural liquidity imbalance between best bid volume and best ask volume.",
    summaryVi: "Độ lệch thanh khoản cấu trúc chuẩn hóa giữa khối lượng chờ mua và khối lượng chờ bán tốt nhất.",
    example: "Q_bid = 120 lots, Q_ask = 40 lots -> I = (120 - 40) / 160 = +0.50 (Bullish liquidity pressure)",
    failsWhen: "Spoofing or iceberg orders placed by institutional algorithms to fake book pressure.",
    failsWhenVi: "Lệnh ảo spoofing hoặc lệnh tảng băng iceberg của HFT thao túng áp lực hiển thị sổ lệnh.",
    inputParams: [
      { key: "bidDepth", label: "Bid Quantity (Q_bid)", labelVi: "Khối lượng Bid", defaultValue: 100, min: 1, max: 100000 },
      { key: "askDepth", label: "Ask Quantity (Q_ask)", labelVi: "Khối lượng Ask", defaultValue: 80, min: 1, max: 100000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let qBid = params.bidDepth ?? 100;
      let qAsk = params.askDepth ?? 80;

      if (ctx.orderBookProxy) {
        qBid = ctx.orderBookProxy.bidDepth || qBid;
        qAsk = ctx.orderBookProxy.askDepth || qAsk;
      }

      const denom = qBid + qAsk;
      if (denom <= 0) {
        return { value: 0, numericValue: 0, formatted: "0.00", status: "neutral" };
      }

      const imbalance = (qBid - qAsk) / denom;
      const status = Math.abs(imbalance) > 0.4 ? "warning" : "ok";

      return {
        value: imbalance,
        numericValue: imbalance,
        formatted: `${imbalance > 0 ? "+" : ""}${imbalance.toFixed(3)}`,
        status,
        note: imbalance > 0.2 ? "Bid skew (buying pressure)" : imbalance < -0.2 ? "Ask skew (selling pressure)" : "Neutral depth",
        noteVi: imbalance > 0.2 ? "Lực mua áp đảo trên sổ lệnh" : imbalance < -0.2 ? "Lực bán áp đảo trên sổ lệnh" : "Thanh khoản cân bằng",
        details: { imbalance, qBid, qAsk },
      };
    },
  },
  {
    id: "2.6",
    stageId: 2,
    name: "Funding Rate / Carry APR",
    nameVi: "Lợi Suất Carry & Funding Rate Hóa Năm",
    formulaLatex: "\\text{APR} = \\text{FundingRate}_{8\\text{h}} \\times 3 \\times 365",
    summary: "Annualized cost-of-carry / funding yield from perpetual swap contracts or central bank interest differentials.",
    summaryVi: "Lợi suất carry hoặc funding rate hợp đồng hoán đổi vĩnh viễn quy đổi theo năm hóa.",
    example: "Funding 8h = +0.01% -> APR = 0.01% * 3 * 365 = +10.95% APR",
    failsWhen: "Negative funding squeeze where short carry positions face sudden violent upward price appreciation.",
    failsWhenVi: "Bẫy siết vị thế (short squeeze) khi ăn funding carry nhưng thua lỗ nặng từ biến động giá giao ngay.",
    inputParams: [
      { key: "funding8hPct", label: "8h Funding Rate (%)", labelVi: "Funding Rate 8h (%)", defaultValue: 0.01, min: -1.0, max: 1.0, step: 0.005 },
    ],
    compute: (params): QuantFormulaResult => {
      const rate8h = (params.funding8hPct ?? 0.01) / 100;
      const apr = rate8h * 3 * 365;

      return {
        value: apr,
        numericValue: apr,
        formatted: `${(apr * 100).toFixed(2)}% APR`,
        status: Math.abs(apr) > 0.3 ? "warning" : "ok",
        note: `8h rate: ${(rate8h * 100).toFixed(4)}% -> Annualized: ${(apr * 100).toFixed(2)}%`,
        noteVi: `Tỷ lệ 8h: ${(rate8h * 100).toFixed(4)}% -> Năm hóa: ${(apr * 100).toFixed(2)}%`,
        details: { rate8h, apr },
      };
    },
  },
];
