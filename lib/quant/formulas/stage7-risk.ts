import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";

export const stage7Formulas: FormulaDefinition[] = [
  {
    id: "7.1",
    stageId: 7,
    name: "Maximum Drawdown (MDD)",
    nameVi: "Mức Sụt Giảm Vốn Sâu Nhất (Max Drawdown)",
    formulaLatex: "DD_t = \\frac{\\max_{\\tau \\le t} E_\\tau - E_t}{\\max_{\\tau \\le t} E_\\tau}",
    summary: "Deepest peak-to-trough equity percentage erosion experienced over historical curve.",
    summaryVi: "Tỷ lệ sụt giảm vốn lớn nhất từ đỉnh cao nhất tới đáy sâu nhất trong lịch sử tài khoản.",
    example: "Peak = $12,500, Trough = $10,000 -> MDD = ($12,500 - $10,000) / $12,500 = 20.0%",
    failsWhen: "Unrealized floating open drawdown during mid-trade not factored into closed-trade balance curve.",
    failsWhenVi: "Mức sụt giảm vốn thả nổi (floating equity drawdown) trong khi gồng lệnh không được ghi nhận trên số dư balance.",
    inputParams: [
      { key: "peakEquity", label: "Peak Equity ($)", labelVi: "Đỉnh vốn ($)", defaultValue: 12500, min: 100, max: 10000000 },
      { key: "troughEquity", label: "Trough Equity ($)", labelVi: "Đáy vốn ($)", defaultValue: 10000, min: 1, max: 10000000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let peak = params.peakEquity ?? 12500;
      let trough = params.troughEquity ?? 10000;

      if (ctx.recentTrades && ctx.recentTrades.length >= 5) {
        let runningEquity = ctx.accountBalance || 10000;
        let maxPeak = runningEquity;
        let maxDdFraction = 0;

        for (const t of ctx.recentTrades) {
          runningEquity += t.pnlUsd;
          if (runningEquity > maxPeak) maxPeak = runningEquity;
          const dd = (maxPeak - runningEquity) / maxPeak;
          if (dd > maxDdFraction) maxDdFraction = dd;
        }

        const mddPct = maxDdFraction * 100;
        const status = mddPct > 15 ? "danger" : mddPct > 8 ? "warning" : "ok";

        return {
          value: maxDdFraction,
          numericValue: maxDdFraction,
          formatted: `${mddPct.toFixed(2)}%`,
          status,
          note: `Observed MDD across ${ctx.recentTrades.length} trades: ${mddPct.toFixed(2)}%`,
          noteVi: `MDD thực tế trên ${ctx.recentTrades.length} lệnh: ${mddPct.toFixed(2)}%`,
          details: { maxDrawdown: maxDdFraction, tradesCount: ctx.recentTrades.length },
        };
      }

      const mdd = (peak - trough) / Math.max(1, peak);
      const status = mdd > 0.15 ? "danger" : mdd > 0.08 ? "warning" : "ok";

      return {
        value: mdd,
        numericValue: mdd,
        formatted: `${(mdd * 100).toFixed(2)}%`,
        status,
        note: `Peak $${peak.toLocaleString()} -> Trough $${trough.toLocaleString()}`,
        noteVi: `Đỉnh $${peak.toLocaleString()} -> Đáy $${trough.toLocaleString()}`,
        details: { maxDrawdown: mdd, peak, trough },
      };
    },
  },
  {
    id: "7.2",
    stageId: 7,
    name: "Drawdown Recovery Math",
    nameVi: "Toán Học Phục Hồi Vốn (Recovery Math)",
    formulaLatex: "\\text{Gain Needed} = \\frac{DD}{1 - DD}",
    summary: "Non-linear percentage gain required to restore account back to prior high-water mark.",
    summaryVi: "Tỷ lệ phần trăm lợi nhuận phi tuyến tính bắt buộc phải kiếm lại để đưa vốn về đỉnh ban đầu.",
    example: "DD = 20% -> Need +25.0% gain; DD = 50% -> Need +100.0% gain; DD = 90% -> Need +900% gain",
    failsWhen: "Linear thinking fallacy where trader wrongly assumes a 20% loss only requires a 20% win to recover.",
    failsWhenVi: "Tư duy sai lầm tuyến tính khi ngộ nhận mất 20% chỉ cần kiếm lại 20% là hòa vốn.",
    inputParams: [
      { key: "drawdownPct", label: "Drawdown (%)", labelVi: "Mức sụt giảm vốn (%)", defaultValue: 20.0, min: 1, max: 99, step: 1 },
    ],
    compute: (params): QuantFormulaResult => {
      const ddFraction = (params.drawdownPct ?? 20.0) / 100;
      if (ddFraction >= 1.0) {
        return { value: Infinity, numericValue: 9999, formatted: "Total Ruin", status: "danger" };
      }

      const gainNeeded = ddFraction / (1 - ddFraction);
      const status = gainNeeded > 0.40 ? "danger" : gainNeeded > 0.15 ? "warning" : "ok";

      return {
        value: gainNeeded,
        numericValue: gainNeeded,
        formatted: `+${(gainNeeded * 100).toFixed(1)}% needed`,
        status,
        note: `A -${(ddFraction * 100).toFixed(0)}% loss requires a +${(gainNeeded * 100).toFixed(1)}% return just to break even`,
        noteVi: `Mất -${(ddFraction * 100).toFixed(0)}% vốn cần lãi +${(gainNeeded * 100).toFixed(1)}% chỉ để về bờ`,
        details: { gainNeeded, drawdown: ddFraction },
      };
    },
  },
  {
    id: "7.3",
    stageId: 7,
    name: "Value at Risk (VaR 95%)",
    nameVi: "Giá Trị Chịu Rủi Ro 95% (Parametric VaR)",
    formulaLatex: "\\text{VaR}_{95\\%} = 1.645 \\cdot \\sigma_{\\text{bar}} \\cdot \\text{PortfolioValue}",
    summary: "Parametric Gaussian estimate of maximum expected dollar loss at 95% confidence over 1 period.",
    summaryVi: "Ước tính tổn thất vốn tối đa dự kiến ở mức độ tin cậy 95% trong 1 chu kỳ theo phân phối Gaussian.",
    example: "Portfolio = $10,000, Daily σ = 1.2% -> 1-Day 95% VaR = 1.645 * 0.012 * $10,000 = $197.40",
    failsWhen: "Fat tail leptokurtic flash events where actual losses exceed Gaussian 1.645σ by 5x-10x.",
    failsWhenVi: "Sự kiện sụp đổ đuôi dày khi mức lỗ thực tế vượt xa giả định chuẩn Gaussian từ 5 đến 10 lần.",
    inputParams: [
      { key: "portfolioValue", label: "Portfolio Value ($)", labelVi: "Giá trị danh mục ($)", defaultValue: 10000, min: 100, max: 10000000 },
      { key: "barVolPct", label: "Bar Volatility σ (%)", labelVi: "Độ biến động nến σ (%)", defaultValue: 1.2, min: 0.1, max: 20 },
      { key: "zAlpha", label: "Z Critical (1.645 for 95%)", labelVi: "Z tới hạn (1.645 cho 95%)", defaultValue: 1.645, min: 1.0, max: 3.5, step: 0.01 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const portValue = ctx.accountBalance || params.portfolioValue || 10000;
      let sigma = (params.barVolPct ?? 1.2) / 100;
      const z = params.zAlpha ?? 1.645;

      if (ctx.bars.length >= 20) {
        const returns: number[] = [];
        for (let i = ctx.bars.length - 20; i < ctx.bars.length; i++) {
          const p1 = ctx.bars[i]?.close ?? 0;
          const p0 = ctx.bars[i - 1]?.close ?? 0;
          if (p0 > 0 && p1 > 0) returns.push(Math.log(p1 / p0));
        }
        if (returns.length >= 5) {
          const m = returns.reduce((a, b) => a + b, 0) / returns.length;
          const v = returns.reduce((acc, r) => acc + Math.pow(r - m, 2), 0) / (returns.length - 1);
          sigma = Math.sqrt(v);
        }
      }

      const varDollar = z * sigma * portValue;
      const varPct = (varDollar / portValue) * 100;
      const status = varPct > 3.0 ? "danger" : varPct > 1.5 ? "warning" : "ok";

      return {
        value: varDollar,
        numericValue: varDollar,
        formatted: `$${varDollar.toFixed(2)} (${varPct.toFixed(2)}%)`,
        status,
        note: `95% confidence max 1-bar loss: $${varDollar.toFixed(2)}`,
        noteVi: `Mức lỗ tối đa 95% tin cậy trong 1 nến: $${varDollar.toFixed(2)}`,
        details: { varDollar, varPct, portValue, sigma, z },
      };
    },
  },
  {
    id: "7.4",
    stageId: 7,
    name: "Portfolio Volatility",
    nameVi: "Độ Biến Động Tổng Danh Mục (2-Asset)",
    formulaLatex: "\\sigma_p = \\sqrt{w_1^2 \\sigma_1^2 + w_2^2 \\sigma_2^2 + 2 w_1 w_2 \\rho \\sigma_1 \\sigma_2}",
    summary: "Markowitz modern portfolio theory variance incorporating correlation co-movement cross-terms.",
    summaryVi: "Phương sai danh mục Markowitz kết hợp tương quan đồng pha giữa các tài sản.",
    example: "w1=0.5, σ1=15%, w2=0.5, σ2=15%, ρ=0.0 -> σ_p = √(0.005625 + 0.005625) = 10.6% (Diversification bonus)",
    failsWhen: "Correlation regime breakdown where correlation jumps from 0 to +0.95 during global crises.",
    failsWhenVi: "Tương quan đổ vỡ nhảy vọt từ 0 lên +0.95 trong khủng hoảng thanh khoản làm mất tác dụng phòng hộ.",
    inputParams: [
      { key: "w1Pct", label: "Weight 1 (%)", labelVi: "Tỷ trọng 1 (%)", defaultValue: 50, min: 0, max: 100 },
      { key: "sig1Pct", label: "Vol 1 (%)", labelVi: "Biến động 1 (%)", defaultValue: 15, min: 1, max: 100 },
      { key: "sig2Pct", label: "Vol 2 (%)", labelVi: "Biến động 2 (%)", defaultValue: 15, min: 1, max: 100 },
      { key: "rho", label: "Correlation ρ", labelVi: "Hệ số tương quan ρ", defaultValue: 0.20, min: -1.0, max: 1.0, step: 0.05 },
    ],
    compute: (params): QuantFormulaResult => {
      const w1 = (params.w1Pct ?? 50) / 100;
      const w2 = 1 - w1;
      const sig1 = (params.sig1Pct ?? 15) / 100;
      const sig2 = (params.sig2Pct ?? 15) / 100;
      const rho = params.rho ?? 0.20;

      const varP = Math.pow(w1 * sig1, 2) + Math.pow(w2 * sig2, 2) + 2 * w1 * w2 * rho * sig1 * sig2;
      const sigP = Math.sqrt(Math.max(0, varP));

      const weightedAvg = w1 * sig1 + w2 * sig2;
      const diversificationBenefit = (weightedAvg - sigP) * 100;

      return {
        value: sigP,
        numericValue: sigP,
        formatted: `${(sigP * 100).toFixed(2)}%`,
        status: "ok",
        note: `Diversification reduced vol by ${diversificationBenefit.toFixed(2)}% (from ${(weightedAvg * 100).toFixed(1)}%)`,
        noteVi: `Đa dạng hóa giảm biến động đi ${diversificationBenefit.toFixed(2)}% (so với mốc ${(weightedAvg * 100).toFixed(1)}%)`,
        details: { sigP, weightedAvg, diversificationBenefit, w1, w2, sig1, sig2, rho },
      };
    },
  },
  {
    id: "7.5",
    stageId: 7,
    name: "Risk of Ruin",
    nameVi: "Xác Suất Cháy Tài Khoản (Risk of Ruin)",
    formulaLatex: "\\text{Ruin} = \\left( \\frac{1 - p}{p} \\right)^N \\quad (\\text{for } p > 0.5, b=1.0)",
    summary: "Theoretical probability of losing entire capital N risk units before reaching target wealth.",
    summaryVi: "Xác suất lý thuyết mất sạch N đơn vị vốn rủi ro trước khi đạt mục tiêu tăng trưởng tài khoản.",
    example: "p = 0.55, Units N = 20 -> Ruin = (0.45 / 0.55)^20 ≈ 1.68% (Safe)",
    failsWhen: "Negative expectancy (p <= 0.5 with 1:1 payoff) where Risk of Ruin is mathematically guaranteed to be 100%.",
    failsWhenVi: "Hệ thống có kỳ vọng âm khi xác suất cháy tài khoản toán học chắc chắn là 100% khi số lệnh đủ lớn.",
    inputParams: [
      { key: "winRate", label: "Win Probability (p)", labelVi: "Xác suất thắng (p)", defaultValue: 0.55, min: 0.1, max: 0.95, step: 0.01 },
      { key: "capitalUnits", label: "Capital in Risk Units (N)", labelVi: "Số đơn vị vốn (N)", defaultValue: 20, min: 5, max: 200 },
    ],
    compute: (params): QuantFormulaResult => {
      const p = params.winRate ?? 0.55;
      const n = params.capitalUnits ?? 20;

      if (p <= 0.50) {
        return {
          value: 1.0,
          numericValue: 1.0,
          formatted: "100.0% (Guaranteed Ruin)",
          status: "danger",
          note: "p <= 0.50: Negative/zero drift guarantees complete bankruptcy",
          noteVi: "p <= 0.50: Kỳ vọng âm hoặc bằng 0 dẫn tới nguy cơ cháy tài khoản 100%",
        };
      }

      const qOverP = (1 - p) / p;
      const ruinProb = Math.pow(qOverP, n);
      const status = ruinProb > 0.05 ? "danger" : ruinProb > 0.01 ? "warning" : "ok";

      return {
        value: ruinProb,
        numericValue: ruinProb,
        formatted: `${(ruinProb * 100).toFixed(3)}%`,
        status,
        note: `With ${n} risk units and ${(p * 100).toFixed(1)}% win rate, ruin chance is ${(ruinProb * 100).toFixed(3)}%`,
        noteVi: `Với ${n} đơn vị rủi ro và tỷ lệ thắng ${(p * 100).toFixed(1)}%, xác suất cháy là ${(ruinProb * 100).toFixed(3)}%`,
        details: { ruinProb, winRate: p, capitalUnits: n },
      };
    },
  },
  {
    id: "7.6",
    stageId: 7,
    name: "Hard Kill Switch Condition",
    nameVi: "Cơ Chế Ngắt Khẩn Cấp (Hard Kill Switch)",
    formulaLatex: "\\text{Halt} = \\mathbb{I}\\left( E_t < \\text{Peak} \\cdot (1 - \\text{DD}_{\\max}) \\right)",
    summary: "Non-negotiable circuit breaker instantly revoking trading authorization when drawdown limit is breached.",
    summaryVi: "Cầu dao bảo vệ bất khả xâm phạm ngay lập tức đình chỉ quyền giao dịch khi chạm ngưỡng sụt giảm vốn tối đa.",
    example: "Peak = $10,000, MaxDD = 10% ($1,000) -> If Equity < $9,000: EMERGENCY KILL SWITCH TRIGGERED.",
    failsWhen: "Gaps over weekend or slippage through stop loss causing account to blow past kill switch line.",
    failsWhenVi: "Gap cuối tuần hoặc trượt giá nặng nhảy cóc xuyên thủng ngưỡng ngắt khẩn cấp trước khi kịp đóng lệnh.",
    inputParams: [
      { key: "peakEquity", label: "Peak Equity ($)", labelVi: "Đỉnh vốn ($)", defaultValue: 10000, min: 100, max: 10000000 },
      { key: "currentEquity", label: "Current Equity ($)", labelVi: "Vốn hiện tại ($)", defaultValue: 9650, min: 10, max: 10000000 },
      { key: "maxAllowedDdPct", label: "Max Allowed DD (%)", labelVi: "Mức sụt giảm tối đa (%)", defaultValue: 10.0, min: 1.0, max: 50.0, step: 0.5 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let peak = params.peakEquity ?? 10000;
      let cur = params.currentEquity ?? 9650;
      const maxDdPct = params.maxAllowedDdPct ?? 10.0;

      if (ctx.accountBalance) {
        cur = ctx.accountBalance;
        peak = Math.max(peak, cur);
      }

      const thresholdEquity = peak * (1 - maxDdPct / 100);
      const isTripped = cur < thresholdEquity;
      const currentDdPct = ((peak - cur) / peak) * 100;

      return {
        value: isTripped,
        numericValue: currentDdPct,
        formatted: isTripped ? "TRIGGERED (HALT)" : `ARMED (DD: ${currentDdPct.toFixed(1)}%)`,
        status: isTripped ? "danger" : currentDdPct > maxDdPct * 0.75 ? "warning" : "ok",
        note: isTripped ? `CIRCUIT BREAKER ACTIVATED: Equity $${cur.toFixed(0)} < threshold $${thresholdEquity.toFixed(0)}` : `Safe: Current DD ${currentDdPct.toFixed(1)}% < Limit ${maxDdPct.toFixed(1)}%`,
        noteVi: isTripped ? `CẦU DAO ĐÃ NGẮT: Vốn $${cur.toFixed(0)} < ngưỡng dừng $${thresholdEquity.toFixed(0)}` : `An toàn: Sụt giảm hiện tại ${currentDdPct.toFixed(1)}% < Ngưỡng ${maxDdPct.toFixed(1)}%`,
        details: { isTripped, peak, currentEquity: cur, thresholdEquity, maxDdPct, currentDdPct },
      };
    },
  },
];
