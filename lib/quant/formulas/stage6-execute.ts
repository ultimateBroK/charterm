import type { FormulaDefinition, QuantContext, QuantFormulaResult } from "../types";
import { getAssetContractSpec } from "../timeframe-scale";

export const stage6Formulas: FormulaDefinition[] = [
  {
    id: "6.1",
    stageId: 6,
    name: "Relative Spread Cost",
    nameVi: "Chi Phí Chênh Lệch Giá Spread Tương Đối",
    formulaLatex: "\\text{Spread} = \\frac{P_{\\text{ask}} - P_{\\text{bid}}}{P_{\\text{mid}}}",
    summary: "Normalized fraction of asset value lost immediately upon crossing the market bid-ask spread.",
    summaryVi: "Tỷ lệ phần trăm giá trị tài sản mất ngay lập tức khi thực hiện lệnh khớp qua spread.",
    example: "Ask = 2000.30, Bid = 2000.10, Mid = 2000.20 -> Spread = 0.20 / 2000.20 = 0.010% (1.0 pip)",
    failsWhen: "Sudden spread blowouts during news releases where spread widens 10x-50x (e.g. NFP, CPI).",
    failsWhenVi: "Hiện tượng dãn spread kinh hoàng trong giờ ra tin đỏ (NFP, CPI) khi spread tăng gấp 10-50 lần.",
    inputParams: [
      { key: "askPrice", label: "Ask Price ($)", labelVi: "Giá Ask ($)", defaultValue: 2000.30, min: 0.001, max: 1000000 },
      { key: "bidPrice", label: "Bid Price ($)", labelVi: "Giá Bid ($)", defaultValue: 2000.10, min: 0.001, max: 1000000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const spec = getAssetContractSpec(ctx.symbol);
      let ask = params.askPrice;
      let bid = params.bidPrice;

      if (ctx.orderBookProxy && ctx.orderBookProxy.bestBid && ctx.orderBookProxy.bestAsk) {
        ask = ctx.orderBookProxy.bestAsk;
        bid = ctx.orderBookProxy.bestBid;
      } else if (ask === undefined || bid === undefined) {
        const curPrice = ctx.currentPrice ?? spec.defaultPrice;
        bid = curPrice;
        ask = curPrice + spec.defaultSpread;
      }

      const mid = (ask + bid) / 2;
      if (mid <= 0) return { value: 0, numericValue: 0, formatted: "0.00%", status: "neutral" };

      const diff = ask - bid;
      const relSpread = diff / mid;
      const decimals = spec.category === "forex" ? 5 : 2;
      const status = relSpread > 0.0005 ? "warning" : "ok";

      return {
        value: relSpread,
        numericValue: relSpread,
        formatted: `${(relSpread * 100).toFixed(4)}% (~$${diff.toFixed(decimals)})`,
        status,
        note: `Bid: ${bid.toFixed(decimals)} | Ask: ${ask.toFixed(decimals)} (Diff: $${diff.toFixed(decimals)})`,
        noteVi: `Giá Mua: ${bid.toFixed(decimals)} | Giá Bán: ${ask.toFixed(decimals)} (Chênh lệch: $${diff.toFixed(decimals)})`,
        details: { relSpread, diff, mid, bid, ask },
      };
    },
  },
  {
    id: "6.2",
    stageId: 6,
    name: "Order Book Microprice",
    nameVi: "Giá Cân Bằng Vi Mô (Microprice)",
    formulaLatex: "P_{\\text{micro}} = \\frac{P_{\\text{bid}} Q_{\\text{ask}} + P_{\\text{ask}} Q_{\\text{bid}}}{Q_{\\text{bid}} + Q_{\\text{ask}}}",
    summary: "Fair instantaneous price weighted by opposite-side depth queues (higher bid queue pulls price towards ask).",
    summaryVi: "Mức giá vi mô tức thời có trọng số bởi thanh khoản hàng đợi đối ứng (hàng chờ bid lớn kéo giá sát ask).",
    example: "P_b=2000, Q_b=80; P_a=2001, Q_a=20 -> P_micro = (2000*20 + 2001*80)/100 = 2000.80 (near ask)",
    failsWhen: "Hidden non-displayed orders or dark pool prints that bypass top-of-book visible queue counts.",
    failsWhenVi: "Lệnh ẩn giấu thanh khoản (dark pool) không hiển thị trên top-of-book khiến microprice tính lệch.",
    inputParams: [
      { key: "bidPrice", label: "Bid Price ($)", labelVi: "Giá Bid ($)", defaultValue: 2000.0, min: 0.001, max: 1000000 },
      { key: "askPrice", label: "Ask Price ($)", labelVi: "Giá Ask ($)", defaultValue: 2001.0, min: 0.001, max: 1000000 },
      { key: "bidQty", label: "Bid Quantity (Q_b)", labelVi: "Khối lượng Bid", defaultValue: 80, min: 1, max: 100000 },
      { key: "askQty", label: "Ask Quantity (Q_a)", labelVi: "Khối lượng Ask", defaultValue: 20, min: 1, max: 100000 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const spec = getAssetContractSpec(ctx.symbol);
      let pb = params.bidPrice;
      let pa = params.askPrice;
      let qb = params.bidQty ?? 80;
      let qa = params.askQty ?? 20;

      if (ctx.orderBookProxy) {
        if (ctx.orderBookProxy.bestBid && ctx.orderBookProxy.bestAsk) {
          pb = ctx.orderBookProxy.bestBid;
          pa = ctx.orderBookProxy.bestAsk;
        }
        qb = ctx.orderBookProxy.bidDepth || qb;
        qa = ctx.orderBookProxy.askDepth || qa;
      } else if (pb === undefined || pa === undefined) {
        const curPrice = ctx.currentPrice ?? spec.defaultPrice;
        pb = curPrice;
        pa = curPrice + spec.defaultSpread;
      }

      const totalQ = qb + qa;
      const decimals = spec.category === "forex" ? 5 : 2;
      if (totalQ <= 0) return { value: pb, numericValue: pb, formatted: `$${pb.toFixed(decimals)}`, status: "neutral" };

      const micro = (pb * qa + pa * qb) / totalQ;
      const mid = (pb + pa) / 2;
      const skew = micro - mid;

      return {
        value: micro,
        numericValue: micro,
        formatted: `$${micro.toFixed(decimals)} (${skew >= 0 ? "+" : ""}${skew.toFixed(decimals + 1)})`,
        status: "ok",
        note: `Microprice skews towards ${skew > 0 ? "Ask (Bullish)" : "Bid (Bearish)"}`,
        noteVi: `Giá vi mô lệch về phía ${skew > 0 ? "Ask (Thiên Tăng)" : "Bid (Thiên Giảm)"}`,
        details: { micro, mid, skew, qb, qa, pb, pa },
      };
    },
  },
  {
    id: "6.3",
    stageId: 6,
    name: "Square-Root Market Impact",
    nameVi: "Tác Động Thị Trường Căn Bậc Hai (Almgren-Chriss)",
    formulaLatex: "\\frac{\\Delta P}{P} \\approx Y \\cdot \\sigma \\cdot \\sqrt{\\frac{Q}{V}}",
    summary: "Institutional universal square-root law of market impact relating trade size Q to daily volume V.",
    summaryVi: "Quy luật tác động thị trường căn bậc hai của Almgren-Chriss liên hệ quy mô lệnh Q với tổng khối lượng ngày V.",
    example: "σ = 1.5%, Q = 500 lots, V = 50,000 lots (1%) -> Impact ≈ 1.5% * √0.01 = 0.15% (30 pips)",
    failsWhen: "Thin illiquid flash conditions where liquidity evaporates and impact behaves linearly or exponentially.",
    failsWhenVi: "Thị trường mất thanh khoản hoàn toàn khiến trượt giá biến thiên lũy thừa thay vì căn bậc hai.",
    inputParams: [
      { key: "orderQty", label: "Order Size Q (lots)", labelVi: "Khối lượng lệnh Q", defaultValue: 50, min: 1, max: 100000 },
      { key: "dailyVol", label: "Daily Volume V (lots)", labelVi: "Khối lượng ngày V", defaultValue: 50000, min: 100, max: 10000000 },
      { key: "dailyVolPct", label: "Daily Volatility σ (%)", labelVi: "Độ biến động ngày σ (%)", defaultValue: 1.5, min: 0.1, max: 20 },
      { key: "yFactor", label: "Impact Factor Y", labelVi: "Hệ số Y", defaultValue: 0.6, min: 0.1, max: 2.0, step: 0.1 },
    ],
    compute: (params): QuantFormulaResult => {
      const q = params.orderQty ?? 50;
      const v = params.dailyVol ?? 50000;
      const sigma = (params.dailyVolPct ?? 1.5) / 100;
      const y = params.yFactor ?? 0.6;

      const participation = q / Math.max(1, v);
      const impact = y * sigma * Math.sqrt(participation);

      const status = impact > 0.002 ? "warning" : "ok";

      return {
        value: impact,
        numericValue: impact,
        formatted: `${(impact * 100).toFixed(3)}%`,
        status,
        note: `Participation: ${(participation * 100).toFixed(3)}% of daily vol -> Impact ${(impact * 100).toFixed(3)}%`,
        noteVi: `Tỷ lệ tham gia: ${(participation * 100).toFixed(3)}% khối lượng ngày -> Trượt ${(impact * 100).toFixed(3)}%`,
        details: { impact, participation, q, v, sigma, y },
      };
    },
  },
  {
    id: "6.4",
    stageId: 6,
    name: "Volume-Weighted Average Price (VWAP)",
    nameVi: "Giá Trung Bình Trọng Số Khối Lượng (VWAP)",
    formulaLatex: "\\text{VWAP} = \\frac{\\sum_{i} P_i \\cdot Q_i}{\\sum_{i} Q_i}",
    summary: "Benchmark execution price measuring institutional trading performance over the trading session.",
    summaryVi: "Chuẩn so sánh giá khớp trung bình theo trọng số khối lượng đo lường hiệu suất thực thi lệnh tổ chức.",
    example: "Current = $2005, VWAP = $2001 -> Trading at premium above session benchmark.",
    failsWhen: "Low volume illiquid symbols where single off-market block trades heavily distort the VWAP anchor.",
    failsWhenVi: "Cặp giao dịch thanh khoản thấp khi một lệnh lô lớn ngoài sàn làm méo mó mốc VWAP.",
    inputParams: [
      { key: "barsLookback", label: "Session Bars", labelVi: "Số nến trong phiên", defaultValue: 24, min: 5, max: 200 },
    ],
    compute: (params, ctx): QuantFormulaResult => {
      const lookback = Math.min(params.barsLookback || 24, ctx.bars.length);
      if (ctx.bars.length < 3) {
        return { value: 0, numericValue: 0, formatted: "0.00", status: "neutral", note: "Insufficient bars" };
      }

      const sample = ctx.bars.slice(-lookback);
      let sumPQ = 0;
      let sumQ = 0;

      for (const bar of sample) {
        const typPrice = (bar.high + bar.low + bar.close) / 3;
        const vol = bar.volume && bar.volume > 0 ? bar.volume : 100;
        sumPQ += typPrice * vol;
        sumQ += vol;
      }

      const vwap = sumQ > 0 ? sumPQ / sumQ : sample[sample.length - 1]!.close;
      const lastClose = sample[sample.length - 1]!.close;
      const diffPct = ((lastClose - vwap) / vwap) * 100;

      return {
        value: vwap,
        numericValue: vwap,
        formatted: `$${vwap.toFixed(2)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`,
        status: "ok",
        note: `Current $${lastClose.toFixed(2)} vs VWAP $${vwap.toFixed(2)} across ${sample.length} bars`,
        noteVi: `Giá $${lastClose.toFixed(2)} so với VWAP $${vwap.toFixed(2)} trên ${sample.length} nến`,
        details: { vwap, lastClose, diffPct, sampleBars: sample.length },
      };
    },
  },
  {
    id: "6.5",
    stageId: 6,
    name: "Execution Slippage",
    nameVi: "Độ Trượt Giá Khớp Lệnh (Slippage)",
    formulaLatex: "\\text{Slippage} = \\frac{P_{\\text{fill}} - P_{\\text{expected}}}{P_{\\text{expected}}}",
    summary: "Quantifies execution quality deficit between intended trigger price and actual broker fill price.",
    summaryVi: "Định lượng độ trễ chất lượng thực thi giữa giá dự tính đặt lệnh và giá khớp thực tế trên sàn.",
    example: "Expected = $2000.00, Fill = $2000.40 -> Slippage = +0.020% (Loss of edge)",
    failsWhen: "Guaranteed stop loss orders or maker limit fills with negative slippage (price improvement).",
    failsWhenVi: "Lệnh dừng lỗ có bảo hiểm (guaranteed stop) hoặc lệnh chờ limit nhận được trượt giá dương có lợi.",
    inputParams: [
      { key: "expectedPrice", label: "Expected Price ($)", labelVi: "Giá dự tính ($)", defaultValue: 2000.0, min: 0.001, max: 1000000 },
      { key: "fillPrice", label: "Fill Price ($)", labelVi: "Giá khớp thực tế ($)", defaultValue: 2000.35, min: 0.001, max: 1000000 },
    ],
    compute: (params): QuantFormulaResult => {
      const exp = params.expectedPrice || 2000.0;
      const fill = params.fillPrice || 2000.35;

      const diff = fill - exp;
      const slipPct = (diff / exp) * 100;
      const status = Math.abs(slipPct) > 0.05 ? "warning" : "ok";

      return {
        value: slipPct,
        numericValue: slipPct,
        formatted: `${slipPct >= 0 ? "+" : ""}${slipPct.toFixed(3)}% ($${diff.toFixed(2)})`,
        status,
        note: `Adverse slippage cost: $${diff.toFixed(2)} per unit`,
        noteVi: `Chi phí trượt giá bất lợi: $${diff.toFixed(2)} mỗi đơn vị`,
        details: { slipPct, diff, expected: exp, fill },
      };
    },
  },
  {
    id: "6.6",
    stageId: 6,
    name: "Maker vs Taker Roundtrip Cost",
    nameVi: "Chi Phí Phí Sàn Maker vs Taker Hai Chiều",
    formulaLatex: "\\text{Roundtrip} = \\text{Fee}_{\\text{entry}} + \\text{Fee}_{\\text{exit}}",
    summary: "Calculates total roundtrip fee drag comparing aggressive taker orders vs passive maker rebate orders.",
    summaryVi: "Tính tổng chi phí phí sàn hai chiều so sánh giữa lệnh thị trường chủ động (taker) và lệnh chờ bị động (maker).",
    example: "Taker 0.05% in + 0.05% out = 0.10% total fee vs Maker 0.02% in + 0.02% out = 0.04% total fee",
    failsWhen: "Tiered VIP fee schedules with dynamic 30-day trailing volume discounts.",
    failsWhenVi: "Chính sách chiết khấu phí VIP theo bậc thang khối lượng giao dịch 30 ngày.",
    inputParams: [
      { key: "entryFeeBps", label: "Entry Fee (bps)", labelVi: "Phí mở lệnh (bps)", defaultValue: 5, min: -2, max: 50 },
      { key: "exitFeeBps", label: "Exit Fee (bps)", labelVi: "Phí đóng lệnh (bps)", defaultValue: 5, min: -2, max: 50 },
    ],
    compute: (params): QuantFormulaResult => {
      const inBps = params.entryFeeBps ?? 5;
      const outBps = params.exitFeeBps ?? 5;
      const totalBps = inBps + outBps;
      const totalPct = totalBps / 100;

      const status = totalBps > 10 ? "warning" : "ok";

      return {
        value: totalBps,
        numericValue: totalBps,
        formatted: `${totalBps} bps (${totalPct.toFixed(2)}%)`,
        status,
        note: `Entry ${inBps} bps + Exit ${outBps} bps = ${totalBps} bps roundtrip`,
        noteVi: `Mở ${inBps} bps + Đóng ${outBps} bps = ${totalBps} bps tổng hai chiều`,
        details: { inBps, outBps, totalBps, totalPct },
      };
    },
  },
];
