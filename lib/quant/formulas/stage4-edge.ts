import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";

export const stage4Formulas: FormulaDefinition[] = [
  {
    id: "4.1",
    stageId: 4,
    name: "Expected Value (EV)",
    nameVi: "Kỳ Vọng Toán Học (EV)",
    formulaLatex: "EV = p \\cdot W - (1 - p) \\cdot L",
    summary: "Mathematical dollar or point expectation per trade based on win probability and average win/loss payoff.",
    summaryVi: "Kỳ vọng toán học trên mỗi lệnh dựa vào xác suất thắng và tỷ lệ ăn/thua trung bình.",
    example: "p = 0.50, W = $300, L = $150 -> EV = 0.50*300 - 0.50*150 = +$75/trade",
    failsWhen: "Negative skew payoff profiles with rare catastrophic left-tail losses (e.g. martingales or unhedged options).",
    failsWhenVi: "Hệ thống có đuôi rủi ro trái thảm họa (nhồi lệnh gồng lỗ martingale hoặc bán quyền chọn không phòng hộ).",
    inputParams: [
      { key: "winRate", label: "Win Probability (p)", labelVi: "Xác suất thắng (p)", defaultValue: 0.50, min: 0.05, max: 0.95, step: 0.01 },
      { key: "avgWin", label: "Average Win ($)", labelVi: "Lợi nhuận trung bình ($)", defaultValue: 300, min: 1, max: 100000 },
      { key: "avgLoss", label: "Average Loss ($)", labelVi: "Thua lỗ trung bình ($)", defaultValue: 150, min: 1, max: 100000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let p = params.winRate ?? 0.50;
      let w = params.avgWin ?? 300;
      let l = params.avgLoss ?? 150;

      // Extract from recent backtest trades if available
      if (ctx.recentTrades && ctx.recentTrades.length >= 10) {
        const wins = ctx.recentTrades.filter((t) => t.pnlUsd > 0);
        const losses = ctx.recentTrades.filter((t) => t.pnlUsd < 0);
        if (wins.length > 0 && losses.length > 0) {
          p = wins.length / ctx.recentTrades.length;
          w = wins.reduce((acc, t) => acc + t.pnlUsd, 0) / wins.length;
          l = Math.abs(losses.reduce((acc, t) => acc + t.pnlUsd, 0) / losses.length);
        }
      }

      const ev = p * w - (1 - p) * l;
      const status = ev > 0 ? "ok" : "danger";

      return {
        value: ev,
        numericValue: ev,
        formatted: `${ev >= 0 ? "+$" : "-$"}${Math.abs(ev).toFixed(2)}/trade`,
        status,
        note: `p=${(p * 100).toFixed(1)}%, Win=$${w.toFixed(0)}, Loss=$${l.toFixed(0)}`,
        noteVi: `Tỷ lệ thắng=${(p * 100).toFixed(1)}%, Lãi=$${w.toFixed(0)}, Lỗ=$${l.toFixed(0)}`,
        details: { ev, winRate: p, avgWin: w, avgLoss: l },
      };
    },
  },
  {
    id: "4.2",
    stageId: 4,
    name: "Breakeven Win Rate",
    nameVi: "Xác Suất Thắng Hòa Vốn (Breakeven)",
    formulaLatex: "p^* = \\frac{1}{1 + W / L}",
    summary: "Minimum required win rate for positive expectancy given the strategy's reward-to-risk ratio (b = W/L).",
    summaryVi: "Xác suất thắng tối thiểu cần thiết để đạt điểm hòa vốn dựa trên tỷ lệ R:R của chiến lược.",
    example: "R:R = 2.0:1 (W/L = 2.0) -> p* = 1 / (1 + 2.0) = 33.33%",
    failsWhen: "Ignoring trade execution friction (spread + commission + slippage) which pushes actual breakeven higher.",
    failsWhenVi: "Bỏ qua chi phí ma sát lệnh (spread, phí hoa hồng và trượt giá) làm tăng ngưỡng hòa vốn thực tế.",
    inputParams: [
      { key: "rrRatio", label: "Reward-to-Risk (W/L)", labelVi: "Tỷ lệ R:R (W/L)", defaultValue: 2.0, min: 0.1, max: 20.0, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let b = params.rrRatio ?? 2.0;

      if (ctx.recentTrades && ctx.recentTrades.length >= 10) {
        const wins = ctx.recentTrades.filter((t) => t.pnlUsd > 0);
        const losses = ctx.recentTrades.filter((t) => t.pnlUsd < 0);
        if (wins.length > 0 && losses.length > 0) {
          const avgW = wins.reduce((acc, t) => acc + t.pnlUsd, 0) / wins.length;
          const avgL = Math.abs(losses.reduce((acc, t) => acc + t.pnlUsd, 0) / losses.length);
          if (avgL > 0) b = avgW / avgL;
        }
      }

      const pStar = 1 / (1 + b);

      return {
        value: pStar,
        numericValue: pStar,
        formatted: `${(pStar * 100).toFixed(1)}%`,
        status: "ok",
        note: `At ${b.toFixed(2)}:1 R:R, need >${(pStar * 100).toFixed(1)}% win rate for edge`,
        noteVi: `Tại tỷ lệ R:R ${b.toFixed(2)}:1, cần thắng >${(pStar * 100).toFixed(1)}% để có lợi thế`,
        details: { pStar, rrRatio: b },
      };
    },
  },
  {
    id: "4.3",
    stageId: 4,
    name: "Expectancy in R",
    nameVi: "Kỳ Vọng Tính Theo Bội Số R",
    formulaLatex: "E[R] = p \\cdot R_{\\text{win}} - (1 - p) \\cdot 1.0",
    summary: "Normalized strategy expectancy expressed in units of standardized initial risk R.",
    summaryVi: "Kỳ vọng chiến lược chuẩn hóa tính theo đơn vị rủi ro ban đầu R.",
    example: "p = 0.45, R_win = 2.5R -> E[R] = 0.45*2.5 - 0.55*1.0 = +0.575R per trade",
    failsWhen: "Premature manual trade interventions violating planned R payoffs (e.g. closing at 0.5R or moving stop to -2R).",
    failsWhenVi: "Can thiệp tâm lý đóng lệnh non 0.5R hoặc kéo dãn stop loss thành -2R làm méo số R.",
    inputParams: [
      { key: "winRate", label: "Win Rate (p)", labelVi: "Tỷ lệ thắng (p)", defaultValue: 0.45, min: 0.1, max: 0.95, step: 0.01 },
      { key: "rWin", label: "Avg Win in R", labelVi: "Lãi TB theo R", defaultValue: 2.2, min: 0.5, max: 10.0, step: 0.1 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let p = params.winRate ?? 0.45;
      let rWin = params.rWin ?? 2.2;

      if (ctx.recentTrades && ctx.recentTrades.length >= 10) {
        const wins = ctx.recentTrades.filter((t) => t.pnlR > 0);
        p = wins.length / ctx.recentTrades.length;
        if (wins.length > 0) {
          rWin = wins.reduce((acc, t) => acc + t.pnlR, 0) / wins.length;
        }
      }

      const er = p * rWin - (1 - p) * 1.0;
      const status = er > 0.3 ? "ok" : er > 0 ? "neutral" : "danger";

      return {
        value: er,
        numericValue: er,
        formatted: `${er >= 0 ? "+" : ""}${er.toFixed(2)}R`,
        status,
        note: `Expected return: ${er.toFixed(2)} units of risk per execution`,
        noteVi: `Lợi nhuận kỳ vọng: ${er.toFixed(2)} lần mức rủi ro mỗi lần vào lệnh`,
        details: { er, winRate: p, rWin },
      };
    },
  },
  {
    id: "4.4",
    stageId: 4,
    name: "Profit Factor",
    nameVi: "Hệ Số Lợi Nhuận (Profit Factor)",
    formulaLatex: "PF = \\frac{\\sum \\text{Gross Wins}}{\\sum \\text{Gross Losses}}",
    summary: "Ratio of total dollar gross profits to total dollar gross losses across all closed positions.",
    summaryVi: "Tỷ số giữa tổng lợi nhuận gộp và tổng thua lỗ gộp trên toàn bộ các vị thế đã đóng.",
    example: "Gross Wins = $18,400, Gross Losses = $10,200 -> PF = 1.80 (Institutional Grade A)",
    failsWhen: "Small sample sizes (<30 trades) where one large outlier winning trade inflates PF artificially.",
    failsWhenVi: "Mẫu giao dịch quá nhỏ (<30 lệnh) khi một lệnh ăn may ngoại lai phóng đại PF giả tạo.",
    inputParams: [
      { key: "grossWins", label: "Gross Wins ($)", labelVi: "Tổng lãi gộp ($)", defaultValue: 18000, min: 0, max: 1000000 },
      { key: "grossLosses", label: "Gross Losses ($)", labelVi: "Tổng lỗ gộp ($)", defaultValue: 10000, min: 1, max: 1000000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      let gw = params.grossWins ?? 18000;
      let gl = params.grossLosses ?? 10000;

      if (ctx.recentTrades && ctx.recentTrades.length >= 5) {
        gw = ctx.recentTrades.filter((t) => t.pnlUsd > 0).reduce((acc, t) => acc + t.pnlUsd, 0);
        gl = Math.abs(ctx.recentTrades.filter((t) => t.pnlUsd < 0).reduce((acc, t) => acc + t.pnlUsd, 0));
      }

      if (gl <= 0) {
        return {
          value: gw > 0 ? 99.9 : 1.0,
          numericValue: gw > 0 ? 99.9 : 1.0,
          formatted: gw > 0 ? "Infinite (0 loss)" : "1.00",
          status: "ok",
        };
      }

      const pf = gw / gl;
      const status = pf >= 1.75 ? "ok" : pf >= 1.25 ? "neutral" : "danger";

      return {
        value: pf,
        numericValue: pf,
        formatted: `${pf.toFixed(2)}`,
        status,
        note: pf >= 1.75 ? "Institutional Grade A (PF >= 1.75)" : pf >= 1.25 ? "Acceptable Edge (1.25 - 1.75)" : "Sub-par / Degrading (< 1.25)",
        noteVi: pf >= 1.75 ? "Chuẩn tổ chức Hạng A (PF >= 1.75)" : pf >= 1.25 ? "Lợi thế chấp nhận được (1.25 - 1.75)" : "Kém / Bào mòn vốn (< 1.25)",
        details: { pf, grossWins: gw, grossLosses: gl },
      };
    },
  },
  {
    id: "4.5",
    stageId: 4,
    name: "Bayesian Win Rate",
    nameVi: "Xác Suất Thắng Bayesian (Beta Prior)",
    formulaLatex: "\\hat{p} = \\frac{\\alpha + \\text{wins}}{\\alpha + \\beta + n}",
    summary: "Bayesian posterior probability of winning updated with Beta(2, 2) uninformative or domain prior.",
    summaryVi: "Xác suất hậu nghiệm Bayesian cập nhật từ phân phối tiên nghiệm Beta(2, 2) chống hiện tượng ảo tưởng mẫu nhỏ.",
    example: "Prior Beta(2, 2), 7 wins out of 10 trades -> Posterior p = (2 + 7) / (2 + 2 + 10) = 9/14 ≈ 64.3% (not 70%)",
    failsWhen: "Unrealistically tight or biased priors preventing the model from adapting to new empirical regime data.",
    failsWhenVi: "Đặt niềm tin tiên nghiệm (prior) quá cứng nhắc khiến mô hình không thích ứng với dữ liệu mới.",
    inputParams: [
      { key: "alphaPrior", label: "Alpha Prior (α)", labelVi: "Hệ số Alpha tiên nghiệm", defaultValue: 2, min: 1, max: 20 },
      { key: "betaPrior", label: "Beta Prior (β)", labelVi: "Hệ số Beta tiên nghiệm", defaultValue: 2, min: 1, max: 20 },
      { key: "sampleWins", label: "Observed Wins", labelVi: "Số lệnh thắng thực tế", defaultValue: 14, min: 0, max: 1000 },
      { key: "sampleTotal", label: "Total Trades", labelVi: "Tổng số lệnh thực tế", defaultValue: 25, min: 1, max: 1000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const alpha = params.alphaPrior ?? 2;
      const beta = params.betaPrior ?? 2;
      let wins = params.sampleWins ?? 14;
      let n = params.sampleTotal ?? 25;

      if (ctx.recentTrades && ctx.recentTrades.length > 0) {
        wins = ctx.recentTrades.filter((t) => t.pnlUsd > 0).length;
        n = ctx.recentTrades.length;
      }

      const pBayes = (alpha + wins) / (alpha + beta + n);
      const empiricalP = n > 0 ? wins / n : 0.5;

      return {
        value: pBayes,
        numericValue: pBayes,
        formatted: `${(pBayes * 100).toFixed(1)}%`,
        status: pBayes >= 0.5 ? "ok" : "warning",
        note: `Posterior: ${(pBayes * 100).toFixed(1)}% (Empirical: ${(empiricalP * 100).toFixed(1)}%, n=${n})`,
        noteVi: `Hậu nghiệm: ${(pBayes * 100).toFixed(1)}% (Thực tế: ${(empiricalP * 100).toFixed(1)}%, n=${n})`,
        details: { pBayes, empiricalP, wins, total: n, alpha, beta },
      };
    },
  },
  {
    id: "4.6",
    stageId: 4,
    name: "Net Edge After Friction",
    nameVi: "Lợi Thế Ròng Sau Ma Sát (Net Edge)",
    formulaLatex: "\\text{Edge}_{\\text{net}} = \\text{Edge}_{\\text{gross}} - 2 \\cdot (\\text{Fee} + \\text{Slippage})",
    summary: "Deducts two-way transaction costs and market impact from theoretical gross edge to verify positive net profitability.",
    summaryVi: "Khấu trừ chi phí hai chiều (hoa hồng + trượt giá) khỏi lợi thế lý thuyết để xác nhận lợi nhuận ròng thực tế.",
    example: "Gross edge = 0.80% / trade, Roundtrip fee = 0.15%, Slippage = 0.10% -> Net edge = 0.80 - 0.50 = +0.30%",
    failsWhen: "High-frequency strategies where fee drag completely devours the tiny theoretical alpha.",
    failsWhenVi: "Chiến lược scalping tần suất cao bị phí sàn và spread bào mòn toàn bộ lợi thế lý thuyết.",
    inputParams: [
      { key: "grossEdgePct", label: "Gross Edge (%)", labelVi: "Lợi thế gộp (%)", defaultValue: 0.85, min: -2.0, max: 10.0, step: 0.05 },
      { key: "feePct", label: "Fee Per Side (%)", labelVi: "Phí 1 chiều (%)", defaultValue: 0.05, min: 0.001, max: 0.5, step: 0.005 },
      { key: "slipPct", label: "Slippage Per Side (%)", labelVi: "Trượt giá 1 chiều (%)", defaultValue: 0.04, min: 0.0, max: 0.5, step: 0.005 },
    ],
    compute: (params): QuantFormulaResult => {
      const gross = (params.grossEdgePct ?? 0.85) / 100;
      const fee = (params.feePct ?? 0.05) / 100;
      const slip = (params.slipPct ?? 0.04) / 100;

      const friction = 2 * (fee + slip);
      const netEdge = gross - friction;
      const status = netEdge > 0.002 ? "ok" : netEdge > 0 ? "warning" : "danger";

      return {
        value: netEdge,
        numericValue: netEdge,
        formatted: `${(netEdge * 100).toFixed(3)}%`,
        status,
        note: `Gross ${(gross * 100).toFixed(2)}% - Friction ${(friction * 100).toFixed(2)}%`,
        noteVi: `Lợi thế gộp ${(gross * 100).toFixed(2)}% - Ma sát ${(friction * 100).toFixed(2)}%`,
        details: { netEdge, gross, friction, fee, slip },
      };
    },
  },
];
