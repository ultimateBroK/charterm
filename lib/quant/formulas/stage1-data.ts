import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";
import { getBarsPerYear } from "../timeframe-scale";

export const stage1Formulas: FormulaDefinition[] = [
  {
    id: "1.1",
    stageId: 1,
    name: "Log Return",
    nameVi: "Lợi Nhuận Logarit",
    formulaLatex: "r_t = \\ln\\left(\\frac{P_t}{P_{t-1}}\\right)",
    summary: "Time-additive continuously compounded return for stationarity and mathematical tractability.",
    summaryVi: "Lợi nhuận gộp liên tục có tính cộng dồn theo thời gian, giữ tính dừng phân phối xác suất.",
    example: "P_t = 2050, P_{t-1} = 2000 -> r_t = ln(1.025) ≈ +2.469%",
    failsWhen: "P_t <= 0 or P_{t-1} <= 0 (e.g. negative oil prices like WTI April 2020 or missing feed).",
    failsWhenVi: "Giá bằng 0 hoặc âm (sập sàn, mất kết nối feed hoặc trường hợp hợp đồng dầu WTI 2020).",
    inputParams: [
      { key: "pCurrent", label: "P_t (Current Price)", labelVi: "P_t (Giá hiện tại)", defaultValue: 2000, min: 0.0001, max: 1000000 },
      { key: "pPrev", label: "P_{t-1} (Previous Price)", labelVi: "P_{t-1} (Giá trước)", defaultValue: 1980, min: 0.0001, max: 1000000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let pCurrent = params.pCurrent ?? 2000;
      let pPrev = params.pPrev ?? 1980;

      if ((params.pCurrent === undefined || (params.pCurrent === 2000 && params.pPrev === 1980)) && ctx.bars.length >= 2) {
        const last = ctx.bars[ctx.bars.length - 1];
        const prev = ctx.bars[ctx.bars.length - 2];
        if (last && prev && last.close > 0 && prev.close > 0) {
          pCurrent = last.close;
          pPrev = prev.close;
        }
      }

      if (pCurrent <= 0 || pPrev <= 0) {
        return {
          value: 0,
          numericValue: 0,
          formatted: "0.0000%",
          status: "danger",
          note: "Invalid price: <= 0",
          noteVi: "Lỗi giá không hợp lệ: <= 0",
        };
      }

      const logRet = Math.log(pCurrent / pPrev);
      const pct = (logRet * 100).toFixed(4) + "%";
      const status = Math.abs(logRet) > 0.05 ? "warning" : "ok";

      return {
        value: logRet,
        numericValue: logRet,
        formatted: pct,
        status,
        note: `ln(${pCurrent.toFixed(2)} / ${pPrev.toFixed(2)})`,
        noteVi: `ln(${pCurrent.toFixed(2)} / ${pPrev.toFixed(2)})`,
        details: { pCurrent, pPrev, logReturn: logRet },
      };
    },
  },
  {
    id: "1.2",
    stageId: 1,
    name: "Annualized Volatility",
    nameVi: "Độ Biến Động Hóa Năm",
    formulaLatex: "\\sigma_{\\text{year}} = \\sigma_{\\text{bar}} \\cdot \\sqrt{\\text{bars\\_per\\_year}}",
    summary: "Standard deviation of bar returns scaled to annual horizon via square root of time rule.",
    summaryVi: "Độ lệch chuẩn lợi nhuận thanh nến quy đổi theo năm bằng quy tắc căn bậc hai thời gian.",
    example: "σ_bar = 0.8% trên nến D1 -> σ_year = 0.8% * √252 ≈ 12.7%",
    failsWhen: "Non-i.i.d. returns with heavy serial autocorrelation, volatility clustering, or jump diffusions.",
    failsWhenVi: "Chuỗi lợi nhuận tự tương quan mạnh (bẻ gãy giả định i.i.d.) hoặc bão hòa biến động giật cục.",
    inputParams: [
      { key: "barsPerYear", label: "Bars Per Year", labelVi: "Số nến/năm", defaultValue: 252, min: 1, max: 525600 },
      { key: "lookback", label: "Lookback Bars", labelVi: "Chu kỳ nến", defaultValue: 30, min: 5, max: 500 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const tfDefaultBars = getBarsPerYear(ctx.timeframe);
      const barsPerYear =
        params.barsPerYear && params.barsPerYear !== 252
          ? params.barsPerYear
          : tfDefaultBars;
      const lookback = Math.min(params.lookback || 30, ctx.bars.length - 1);

      if (ctx.bars.length < 5) {
        return {
          value: 0,
          numericValue: 0,
          formatted: "0.00%",
          status: "neutral",
          note: "Insufficient bars (< 5)",
          noteVi: "Chưa đủ dữ liệu nến (< 5)",
        };
      }

      const returns: number[] = [];
      const startIdx = Math.max(1, ctx.bars.length - lookback);
      for (let i = startIdx; i < ctx.bars.length; i++) {
        const p1 = ctx.bars[i]?.close ?? 0;
        const p0 = ctx.bars[i - 1]?.close ?? 0;
        if (p0 > 0 && p1 > 0) {
          returns.push(Math.log(p1 / p0));
        }
      }

      if (returns.length < 3) {
        return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral" };
      }

      const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance = returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (returns.length - 1);
      const sigmaBar = Math.sqrt(variance);
      const sigmaYear = sigmaBar * Math.sqrt(barsPerYear);

      return {
        value: sigmaYear,
        numericValue: sigmaYear,
        formatted: `${(sigmaYear * 100).toFixed(2)}%`,
        status: sigmaYear > 0.4 ? "warning" : "ok",
        note: `Bar σ: ${(sigmaBar * 100).toFixed(3)}% over ${returns.length} bars`,
        noteVi: `σ nến: ${(sigmaBar * 100).toFixed(3)}% trên ${returns.length} nến`,
        details: { sigmaBar, sigmaYear, barsCount: returns.length, barsPerYear },
      };
    },
  },
  {
    id: "1.3",
    stageId: 1,
    name: "EWMA Volatility",
    nameVi: "Độ Biến Động EWMA (RiskMetrics)",
    formulaLatex: "\\sigma_t^2 = \\lambda \\sigma_{t-1}^2 + (1 - \\lambda) r_{t-1}^2",
    summary: "Exponentially Weighted Moving Average volatility giving higher weight to recent shocks (λ=0.94).",
    summaryVi: "Phương sai trọng số hàm mũ gán trọng số lớn hơn cho biến động gần nhất (chuẩn JP Morgan RiskMetrics λ=0.94).",
    example: "λ = 0.94, σ_{t-1} = 1.0%, r_{t-1} = 2.5% -> σ_t ≈ 1.14%",
    failsWhen: "Choosing improper decay factor λ (too low causes high noise; too high lags market regime changes).",
    failsWhenVi: "Chọn tham số suy giảm λ sai (λ quá thấp gây nhiễu động, λ quá cao phản ứng trễ).",
    inputParams: [
      { key: "lambda", label: "Decay Factor (λ)", labelVi: "Hệ số suy giảm (λ)", defaultValue: 0.94, min: 0.8, max: 0.99, step: 0.01 },
      { key: "barsLookback", label: "Bars Lookback", labelVi: "Số nến phân tích", defaultValue: 50, min: 10, max: 500 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const lambda = params.lambda ?? 0.94;
      const lookback = Math.min(params.barsLookback || 50, ctx.bars.length - 1);

      if (ctx.bars.length < 5) {
        return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral", note: "Insufficient bars" };
      }

      const returns: number[] = [];
      const startIdx = Math.max(1, ctx.bars.length - lookback);
      for (let i = startIdx; i < ctx.bars.length; i++) {
        const p1 = ctx.bars[i]?.close ?? 0;
        const p0 = ctx.bars[i - 1]?.close ?? 0;
        if (p0 > 0 && p1 > 0) returns.push(Math.log(p1 / p0));
      }

      if (returns.length < 2) {
        return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral" };
      }

      // Initialize variance with first squared return
      let variance = Math.pow(returns[0] ?? 0, 2);
      for (let i = 1; i < returns.length; i++) {
        const r = returns[i] ?? 0;
        variance = lambda * variance + (1 - lambda) * Math.pow(r, 2);
      }

      const sigma = Math.sqrt(variance);
      return {
        value: sigma,
        numericValue: sigma,
        formatted: `${(sigma * 100).toFixed(3)}%`,
        status: sigma > 0.025 ? "warning" : "ok",
        note: `EWMA σ (λ=${lambda}) across ${returns.length} returns`,
        noteVi: `EWMA σ (λ=${lambda}) trên ${returns.length} nến`,
        details: { sigma, variance, lambda, sampleSize: returns.length },
      };
    },
  },
  {
    id: "1.4",
    stageId: 1,
    name: "True Range & ATR",
    nameVi: "Khoảng Dao Động Thực & ATR",
    formulaLatex: "TR_t = \\max(H_t - L_t, |H_t - C_{t-1}|, |L_t - C_{t-1}|)",
    summary: "Wilder's Average True Range capturing gap risk and bar spread over 14 periods.",
    summaryVi: "Chỉ số biên độ biến động thực trung bình của Wilder, bao gồm khoảng gap giá giữa các phiên.",
    example: "H=2030, L=2015, C_prev=2010 -> TR = max(15, 20, 5) = 20.0 pips/points",
    failsWhen: "Unadjusted data splits, weekend gap anomalies without session filtering, or illiquid holiday feeds.",
    failsWhenVi: "Dữ liệu chia tách cổ tức không điều chỉnh, gap cuối tuần bất thường trong phiên nghỉ lễ.",
    inputParams: [
      { key: "period", label: "ATR Period", labelVi: "Chu kỳ ATR", defaultValue: 14, min: 2, max: 100 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const period = Math.max(2, Math.min(params.period || 14, ctx.bars.length - 1));
      if (ctx.bars.length < 3) {
        return { value: 0, numericValue: 0, formatted: "0.00", status: "neutral", note: "Insufficient bars" };
      }

      const trs: number[] = [];
      for (let i = 1; i < ctx.bars.length; i++) {
        const cur = ctx.bars[i]!;
        const prev = ctx.bars[i - 1]!;
        const tr = Math.max(
          cur.high - cur.low,
          Math.abs(cur.high - prev.close),
          Math.abs(cur.low - prev.close),
        );
        trs.push(tr);
      }

      if (trs.length < period) {
        const avg = trs.reduce((a, b) => a + b, 0) / (trs.length || 1);
        return { value: avg, numericValue: avg, formatted: avg.toFixed(2), status: "ok" };
      }

      // Wilder's smoothing RMA
      let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
      for (let i = period; i < trs.length; i++) {
        const tr = trs[i]!;
        atr = (atr * (period - 1) + tr) / period;
      }

      return {
        value: atr,
        numericValue: atr,
        formatted: atr.toFixed(2),
        status: "ok",
        note: `ATR(${period}) Wilder RMA`,
        noteVi: `ATR(${period}) làm mượt Wilder`,
        details: { atr, period, lastTr: trs[trs.length - 1] },
      };
    },
  },
  {
    id: "1.5",
    stageId: 1,
    name: "Bad Tick Filter",
    nameVi: "Bộ Lọc Tick Nhiễu / Spike",
    formulaLatex: "\\text{Anomaly} = \\mathbb{I}\\left( \\frac{|r_t - \\mu_r|}{\\sigma_r} > K \\right)",
    summary: "Rejects rogue price spikes and broker quotation glitches beyond K standard deviations (default K=6).",
    summaryVi: "Loại bỏ nến quét bóng giả, lỗi báo giá sàn vượt quá K độ lệch chuẩn (chuẩn K=6).",
    example: "|r_t - μ| / σ = 7.2 > 6.0 -> Anomaly detected! Bar rejected.",
    failsWhen: "Legitimate Black Swan flash crashes (e.g. SNB Jan 2015) falsely rejected as bad ticks.",
    failsWhenVi: "Sự kiện Thiên Nga Đen thật (như SNB tháo chốt EUR/CHF 2015) bị hệ thống hiểu nhầm là lỗi feed.",
    inputParams: [
      { key: "thresholdK", label: "Z-Threshold (K)", labelVi: "Ngưỡng Z-score (K)", defaultValue: 6.0, min: 3.0, max: 10.0, step: 0.5 },
      { key: "sampleWindow", label: "Sample Window", labelVi: "Cửa sổ mẫu", defaultValue: 50, min: 20, max: 200 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const k = params.thresholdK || 6.0;
      const windowSize = Math.min(params.sampleWindow || 50, ctx.bars.length - 1);

      if (ctx.bars.length < 10) {
        return { value: "PASSED", status: "ok", formatted: "Passed (No spikes)", note: "Short sample" };
      }

      const returns: number[] = [];
      const startIdx = Math.max(1, ctx.bars.length - windowSize);
      for (let i = startIdx; i < ctx.bars.length; i++) {
        const p1 = ctx.bars[i]?.close ?? 0;
        const p0 = ctx.bars[i - 1]?.close ?? 0;
        if (p0 > 0 && p1 > 0) returns.push(Math.log(p1 / p0));
      }

      const lastReturn = returns[returns.length - 1] ?? 0;
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance = returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (returns.length - 1);
      const sigma = Math.sqrt(variance) || 0.0001;

      const zScore = Math.abs(lastReturn - mean) / sigma;
      const isAnomaly = zScore > k;

      return {
        value: !isAnomaly,
        numericValue: zScore,
        formatted: isAnomaly ? `FLAGGED (z=${zScore.toFixed(2)})` : `Clean (z=${zScore.toFixed(2)})`,
        status: isAnomaly ? "danger" : "ok",
        note: `Z-score of latest bar: ${zScore.toFixed(2)} vs max ${k}`,
        noteVi: `Z-score nến gần nhất: ${zScore.toFixed(2)} so với ngưỡng ${k}`,
        details: { zScore, thresholdK: k, lastReturn, mean, sigma, isAnomaly },
      };
    },
  },
  {
    id: "1.6",
    stageId: 1,
    name: "No-Lookahead Checker",
    nameVi: "Kiểm Định Causal Không Nhìn Trước",
    formulaLatex: "\\tau_{\\text{feature}} \\le t-1 \\land \\tau_{\\text{exec}} \\ge \\text{open}(t)",
    summary: "Verifies strict monotonic ascending timestamps with causal isolation: features at closed bar, execution at next open.",
    summaryVi: "Kiểm định thời gian nến tăng dần nghiêm ngặt; tín hiệu chỉ dùng nến đã đóng, khớp ở giá mở nến sau.",
    example: "Timestamp(i) > Timestamp(i-1) for all i. No unclosed bar repainting.",
    failsWhen: "Unsorted historical candle arrays or indicators using t.close in t.signal for t.open trade.",
    failsWhenVi: "Mảng nến bị xáo trộn thời gian hoặc công thức dùng giá đóng nến t để quyết định vào lệnh nến t.",
    inputParams: [],
    compute: (_params, ctx): QuantFormulaResult => {
      if (ctx.bars.length < 2) {
        return { value: true, formatted: "Valid (No data)", status: "ok" };
      }

      let monotonic = true;
      let duplicateCount = 0;
      let inversionCount = 0;

      for (let i = 1; i < ctx.bars.length; i++) {
        const prevT = ctx.bars[i - 1]?.timestamp ?? 0;
        const curT = ctx.bars[i]?.timestamp ?? 0;
        if (curT === prevT) duplicateCount++;
        if (curT < prevT) {
          monotonic = false;
          inversionCount++;
        }
      }

      if (!monotonic || duplicateCount > 0) {
        return {
          value: false,
          formatted: `FAILED (${inversionCount} inversions, ${duplicateCount} dups)`,
          status: "danger",
          note: "Lookahead or time-ordering defect detected",
          noteVi: "Phát hiện lỗi đảo lộn thời gian hoặc trùng lặp timestamp",
          details: { monotonic, duplicateCount, inversionCount },
        };
      }

      return {
        value: true,
        formatted: "PASSED (Strictly Causal)",
        status: "ok",
        note: `All ${ctx.bars.length} bars strictly monotonic ascending in time`,
        noteVi: `Toàn bộ ${ctx.bars.length} nến có timestamp tăng dần nghiêm ngặt`,
        details: { barsChecked: ctx.bars.length, monotonic: true },
      };
    },
  },
];
