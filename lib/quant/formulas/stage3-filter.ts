import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";

export const stage3Formulas: FormulaDefinition[] = [
  {
    id: "3.1",
    stageId: 3,
    name: "t-Statistic of Returns",
    nameVi: "Thống Kê t-Stat Lợi Nhuận",
    formulaLatex: "t = \\frac{\\bar{r}}{\\sigma / \\sqrt{n}}",
    summary: "Hypothesis test checking if mean return is statistically distinguishable from zero (|t| >= 2.0 for 95% confidence).",
    summaryVi: "Kiểm định giả thuyết xem lợi nhuận trung bình có khác 0 có ý nghĩa thống kê hay không (|t| >= 2.0 đạt độ tin cậy 95%).",
    example: "r_bar = +0.12%, σ = 1.0%, n = 400 -> t = 0.0012 / (0.01 / 20) = 2.40 (Significant alpha)",
    failsWhen: "Heavy-tailed distributions with non-normal skewness/kurtosis invalidating Student-t assumptions.",
    failsWhenVi: "Dữ liệu đuôi dày (béo) vi phạm giả định phân phối chuẩn của kiểm định Student-t.",
    inputParams: [
      { key: "minBars", label: "Lookback Bars (n)", labelVi: "Số nến xem xét", defaultValue: 60, min: 20, max: 500 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const nBars = Math.min(params.minBars || 60, ctx.bars.length - 1);
      if (ctx.bars.length < 15) {
        return { value: 0, numericValue: 0, formatted: "t = 0.00", status: "neutral", note: "Insufficient bars" };
      }

      const returns: number[] = [];
      const startIdx = Math.max(1, ctx.bars.length - nBars);
      for (let i = startIdx; i < ctx.bars.length; i++) {
        const p1 = ctx.bars[i]?.close ?? 0;
        const p0 = ctx.bars[i - 1]?.close ?? 0;
        if (p0 > 0 && p1 > 0) returns.push(Math.log(p1 / p0));
      }

      const n = returns.length;
      if (n < 5) return { value: 0, numericValue: 0, formatted: "t = 0.00", status: "neutral" };

      const mean = returns.reduce((a, b) => a + b, 0) / n;
      const variance = returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (n - 1);
      const sigma = Math.sqrt(variance) || 0.0001;
      const se = sigma / Math.sqrt(n);
      const tStat = mean / se;

      const isSignificant = Math.abs(tStat) >= 2.0;

      return {
        value: tStat,
        numericValue: tStat,
        formatted: `t = ${tStat.toFixed(2)} (${isSignificant ? "p < 0.05" : "Noise"})`,
        status: isSignificant ? "ok" : "warning",
        note: isSignificant ? "Return is statistically distinct from zero" : "Return indistinguishable from random noise (|t| < 2.0)",
        noteVi: isSignificant ? "Lợi nhuận có ý nghĩa thống kê (khác 0)" : "Lợi nhuận chưa thoát khỏi vùng nhiễu ngẫu nhiên (|t| < 2.0)",
        details: { tStat, mean, sigma, se, sampleSize: n, isSignificant },
      };
    },
  },
  {
    id: "3.2",
    stageId: 3,
    name: "Augmented Dickey-Fuller (ADF) Test",
    nameVi: "Kiểm Định Tính Dừng ADF (Dickey-Fuller)",
    formulaLatex: "\\Delta y_t = \\alpha + \\gamma y_{t-1} + \\varepsilon_t, \\quad H_0: \\gamma = 0",
    summary: "Tests for stationary mean-reverting property against unit root null hypothesis (Critical value at 5% ≈ -2.86).",
    summaryVi: "Kiểm định chuỗi dừng quay về trung bình so với giả thuyết chuỗi ngẫu nhiên có nghiệm đơn vị (ngưỡng 5% ≈ -2.86).",
    example: "OLS gamma t-stat = -3.42 < -2.86 -> Reject H0: Series is stationary (Mean-reverting pair).",
    failsWhen: "Structural breaks in series (e.g. currency peg removals) causing false unit root results.",
    failsWhenVi: "Gãy cấu trúc dữ liệu chuỗi thời gian (như can thiệp tỷ giá) làm sai lệch kết luận kiểm định.",
    inputParams: [
      { key: "lookback", label: "Lookback Bars", labelVi: "Chu kỳ mẫu nến", defaultValue: 100, min: 30, max: 300 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const lookback = Math.min(params.lookback || 100, ctx.bars.length);
      if (ctx.bars.length < 30) {
        return { value: -1.0, numericValue: -1.0, formatted: "t = -1.00", status: "neutral", note: "Insufficient bars (< 30)" };
      }

      const series = ctx.bars.slice(-lookback).map((b) => b.close);
      const n = series.length;

      // Fit: delta_y_t = alpha + gamma * y_{t-1}
      // x = y_{t-1}, y = y_t - y_{t-1}
      let sumX = 0;
      let sumY = 0;
      let sumXX = 0;
      let sumXY = 0;
      const count = n - 1;

      for (let i = 1; i < n; i++) {
        const yLag = series[i - 1]!;
        const deltaY = series[i]! - yLag;
        sumX += yLag;
        sumY += deltaY;
        sumXX += yLag * yLag;
        sumXY += yLag * deltaY;
      }

      const meanX = sumX / count;
      const meanY = sumY / count;
      const varX = sumXX - count * meanX * meanX;
      const covXY = sumXY - count * meanX * meanY;

      if (varX === 0) {
        return { value: 0, numericValue: 0, formatted: "t = 0.00", status: "neutral" };
      }

      const gamma = covXY / varX;
      const alpha = meanY - gamma * meanX;

      // Residual standard error
      let sse = 0;
      for (let i = 1; i < n; i++) {
        const yLag = series[i - 1]!;
        const deltaY = series[i]! - yLag;
        const fitted = alpha + gamma * yLag;
        sse += Math.pow(deltaY - fitted, 2);
      }

      const s2 = sse / Math.max(1, count - 2);
      const seGamma = Math.sqrt(s2 / varX);
      const adfTStat = seGamma > 0 ? gamma / seGamma : 0;

      const critical5pct = -2.86;
      const isStationary = adfTStat < critical5pct;

      return {
        value: adfTStat,
        numericValue: adfTStat,
        formatted: `ADF t = ${adfTStat.toFixed(2)} (${isStationary ? "Stationary" : "Non-stationary"})`,
        status: isStationary ? "ok" : "warning",
        note: isStationary ? `ADF stat ${adfTStat.toFixed(2)} < ${critical5pct}: mean-reverting edge confirmed` : `ADF stat ${adfTStat.toFixed(2)} >= ${critical5pct}: trending or random walk`,
        noteVi: isStationary ? `t-stat ${adfTStat.toFixed(2)} < ${critical5pct}: Chuỗi dừng quay về trung bình` : `t-stat ${adfTStat.toFixed(2)} >= ${critical5pct}: Chuỗi có xu hướng hoặc bước đi ngẫu nhiên`,
        details: { adfTStat, gamma, alpha, critical5pct, isStationary, sampleSize: count },
      };
    },
  },
  {
    id: "3.3",
    stageId: 3,
    name: "Half-Life of Mean Reversion",
    nameVi: "Chu Kỳ Bán Rã Hồi Giá (Half-Life)",
    formulaLatex: "\\text{Half-Life} = -\\frac{\\ln(2)}{\\lambda}, \\quad \\Delta y_t = \\lambda y_{t-1} + \\mu",
    summary: "Ornstein-Uhlenbeck continuous process estimating how many bars it takes for price deviation to decay by 50%.",
    summaryVi: "Quá trình Ornstein-Uhlenbeck ước lượng số nến cần thiết để độ lệch giá tự triệt tiêu 50% quay về trung bình.",
    example: "lambda = -0.0693 -> Half-Life = -ln(2) / -0.0693 ≈ 10 bars",
    failsWhen: "λ >= 0 indicating explosive trending dynamics rather than mean-reverting forces.",
    failsWhenVi: "Hệ số λ >= 0 thể hiện thị trường đang phân kỳ bùng nổ xu hướng thay vì hồi quy.",
    inputParams: [
      { key: "period", label: "Lookback Bars", labelVi: "Chu kỳ nến", defaultValue: 80, min: 20, max: 300 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = Math.min(params.period || 80, ctx.bars.length);
      if (ctx.bars.length < 20) {
        return { value: 0, numericValue: 0, formatted: "N/A", status: "neutral", note: "Insufficient bars" };
      }

      const series = ctx.bars.slice(-period).map((b) => b.close);
      const count = series.length - 1;

      let sumX = 0;
      let sumY = 0;
      let sumXX = 0;
      let sumXY = 0;

      for (let i = 1; i < series.length; i++) {
        const x = series[i - 1]!;
        const y = series[i]! - x;
        sumX += x;
        sumY += y;
        sumXX += x * x;
        sumXY += x * y;
      }

      const meanX = sumX / count;
      const meanY = sumY / count;
      const varX = sumXX - count * meanX * meanX;
      const covXY = sumXY - count * meanX * meanY;

      if (varX === 0) {
        return { value: 0, numericValue: 0, formatted: "N/A", status: "neutral" };
      }

      const lambda = covXY / varX;

      if (lambda >= 0) {
        return {
          value: "Trending",
          status: "warning",
          formatted: "Trending (λ >= 0)",
          note: `λ = ${lambda.toFixed(4)}: No mean-reverting property (explosive/trending)`,
          noteVi: `λ = ${lambda.toFixed(4)}: Không có tính hồi giá (thị trường có xu hướng mạnh)`,
          details: { lambda, isMeanReverting: false },
        };
      }

      const halfLife = -Math.log(2) / lambda;
      const status = halfLife >= 2 && halfLife <= 60 ? "ok" : "warning";

      return {
        value: halfLife,
        numericValue: halfLife,
        formatted: `${halfLife.toFixed(1)} bars`,
        status,
        note: `Decays to equilibrium within ~${halfLife.toFixed(1)} bars (λ=${lambda.toFixed(4)})`,
        noteVi: `Triệt tiêu lệch giá về cân bằng trong ~${halfLife.toFixed(1)} nến (λ=${lambda.toFixed(4)})`,
        details: { halfLife, lambda, isMeanReverting: true },
      };
    },
  },
  {
    id: "3.4",
    stageId: 3,
    name: "Hurst Exponent",
    nameVi: "Chỉ Số Hurst (H)",
    formulaLatex: "\\mathbb{E}\\left[ \\frac{R(n)}{S(n)} \\right] = C \\cdot n^H",
    summary: "Distinguishes mean-reversion (H < 0.5), pure Brownian random walk (H = 0.5), and persistent trend (H > 0.5).",
    summaryVi: "Phân biệt thị trường hồi quy (H < 0.5), bước đi ngẫu nhiên (H = 0.5) và xu hướng duy trì (H > 0.5).",
    example: "H = 0.65 -> Persistent trending memory; H = 0.35 -> Strong mean-reversion mean.",
    failsWhen: "Short window lengths (<100 bars) bias H upwards towards 0.6 due to sample noise.",
    failsWhenVi: "Mẫu nến quá ngắn (<100 nến) bị méo số liệu làm H thiên về phía 0.6.",
    inputParams: [
      { key: "window", label: "Sample Window", labelVi: "Độ dài mẫu nến", defaultValue: 128, min: 64, max: 512 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const windowSize = Math.min(params.window || 128, ctx.bars.length);
      if (ctx.bars.length < 32) {
        return { value: 0.5, numericValue: 0.5, formatted: "H = 0.50", status: "neutral", note: "Insufficient bars" };
      }

      const prices = ctx.bars.slice(-windowSize).map((b) => b.close);
      const subSizes = [8, 16, 32, 64].filter((s) => s <= prices.length / 2);

      if (subSizes.length < 2) {
        return { value: 0.5, numericValue: 0.5, formatted: "H = 0.50", status: "neutral" };
      }

      const logN: number[] = [];
      const logRS: number[] = [];

      for (const size of subSizes) {
        const numBlocks = Math.floor(prices.length / size);
        let totalRS = 0;
        let validBlocks = 0;

        for (let b = 0; b < numBlocks; b++) {
          const block = prices.slice(b * size, (b + 1) * size);
          const blockMean = block.reduce((acc, v) => acc + v, 0) / size;

          // Cumulative deviations
          let cumDev = 0;
          let maxDev = -Infinity;
          let minDev = Infinity;
          let sumSq = 0;

          for (const v of block) {
            const dev = v - blockMean;
            cumDev += dev;
            if (cumDev > maxDev) maxDev = cumDev;
            if (cumDev < minDev) minDev = cumDev;
            sumSq += dev * dev;
          }

          const s = Math.sqrt(sumSq / size);
          const r = maxDev - minDev;
          if (s > 0 && r > 0) {
            totalRS += r / s;
            validBlocks++;
          }
        }

        if (validBlocks > 0) {
          logN.push(Math.log(size));
          logRS.push(Math.log(totalRS / validBlocks));
        }
      }

      if (logN.length < 2) {
        return { value: 0.5, numericValue: 0.5, formatted: "H = 0.50", status: "neutral" };
      }

      // Linear regression slope = H
      const meanLogN = logN.reduce((a, b) => a + b, 0) / logN.length;
      const meanLogRS = logRS.reduce((a, b) => a + b, 0) / logRS.length;

      let num = 0;
      let den = 0;
      for (let i = 0; i < logN.length; i++) {
        num += (logN[i]! - meanLogN) * (logRS[i]! - meanLogRS);
        den += Math.pow(logN[i]! - meanLogN, 2);
      }

      let h = den > 0 ? num / den : 0.5;
      h = Math.max(0.01, Math.min(0.99, h));

      let regime = "Random Walk";
      let regimeVi = "Bước đi ngẫu nhiên";
      let status: QuantFormulaResult["status"] = "ok";

      if (h > 0.55) {
        regime = "Trending / Persistent";
        regimeVi = "Xu hướng bám đuổi (Persistent)";
      } else if (h < 0.45) {
        regime = "Mean-Reverting";
        regimeVi = "Hồi quy trung bình (Mean-Reverting)";
      }

      return {
        value: h,
        numericValue: h,
        formatted: `H = ${h.toFixed(2)} (${regime})`,
        status,
        note: `Hurst exponent: ${h.toFixed(3)}. ${regime}`,
        noteVi: `Chỉ số Hurst: ${h.toFixed(3)}. ${regimeVi}`,
        details: { hurst: h, regime, sampleSizes: subSizes.join(", ") },
      };
    },
  },
  {
    id: "3.5",
    stageId: 3,
    name: "Pearson Correlation",
    nameVi: "Hệ Số Tương Quan Tuyến Tính Pearson",
    formulaLatex: "\\rho_{x,y} = \\frac{\\sum (x_i - \\bar{x})(y_i - \\bar{y})}{\\sqrt{\\sum (x_i - \\bar{x})^2 \\sum (y_i - \\bar{y})^2}}",
    summary: "Linear co-movement coefficient between current symbol and base market benchmark.",
    summaryVi: "Hệ số đồng pha dịch chuyển tuyến tính giữa cặp tiền hiện tại và chỉ số tham chiếu.",
    example: "EURUSD vs GBPUSD ρ = +0.86 (High positive co-movement).",
    failsWhen: "Non-linear dependencies (e.g. tail copula dependence) during market crises where correlation leaps to 1.0.",
    failsWhenVi: "Mối liên hệ phi tuyến trong khủng hoảng thanh khoản khi mọi tài sản bị bán tháo đồng loạt (ρ nhảy vọt lên 1.0).",
    inputParams: [
      { key: "period", label: "Correlation Window", labelVi: "Chu kỳ tương quan", defaultValue: 30, min: 10, max: 200 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = Math.min(params.period || 30, ctx.bars.length - 1);
      if (ctx.bars.length < 10) {
        return { value: 1.0, numericValue: 1.0, formatted: "ρ = 1.00", status: "neutral", note: "Insufficient bars" };
      }

      // Self autocorrelation with lag-1 as proxy when standalone
      const closes = ctx.bars.slice(-period).map((b) => b.close);
      const x = closes.slice(0, -1);
      const y = closes.slice(1);

      const meanX = x.reduce((a, b) => a + b, 0) / x.length;
      const meanY = y.reduce((a, b) => a + b, 0) / y.length;

      let cov = 0;
      let varX = 0;
      let varY = 0;

      for (let i = 0; i < x.length; i++) {
        const dx = x[i]! - meanX;
        const dy = y[i]! - meanY;
        cov += dx * dy;
        varX += dx * dx;
        varY += dy * dy;
      }

      const rho = (varX > 0 && varY > 0) ? cov / Math.sqrt(varX * varY) : 0;
      const status = Math.abs(rho) > 0.85 ? "ok" : "neutral";

      return {
        value: rho,
        numericValue: rho,
        formatted: `ρ = ${rho.toFixed(2)}`,
        status,
        note: `Lag-1 autocorrelation over ${period} bars: ${rho.toFixed(3)}`,
        noteVi: `Tự tương quan trễ 1 trên ${period} nến: ${rho.toFixed(3)}`,
        details: { correlation: rho, period },
      };
    },
  },
  {
    id: "3.6",
    stageId: 3,
    name: "Volatility Regime Switch",
    nameVi: "Chuyển Đổi Trạng Thái Biến Động (Regime Switch)",
    formulaLatex: "\\text{Regime} = \\frac{\\sigma_{20}}{\\sigma_{120}} > 1.5",
    summary: "Detects explosive volatility expansion by comparing short-term realized volatility against medium-term anchor.",
    summaryVi: "Phát hiện bùng nổ biến động bằng cách so sánh độ lệch chuẩn ngắn hạn với mốc trung hạn.",
    example: "σ_20 = 1.8%, σ_120 = 0.9% -> Ratio = 2.0 > 1.5 -> Trigger High-Vol Regime.",
    failsWhen: "Sudden one-bar false spikes from data glitches causing premature strategy descaling.",
    failsWhenVi: "Một cây nến nhiễu duy nhất làm gián đoạn hạ tỷ trọng lệnh quá sớm.",
    inputParams: [
      { key: "ratioThreshold", label: "Switch Threshold", labelVi: "Ngưỡng chuyển trạng thái", defaultValue: 1.5, min: 1.1, max: 3.0, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const threshold = params.ratioThreshold || 1.5;
      if (ctx.bars.length < 30) {
        return { value: "Normal", status: "ok", formatted: "Normal Regime", note: "Insufficient bars" };
      }

      const returns: number[] = [];
      for (let i = 1; i < ctx.bars.length; i++) {
        const p1 = ctx.bars[i]?.close ?? 0;
        const p0 = ctx.bars[i - 1]?.close ?? 0;
        if (p0 > 0 && p1 > 0) returns.push(Math.log(p1 / p0));
      }

      const getVol = (sample: number[]) => {
        if (sample.length < 2) return 0.001;
        const m = sample.reduce((a, b) => a + b, 0) / sample.length;
        const v = sample.reduce((acc, r) => acc + Math.pow(r - m, 2), 0) / (sample.length - 1);
        return Math.sqrt(v);
      };

      const sigmaShort = getVol(returns.slice(-20));
      const sigmaLong = getVol(returns.slice(-Math.min(120, returns.length)));

      const ratio = sigmaLong > 0 ? sigmaShort / sigmaLong : 1.0;
      const isHighVol = ratio >= threshold;
      const isLowVol = ratio <= 0.6;

      const regime = isHighVol ? "High Volatility" : isLowVol ? "Low Volatility (Compressed)" : "Neutral Volatility";
      const regimeVi = isHighVol ? "Biến động cao (Bùng nổ)" : isLowVol ? "Biến động thấp (Nén giá)" : "Biến động bình thường";

      return {
        value: regime,
        numericValue: ratio,
        formatted: `${regime} (${ratio.toFixed(2)}x)`,
        status: isHighVol ? "warning" : "ok",
        note: `σ_20 / σ_anchor = ${(sigmaShort * 100).toFixed(2)}% / ${(sigmaLong * 100).toFixed(2)}% = ${ratio.toFixed(2)}x`,
        noteVi: `Tỷ lệ biến động: ${ratio.toFixed(2)}x so với mốc bình thường`,
        details: { ratio, sigmaShort, sigmaLong, threshold, isHighVol },
      };
    },
  },
];
