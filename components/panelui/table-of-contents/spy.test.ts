import { describe, expect, it } from "bun:test";
import {
  contourPath,
  contourWidth,
  hashTarget,
  sectionAt,
  sectionsInView,
} from "./spy";

describe("PanelUI TableOfContents spy & contour geometry", () => {
  it("parses and decodes hash targets cleanly", () => {
    expect(hashTarget("#usage")).toBe("usage");
    expect(hashTarget("https://example.com/post#my%20section")).toBe("my section");
    expect(hashTarget("/post")).toBeNull();
    expect(hashTarget(undefined)).toBeNull();
  });

  it("determines active sectionAt and sectionsInView along reading line", () => {
    const sections = [
      { value: "intro", top: -120, bottom: 80 },
      { value: "arch", top: 100, bottom: 420 },
      { value: "bench", top: 440, bottom: 900 },
    ];

    expect(sectionAt(sections, 140)).toBe("arch");
    expect(sectionAt(sections, 90)).toBe("intro");
    expect(sectionAt(sections, 140, true)).toBe("bench");
    expect(sectionsInView(sections, 140, 720)).toEqual(["arch", "bench"]);
  });

  it("activates nested subheadings inside an enclosing section and lights consecutive visible subheadings", () => {
    const nestedSections = [
      { value: "examples", top: -40, bottom: 900 },
      { value: "ex-1", top: 60, bottom: 180 },
      { value: "ex-2", top: 200, bottom: 420 },
      { value: "ex-3", top: 460, bottom: 720 },
    ];

    expect(sectionAt(nestedSections, 140)).toBe("ex-1");
    expect(sectionAt(nestedSections, 220)).toBe("ex-2");
    expect(sectionsInView(nestedSections, 220, 680)).toEqual(["ex-2", "ex-3"]);
  });

  it("generates S-bend contour SVG path and width across nested depths", () => {
    const rows = [
      { top: 0, bottom: 28, depth: 0 },
      { top: 28, bottom: 56, depth: 1 },
      { top: 56, bottom: 84, depth: 1 },
      { top: 84, bottom: 112, depth: 0 },
    ];

    const path = contourPath(rows, 10, 5);
    expect(path).toContain("M0.5 0");
    expect(path).toContain("C0.5 28 10.5 28 10.5 33");
    expect(path).toContain("C10.5 84 0.5 84 0.5 89");
    expect(path).toContain("L0.5 112");
    expect(contourWidth(rows, 10)).toBe(12);
  });
});
