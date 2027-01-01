import { describe, expect, it } from "bun:test";
import { resolveFanModeFromVector, resolveFanReleaseAction } from "./mode-switcher";

describe("ModeSwitcher folding-fan geometry", () => {
  it("returns null inside pivot deadzone", () => {
    expect(resolveFanModeFromVector(0, 0)).toBeNull();
    expect(resolveFanModeFromVector(10, 10)).toBeNull();
  });

  it("maps sweeping angle vectors cleanly to the 3 fan blades", () => {
    // 10° (mostly right) -> Prop Firm
    expect(resolveFanModeFromVector(120, 20)).toBe("prop");
    // 45° (diagonal down-right) -> Demo
    expect(resolveFanModeFromVector(90, 90)).toBe("demo");
    // 80° (mostly down) -> Exness
    expect(resolveFanModeFromVector(20, 120)).toBe("exness");
  });

  it("ignores opposite-quadrant drags", () => {
    expect(resolveFanModeFromVector(-100, -100)).toBeNull();
  });

  it("cancels selection when dragged beyond outer threshold", () => {
    expect(resolveFanModeFromVector(550, 500, 720)).toBeNull();
    expect(resolveFanModeFromVector(320, 320, 720)).toBe("demo");
  });

  it("keeps fan open on touchpad tap or stationary hold, commits or cancels on real drag", () => {
    expect(
      resolveFanReleaseAction({ openedByHold: true, movedToDrag: false, outOfRange: false, target: null }),
    ).toBe("keep-open");
    expect(
      resolveFanReleaseAction({ openedByHold: false, movedToDrag: true, outOfRange: false, target: "exness" }),
    ).toBe("commit");
    expect(
      resolveFanReleaseAction({ openedByHold: false, movedToDrag: true, outOfRange: true, target: null }),
    ).toBe("close");
  });
});
