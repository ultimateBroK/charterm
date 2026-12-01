import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chartPanelMinSize,
  dockStripPx,
  effectiveVisibleBarsForWidth,
  isPhoneLayoutViewport,
  rightMarginBarsForWidth,
  visibleBarsForWidth,
} from "./chart-viewport";

describe("chart viewport", () => {
  it("keeps phone candles wide enough to read wicks", () => {
    assert.equal(visibleBarsForWidth(390), 52);
    assert.equal(visibleBarsForWidth(639), 52);
  });

  it("adds bars as the plot widens, and keeps the desk count", () => {
    assert.equal(visibleBarsForWidth(640), 96);
    assert.equal(visibleBarsForWidth(852), 96);
    assert.equal(visibleBarsForWidth(1279), 96);
    assert.equal(visibleBarsForWidth(1280), 140);
    assert.equal(visibleBarsForWidth(1920), 140);
  });

  it("treats a short landscape handset as a phone layout even when it is wide", () => {
    assert.equal(isPhoneLayoutViewport(852, 390), true);
    assert.equal(isPhoneLayoutViewport(390, 844), true);
    assert.equal(isPhoneLayoutViewport(1440, 900), false);
  });

  it("gives the plot the majority on a short viewport and a thin phone dock strip", () => {
    assert.equal(chartPanelMinSize(390, 844), "58%");
    assert.equal(chartPanelMinSize(852, 390), "58%");
    assert.equal(chartPanelMinSize(1440, 900), "40%");
    assert.equal(dockStripPx(1440, 900, false), 28);
    assert.equal(dockStripPx(1440, 900, true), 44);
    assert.equal(dockStripPx(390, 844, true), 28);
    assert.equal(dockStripPx(852, 390, true), 28);
  });

  it("scales right margin bars and effective visible bars across presets and breakpoints", () => {
    assert.equal(rightMarginBarsForWidth(390, "compact"), 8);
    assert.equal(rightMarginBarsForWidth(390, "balanced"), 14);
    assert.equal(rightMarginBarsForWidth(390, "wide"), 20);

    assert.equal(rightMarginBarsForWidth(900, "compact"), 14);
    assert.equal(rightMarginBarsForWidth(900, "balanced"), 28);
    assert.equal(rightMarginBarsForWidth(900, "wide"), 42);

    assert.equal(rightMarginBarsForWidth(1440, "compact"), 22);
    assert.equal(rightMarginBarsForWidth(1440, "balanced"), 44);
    assert.equal(rightMarginBarsForWidth(1440, "wide"), 68);

    assert.equal(effectiveVisibleBarsForWidth(1440, "compact"), 140);
    assert.equal(effectiveVisibleBarsForWidth(1440, "balanced"), 140);
    assert.equal(effectiveVisibleBarsForWidth(1440, "wide"), 159);
  });
});
