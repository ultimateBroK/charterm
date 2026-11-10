import type { FormulaDefinition, QuantStageId, QuantStageInfo } from "./types";
import { stage1Formulas } from "./formulas/stage1-data";
import { stage2Formulas } from "./formulas/stage2-signal";
import { stage3Formulas } from "./formulas/stage3-filter";
import { stage4Formulas } from "./formulas/stage4-edge";
import { stage5Formulas } from "./formulas/stage5-size";
import { stage6Formulas } from "./formulas/stage6-execute";
import { stage7Formulas } from "./formulas/stage7-risk";
import { stage8Formulas } from "./formulas/stage8-validate";

export const QUANT_STAGES: QuantStageInfo[] = [
  {
    id: 1,
    title: "Data & Returns",
    titleVi: "Dữ Liệu & Lợi Nhuận",
    summary: "Transform raw tick feed into stationary returns, volatility metrics, and verify strict causal no-lookahead isolation.",
    summaryVi: "Chuyển hóa dữ liệu thô thành chuỗi lợi nhuận dừng, đo biến động và kiểm tra tính nhân quả không nhìn trước.",
    iconName: "DatabaseIcon",
  },
  {
    id: 2,
    title: "Feature Signals",
    titleVi: "Tín Hiệu & Đặc Trưng",
    summary: "Extract directional alphas, moving averages, relative strength, order book imbalance, and carry yield.",
    summaryVi: "Trích xuất đặc trưng xu hướng, trung bình động, sức mạnh giá, áp lực sổ lệnh và tỷ suất carry.",
    iconName: "ActivityIcon",
  },
  {
    id: 3,
    title: "Statistical Filters",
    titleVi: "Bộ Lọc Thống Kê",
    summary: "Reject sample noise, test for unit root stationarity (ADF), measure half-life, Hurst exponent, and vol regime shifts.",
    summaryVi: "Lọc nhiễu ngẫu nhiên bằng t-stat, kiểm định tính dừng ADF, chu kỳ bán rã hồi giá, Hurst và đổi trạng thái biến động.",
    iconName: "FilterIcon",
  },
  {
    id: "4" as unknown as QuantStageId, // 4
    title: "Edge & Expectancy",
    titleVi: "Lợi Thế & Kỳ Vọng",
    summary: "Calculate mathematical EV, breakeven win rate, expectancy in R units, profit factor, and Bayesian posterior edge.",
    summaryVi: "Tính toán kỳ vọng toán học EV, tỷ lệ thắng hòa vốn, kỳ vọng số R, profit factor và lợi thế hậu nghiệm Bayes.",
    iconName: "TrendingUpIcon",
  },
  {
    id: 5,
    title: "Position Sizing",
    titleVi: "Định Cỡ Vị Thế",
    summary: "Dynamic capital allocation via fixed risk, discrete/continuous Kelly fractions, volatility targeting, and risk parity.",
    summaryVi: "Phân bổ vốn linh hoạt theo rủi ro cố định, tỷ lệ Kelly rời rạc/liên tục, mục tiêu biến động và cân bằng rủi ro.",
    iconName: "ScaleIcon",
  },
  {
    id: 6,
    title: "Execution & Friction",
    titleVi: "Thực Thi & Ma Sát",
    summary: "Quantify real-world transaction friction: bid-ask spread drag, microprice skew, square-root market impact, and VWAP.",
    summaryVi: "Định lượng ma sát giao dịch thực tế: tổn thất spread, giá vi mô, tác động thị trường căn bậc hai và chuẩn VWAP.",
    iconName: "ZapIcon",
  },
  {
    id: 7,
    title: "Risk Limits & Circuit Breaker",
    titleVi: "Quản Trị Rủi Ro & Cầu Dao",
    summary: "Enforce portfolio risk boundaries: maximum drawdown, recovery mathematics, VaR 95%, risk of ruin, and hard kill switch.",
    summaryVi: "Thiết lập hàng rào rủi ro: mức sụt giảm MDD, toán phục hồi vốn, VaR 95%, xác suất cháy và ngắt cầu dao khẩn cấp.",
    iconName: "ShieldAlertIcon",
  },
  {
    id: 8,
    title: "Quant Validation & Stress Test",
    titleVi: "Kiểm Định & Kiểm Tra Sức Chịu Đựng",
    summary: "Audit strategy robustness: annualized Sharpe t-stat, multiple testing penalties, Bailey Deflated Sharpe, and Monte Carlo trade shuffle.",
    summaryVi: "Thẩm định độ vững chắc: t-stat của Sharpe, phạt khai thác dữ liệu, Deflated Sharpe chống học vẹt và mô phỏng Monte Carlo.",
    iconName: "CheckCircle2Icon",
  },
];

// Clean up id for stage 4
QUANT_STAGES[3]!.id = 4 as QuantStageId;

export const QUANT_FORMULAS: FormulaDefinition[] = [
  ...stage1Formulas,
  ...stage2Formulas,
  ...stage3Formulas,
  ...stage4Formulas,
  ...stage5Formulas,
  ...stage6Formulas,
  ...stage7Formulas,
  ...stage8Formulas,
];

export function getFormulaById(id: string): FormulaDefinition | undefined {
  return QUANT_FORMULAS.find((f) => f.id === id);
}

export function getFormulasByStage(stageId: QuantStageId): FormulaDefinition[] {
  return QUANT_FORMULAS.filter((f) => f.stageId === stageId);
}

export function getStageInfo(stageId: QuantStageId): QuantStageInfo | undefined {
  return QUANT_STAGES.find((s) => s.id === stageId);
}
