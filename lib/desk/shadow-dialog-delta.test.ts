import { describe, expect, it } from "bun:test";
import { computeDialogDeltaPresentation } from "@/components/portfolio/shadow-trade-inspection-dialog";

describe("computeDialogDeltaPresentation", () => {
  it("formats EarlyExit with counterfactual as rose leak without sign-color conflict", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: false,
      effectiveRule: "EarlyExit",
      effectiveDeltaPnl: -108.36,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("rose");
    expect(resVi.displayDeltaPnlStr).toBe("-$108.36");
    expect(resVi.deltaBadgeLabel).toBe("Bỏ lỡ:");
    expect(resVi.row3Title).toBe("3. Lợi nhuận bỏ lỡ (Leak)");
    expect(resVi.row3StatusLabel).toBe("Bỏ lỡ");

    const resEn = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: false,
      effectiveRule: "EarlyExit",
      effectiveDeltaPnl: -204.5,
      isVi: false,
    });

    expect(resEn.deltaTone).toBe("rose");
    expect(resEn.displayDeltaPnlStr).toBe("-$204.50");
    expect(resEn.deltaBadgeLabel).toBe("Missed:");
    expect(resEn.row3Title).toBe("3. Missed Profit (Leak)");
    expect(resEn.row3StatusLabel).toBe("Leak");
  });

  it("formats EarlyExit with heuristic as emerald potential gain", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: false,
      effectiveRule: "EarlyExit",
      effectiveDeltaPnl: 195.5,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("emerald");
    expect(resVi.displayDeltaPnlStr).toBe("+$195.50");
    expect(resVi.deltaBadgeLabel).toBe("Tiềm năng:");
    expect(resVi.row3Title).toBe("3. Tiềm năng đạt TP");
    expect(resVi.row3StatusLabel).toBe("Tiềm năng");
  });

  it("formats ProtectiveExit as emerald saved capital", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: true,
      isRevenge: false,
      effectiveRule: "ProtectiveExit",
      effectiveDeltaPnl: 51.64,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("emerald");
    expect(resVi.displayDeltaPnlStr).toBe("+$51.64");
    expect(resVi.deltaBadgeLabel).toBe("Bảo toàn:");
    expect(resVi.row3Title).toBe("3. Lợi thế tạo ra (Alpha)");
    expect(resVi.row3StatusLabel).toBe("Bảo toàn (Thắng)");
  });

  it("formats Revenge with loss as emerald preserved amount", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: true,
      effectiveRule: "Revenge",
      effectiveDeltaPnl: 409.0,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("emerald");
    expect(resVi.displayDeltaPnlStr).toBe("+$409.00");
    expect(resVi.deltaBadgeLabel).toBe("Bảo toàn:");
    expect(resVi.row3Title).toBe("3. Tiết kiệm do bỏ lệnh");
    expect(resVi.row3StatusLabel).toBe("Bảo toàn");
  });

  it("formats Revenge with lucky win as rose/skipped discipline", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: true,
      effectiveRule: "Revenge",
      effectiveDeltaPnl: -291.0,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("rose");
    expect(resVi.displayDeltaPnlStr).toBe("-$291.00");
    expect(resVi.deltaBadgeLabel).toBe("Bỏ lệnh kỷ luật:");
    expect(resVi.row3Title).toBe("3. Delta-PnL (Kỷ luật)");
    expect(resVi.row3StatusLabel).toBe("Bỏ qua");
  });

  it("formats Anchoring as emerald hard SL preserved amount", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: false,
      effectiveRule: "Anchoring",
      effectiveDeltaPnl: 500.0,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("emerald");
    expect(resVi.displayDeltaPnlStr).toBe("+$500.00");
    expect(resVi.deltaBadgeLabel).toBe("Bảo toàn SL:");
    expect(resVi.row3StatusLabel).toBe("Bảo toàn");
  });

  it("formats Disciplined zero delta as neutral zinc", () => {
    const resVi = computeDialogDeltaPresentation({
      isProtective: false,
      isRevenge: false,
      effectiveRule: null,
      effectiveDeltaPnl: 0,
      isVi: true,
    });

    expect(resVi.deltaTone).toBe("zinc");
    expect(resVi.displayDeltaPnlStr).toBe("$0.00");
    expect(resVi.deltaBadgeLabel).toBe("Delta-PnL:");
    expect(resVi.row3StatusLabel).toBe("Tuân thủ");
  });
});
