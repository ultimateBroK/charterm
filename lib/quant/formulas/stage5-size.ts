import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";
import { getAssetContractSpec } from "../timeframe-scale";
import { calculateLossPerLot } from "@/lib/forex/instruments";
export const stage5Formulas: FormulaDefinition[] = [
  {
    id: "5.1",
    stageId: 5,
    name: "Risk-Based Position Size",
    nameVi: "Quy Mô Lệnh Theo Rủi Ro Cố Định",
    formulaLatex: "\\text{Size} = \\frac{\\text{Equity} \\cdot \\text{Risk}\\%}{|P_{\\text{entry}} - P_{\\text{stop}}|}",
    summary: "Fixed fractional dollar risk sizing ensuring each loss is capped at a strict percentage of capital.",
    summaryVi: "Định cỡ vị thế theo tỷ lệ vốn cố định đảm bảo mỗi lệnh thua bị chặn ở mức phần trăm vốn tài khoản.",
    example: "Equity = $10,000, Risk = 0.5% ($50), Stop Distance = $2.50 -> Size = 50 / 2.5 = 20 units (0.20 lot)",
    failsWhen: "Stop distance approaching zero producing astronomical leverage and margin call on opening spread.",
    failsWhenVi: "Khoảng dừng lỗ quá hẹp (tiến về 0) khiến quy mô vị thế bị phóng đại cực đại, cháy tài khoản do spread.",
    inputParams: [
      { key: "equity", label: "Account Equity ($)", labelVi: "Vốn tài khoản ($)", defaultValue: 10000, min: 100, max: 10000000 },
      { key: "riskPct", label: "Risk Percent (%)", labelVi: "Tỷ lệ rủi ro (%)", defaultValue: 0.5, min: 0.1, max: 10.0, step: 0.1 },
      { key: "entryPrice", label: "Entry Price ($)", labelVi: "Giá vào lệnh ($)", defaultValue: 2000, min: 0.001, max: 1000000 },
      { key: "stopPrice", label: "Stop Loss ($)", labelVi: "Giá dừng lỗ ($)", defaultValue: 1990, min: 0.001, max: 1000000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const spec = getAssetContractSpec(ctx.symbol);
      const eq = ctx.accountBalance || params.equity || 10000;
      const riskFraction = (ctx.riskPercent || params.riskPct || 0.5) / 100;

      let entry = params.entryPrice;
      let stop = params.stopPrice;

      if (entry === undefined || stop === undefined) {
        const curPrice = ctx.currentPrice ?? spec.defaultPrice;
        entry = curPrice;
        const stopPoints =
          spec.category === "crypto"
            ? entry * 0.005
            : spec.category === "forex"
            ? (ctx.symbol?.toUpperCase().includes("JPY") ? 0.50 : 0.0020)
            : 10;
        stop = entry - stopPoints;
      }

      const stopDist = Math.abs(entry - stop);
      if (stopDist <= 0.00001) {
        return { value: 0, numericValue: 0, formatted: "Invalid SL", status: "danger", note: "Stop distance cannot be zero" };
      }

      const dollarRisk = eq * riskFraction;
      const symbol = ctx.symbol || "EURUSD";
      const { lossPerLot } = calculateLossPerLot(symbol, entry, stop);
      const effectiveLossPerLot = lossPerLot > 0 ? lossPerLot : stopDist * spec.lotMultiplier;
      const calculatedLots = dollarRisk / effectiveLossPerLot;
      const units = calculatedLots * spec.lotMultiplier;
      return {
        value: units,
        numericValue: units,
        formatted: `${units.toFixed(spec.category === "forex" ? 0 : 2)} units (~${calculatedLots.toFixed(2)} ${spec.lotUnitLabel})`,
        status: "ok",
        note: `Risking $${dollarRisk.toFixed(2)} (${(riskFraction * 100).toFixed(1)}%) across $${stopDist.toFixed(spec.category === "forex" ? 4 : 2)} stop`,
        noteVi: `Rủi ro $${dollarRisk.toFixed(2)} (${(riskFraction * 100).toFixed(1)}%) trên khoảng cắt lỗ $${stopDist.toFixed(spec.category === "forex" ? 4 : 2)}`,
        details: { units, calculatedLots, dollarRisk, stopDist, equity: eq, riskFraction, entry, stop, category: spec.category },
      };
    },
  },
  {
    id: "5.2",
    stageId: 5,
    name: "Discrete Kelly Criterion",
    nameVi: "Công Thức Định Cỡ Vốn Kelly Rời Rạc",
    formulaLatex: "f^* = p - \\frac{1 - p}{b}, \\quad f_{\\text{half}} = 0.5 \\cdot f^*",
    summary: "Optimal bet sizing maximizing asymptotic logarithmic wealth growth rate with conservative half-Kelly buffer.",
    summaryVi: "Định cỡ cược tối ưu hóa tốc độ tăng trưởng vốn logarit dài hạn kèm đệm an toàn half-Kelly 50%.",
    example: "p = 0.55, b = 1.5 -> f* = 0.55 - 0.45/1.5 = 0.25 (25% Kelly) -> Half-Kelly = 12.5%",
    failsWhen: "Overestimating edge or payoff ratio b, which causes severe Kelly overbetting and fatal drawdowns.",
    failsWhenVi: "Ảo tưởng kỳ vọng thắng hoặc tỷ lệ b khiến cược quá tay (overbetting) dẫn đến sập tài khoản.",
    inputParams: [
      { key: "winRate", label: "Win Probability (p)", labelVi: "Xác suất thắng (p)", defaultValue: 0.52, min: 0.1, max: 0.95, step: 0.01 },
      { key: "payoffRatio", label: "Payoff Ratio (b = W/L)", labelVi: "Tỷ lệ trả thưởng (b)", defaultValue: 1.5, min: 0.2, max: 10.0, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let p = params.winRate ?? 0.52;
      let b = params.payoffRatio ?? 1.5;

      if (ctx.recentTrades && ctx.recentTrades.length >= 10) {
        const wins = ctx.recentTrades.filter((t) => t.pnlUsd > 0);
        const losses = ctx.recentTrades.filter((t) => t.pnlUsd < 0);
        if (wins.length > 0 && losses.length > 0) {
          p = wins.length / ctx.recentTrades.length;
          const avgW = wins.reduce((acc, t) => acc + t.pnlUsd, 0) / wins.length;
          const avgL = Math.abs(losses.reduce((acc, t) => acc + t.pnlUsd, 0) / losses.length);
          if (avgL > 0) b = avgW / avgL;
        }
      }

      const fStar = p - (1 - p) / b;
      const halfKelly = Math.max(0, fStar * 0.5);

      const status = fStar <= 0 ? "danger" : fStar > 0.4 ? "warning" : "ok";

      return {
        value: halfKelly,
        numericValue: halfKelly,
        formatted: `Half-Kelly: ${(halfKelly * 100).toFixed(1)}% (Full: ${(fStar * 100).toFixed(1)}%)`,
        status,
        note: fStar <= 0 ? "Negative expectancy: Bet size = 0" : `Safe half-Kelly allocation ${(halfKelly * 100).toFixed(1)}%`,
        noteVi: fStar <= 0 ? "Kỳ vọng âm: Không được vào lệnh (Size = 0)" : `Phân bổ an toàn half-Kelly ${(halfKelly * 100).toFixed(1)}%`,
        details: { fStar, halfKelly, winRate: p, payoffRatio: b },
      };
    },
  },
  {
    id: "5.3",
    stageId: 5,
    name: "Continuous Kelly Criterion",
    nameVi: "Định Cỡ Kelly Liên Tục (Drift / Variance)",
    formulaLatex: "f^* = \\frac{\\mu - r_f}{\\sigma^2}",
    summary: "Continuous Merton-Kelly fraction for diffusion processes based on excess drift over variance.",
    summaryVi: "Tỷ trọng đầu tư tối ưu Merton-Kelly liên tục dựa trên tỷ số giữa tốc độ tăng trưởng thặng dư và phương sai.",
    example: "μ = 12%, r_f = 2%, σ = 20% -> f* = 0.10 / 0.04 = 2.50x leverage",
    failsWhen: "Unstable volatility regime jumps where variance spikes tenfold overnight.",
    failsWhenVi: "Biến động thị trường nhảy vọt đột ngột khiến phương sai tăng gấp 10 lần trong đêm.",
    inputParams: [
      { key: "driftPct", label: "Expected Return μ (%)", labelVi: "Lợi nhuận kỳ vọng μ (%)", defaultValue: 12.0, min: -20, max: 100 },
      { key: "rfPct", label: "Risk-Free Rate r_f (%)", labelVi: "Lãi suất phi rủi ro (%)", defaultValue: 2.0, min: 0, max: 15 },
      { key: "volPct", label: "Volatility σ (%)", labelVi: "Độ biến động σ (%)", defaultValue: 20.0, min: 1, max: 100 },
    ],
    compute: (params): QuantFormulaResult => {
      const mu = (params.driftPct ?? 12.0) / 100;
      const rf = (params.rfPct ?? 2.0) / 100;
      const sigma = (params.volPct ?? 20.0) / 100;

      const varSigma = Math.pow(sigma, 2);
      if (varSigma <= 0.000001) {
        return { value: 0, numericValue: 0, formatted: "0.00x", status: "neutral" };
      }

      const fStar = (mu - rf) / varSigma;
      const halfKelly = fStar * 0.5;

      return {
        value: halfKelly,
        numericValue: halfKelly,
        formatted: `${halfKelly.toFixed(2)}x (Half-Kelly)`,
        status: halfKelly > 2.0 ? "warning" : halfKelly <= 0 ? "danger" : "ok",
        note: `Full continuous Kelly: ${fStar.toFixed(2)}x leverage`,
        noteVi: `Đòn bẩy Kelly đầy đủ: ${fStar.toFixed(2)}x`,
        details: { fStar, halfKelly, mu, rf, sigma, variance: varSigma },
      };
    },
  },
  {
    id: "5.4",
    stageId: 5,
    name: "Volatility Targeting",
    nameVi: "Định Cỡ Mục Tiêu Biến Động (Vol Target)",
    formulaLatex: "w_t = \\min\\left( \\frac{\\sigma_{\\text{target}}}{\\sigma_{\\text{realized}}}, \\; L_{\\max} \\right)",
    summary: "Systematically scales exposure inversely with market volatility to maintain constant portfolio risk envelope.",
    summaryVi: "Tự động điều chỉnh tỷ trọng vị thế nghịch đảo với độ biến động thực tế để giữ mức rủi ro danh mục ổn định.",
    example: "σ_target = 10%, σ_realized = 15% -> w = 10/15 = 0.67x (De-lever position)",
    failsWhen: "Sudden vol crashes where lag in realized vol estimator causes under-allocation after market bottom.",
    failsWhenVi: "Đáy hoảng loạn qua đi nhưng độ trễ ước lượng biến động khiến bot bỏ lỡ sóng hồi phục ban đầu.",
    inputParams: [
      { key: "targetVolPct", label: "Target Vol (%)", labelVi: "Biến động mục tiêu (%)", defaultValue: 10.0, min: 2, max: 50 },
      { key: "maxLeverage", label: "Max Leverage Cap", labelVi: "Đòn bẩy tối đa", defaultValue: 2.0, min: 0.5, max: 10.0, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const targetVol = (params.targetVolPct ?? 10.0) / 100;
      const maxL = params.maxLeverage ?? 2.0;

      let realizedVol = 0.15; // default fallback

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
          realizedVol = Math.sqrt(v) * Math.sqrt(252);
        }
      }

      if (realizedVol <= 0.001) realizedVol = 0.001;

      const weight = Math.min(maxL, targetVol / realizedVol);
      const status = weight < 0.5 ? "warning" : "ok";

      return {
        value: weight,
        numericValue: weight,
        formatted: `${(weight * 100).toFixed(1)}% (${weight.toFixed(2)}x)`,
        status,
        note: `Target ${(targetVol * 100).toFixed(1)}% / Realized ${(realizedVol * 100).toFixed(1)}% (Cap ${maxL}x)`,
        noteVi: `Mục tiêu ${(targetVol * 100).toFixed(1)}% / Thực tế ${(realizedVol * 100).toFixed(1)}% (Giới hạn ${maxL}x)`,
        details: { weight, targetVol, realizedVol, maxLeverage: maxL },
      };
    },
  },
  {
    id: "5.5",
    stageId: 5,
    name: "Risk Parity Weighting",
    nameVi: "Phân Bổ Cân Bằng Rủi Ro (Risk Parity)",
    formulaLatex: "w_i = \\frac{1 / \\sigma_i}{\\sum_j 1 / \\sigma_j}",
    summary: "Allocates capital across assets such that each component contributes an equal share of volatility risk.",
    summaryVi: "Phân bổ vốn giữa các tài sản sao cho mỗi thành phần đóng góp tỷ trọng rủi ro biến động ngang nhau.",
    example: "Asset A σ=10%, Asset B σ=30% -> w_A = 75%, w_B = 25%",
    failsWhen: "Correlations spike towards 1.0 during liquidity contagion, destroying diversification benefit.",
    failsWhenVi: "Tương quan nhảy vọt lên 1.0 trong khủng hoảng thanh khoản phá vỡ hoàn toàn lợi thế đa dạng hóa.",
    inputParams: [
      { key: "volAssetA", label: "Asset A Vol (%)", labelVi: "Biến động tài sản A (%)", defaultValue: 10.0, min: 1, max: 100 },
      { key: "volAssetB", label: "Asset B Vol (%)", labelVi: "Biến động tài sản B (%)", defaultValue: 25.0, min: 1, max: 100 },
    ],
    compute: (params): QuantFormulaResult => {
      const volA = params.volAssetA ?? 10.0;
      const volB = params.volAssetB ?? 25.0;

      const invA = 1 / Math.max(0.01, volA);
      const invB = 1 / Math.max(0.01, volB);
      const sumInv = invA + invB;

      const weightA = invA / sumInv;
      const weightB = invB / sumInv;

      return {
        value: weightA,
        numericValue: weightA,
        formatted: `A: ${(weightA * 100).toFixed(1)}% | B: ${(weightB * 100).toFixed(1)}%`,
        status: "ok",
        note: `Inverse vol weighting gives higher capital to safer asset A`,
        noteVi: `Trọng số nghịch đảo biến động gán tỷ trọng cao hơn cho tài sản A an toàn hơn`,
        details: { weightA, weightB, volA, volB },
      };
    },
  },
  {
    id: "5.6",
    stageId: 5,
    name: "Estimated Liquidation Price",
    nameVi: "Ước Lượng Giá Cháy Tài Khoản (Liquidation Price)",
    formulaLatex: "P_{\\text{liq}} = P_{\\text{entry}} \\cdot \\left(1 - \\frac{1}{L} + \\text{MMR}\\right)",
    summary: "Exact price boundary where exchange or broker liquidates position based on leverage L and maintenance margin rate MMR.",
    summaryVi: "Ngưỡng giá chính xác kích hoạt thanh lý vị thế cưỡng bức dựa trên đòn bẩy L và tỷ lệ ký quỹ duy trì MMR.",
    example: "Entry = $2000, Leverage = 20x (1/L = 0.05), MMR = 0.5% -> P_liq = 2000 * (1 - 0.05 + 0.005) = $1910",
    failsWhen: "Funding fee deductions, overnight rollover swap charges, or wide liquidation penalty slippage.",
    failsWhenVi: "Khấu trừ phí funding âm kéo dài hoặc dãn spread ban đêm kích hoạt thanh lý sớm hơn tính toán.",
    inputParams: [
      { key: "entryPrice", label: "Entry Price ($)", labelVi: "Giá vào lệnh ($)", defaultValue: 2000, min: 0.01, max: 1000000 },
      { key: "leverage", label: "Leverage (x)", labelVi: "Đòn bẩy (x)", defaultValue: 20, min: 1, max: 500 },
      { key: "mmrPct", label: "Maintenance Margin (%)", labelVi: "Ký quỹ duy trì (%)", defaultValue: 0.5, min: 0.1, max: 10.0, step: 0.1 },
    ],
    compute: (params): QuantFormulaResult => {
      const entry = params.entryPrice || 2000;
      const lev = params.leverage || 20;
      const mmr = (params.mmrPct || 0.5) / 100;

      const pLiq = entry * (1 - 1 / lev + mmr);
      const bufferPct = ((entry - pLiq) / entry) * 100;
      const status = bufferPct < 2.0 ? "danger" : bufferPct < 5.0 ? "warning" : "ok";

      return {
        value: pLiq,
        numericValue: pLiq,
        formatted: `$${pLiq.toFixed(2)} (-${bufferPct.toFixed(2)}%)`,
        status,
        note: `Buffer before liquidation: ${bufferPct.toFixed(2)}% drop from entry`,
        noteVi: `Đệm an toàn trước khi thanh lý: giảm ${bufferPct.toFixed(2)}% từ điểm vào`,
        details: { pLiq, bufferPct, entry, leverage: lev, mmr },
      };
    },
  },
];
