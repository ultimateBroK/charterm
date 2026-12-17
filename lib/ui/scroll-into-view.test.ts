import { afterEach, describe, expect, it } from "bun:test";
import {
  computeScrollOffset,
  scrollChildIntoContainer,
} from "./scroll-into-view";

describe("computeScrollOffset", () => {
  it("returns unchanged containerScroll when content does not overflow", () => {
    expect(
      computeScrollOffset({
        itemOffset: 120,
        itemSize: 60,
        containerScroll: 0,
        containerSize: 340,
        scrollExtent: 340,
        align: "center",
      }),
    ).toBe(0);
  });

  it("centers a middle item inside the visible viewport", () => {
    // Item [220..280] inside 300px viewport over 500px content -> target = 220 - (300-60)/2 = 100
    expect(
      computeScrollOffset({
        itemOffset: 220,
        itemSize: 60,
        containerScroll: 0,
        containerSize: 300,
        scrollExtent: 500,
        align: "center",
      }),
    ).toBe(100);
  });

  it("snaps cleanly to 0 for the leading item and full scrollExtent for the trailing clipped item", () => {
    // First item [4..44] -> ideal < 0 -> snaps to 0
    expect(
      computeScrollOffset({
        itemOffset: 4,
        itemSize: 40,
        containerScroll: 80,
        containerSize: 336,
        scrollExtent: 420,
        align: "center",
      }),
    ).toBe(0);

    // Last item ("Crypto") [356..414] -> ideal > maxScroll (84) -> returns full scrollExtent (420)
    expect(
      computeScrollOffset({
        itemOffset: 356,
        itemSize: 58,
        containerScroll: 0,
        containerSize: 336,
        scrollExtent: 420,
        align: "center",
      }),
    ).toBe(420);
  });

  it("keeps items clear of edgePadding in nearest mode without unnecessary jumps", () => {
    // Item already safely inside [100 + 24 .. 100 + 300 - 24] = [124 .. 376] -> unchanged
    expect(
      computeScrollOffset({
        itemOffset: 160,
        itemSize: 50,
        containerScroll: 100,
        containerSize: 300,
        scrollExtent: 600,
        align: "nearest",
        edgePadding: 24,
      }),
    ).toBe(100);

    // Item peeking into trailing 48px fade mask [330..380] inside [0..336] -> scrolls to clear 48px buffer
    expect(
      computeScrollOffset({
        itemOffset: 330,
        itemSize: 50,
        containerScroll: 0,
        containerSize: 336,
        scrollExtent: 600,
        align: "nearest",
        edgePadding: 48,
      }),
    ).toBe(380 - 336 + 48);
  });
});

describe("scrollChildIntoContainer", () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    (globalThis as { window?: unknown }).window = originalWindow;
  });

  it("normalizes CSS transform scale and calls container.scrollTo without scrolling ancestors", () => {
    const scrollCalls: Array<ScrollToOptions> = [];
    (globalThis as { window?: unknown }).window = {
      matchMedia: () => ({ matches: false }),
    };

    const child = {
      getBoundingClientRect: () => ({
        left: 270, // (270 - 100) / 0.5 = 340px unscaled offset
        top: 0,
        width: 30, // 30 / 0.5 = 60px unscaled width
        height: 12,
      }),
    } as unknown as HTMLElement;

    const container = {
      clientWidth: 336,
      scrollWidth: 420,
      scrollLeft: 0,
      clientHeight: 28,
      scrollHeight: 28,
      scrollTop: 0,
      contains: (node: Node) => node === child,
      getBoundingClientRect: () => ({
        left: 100,
        top: 0,
        width: 168, // scaled 0.5x during popover open animation
        height: 14,
      }),
      scrollTo: (opts: ScrollToOptions) => {
        scrollCalls.push(opts);
      },
    } as unknown as HTMLElement;

    const moved = scrollChildIntoContainer(container, child, {
      axis: "horizontal",
      align: "center",
      behavior: "smooth",
    });

    expect(moved).toBe(true);
    expect(scrollCalls).toEqual([{ left: 420, top: 0, behavior: "smooth" }]);
  });

  it("downgrades behavior to auto when prefers-reduced-motion matches", () => {
    const scrollCalls: Array<ScrollToOptions> = [];
    (globalThis as { window?: unknown }).window = {
      matchMedia: (query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      }),
    };

    const child = {
      getBoundingClientRect: () => ({ left: 260, top: 0, width: 60, height: 24 }),
    } as unknown as HTMLElement;

    const container = {
      clientWidth: 300,
      scrollWidth: 500,
      scrollLeft: 0,
      clientHeight: 24,
      scrollHeight: 24,
      scrollTop: 0,
      contains: (node: Node) => node === child,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 24 }),
      scrollTo: (opts: ScrollToOptions) => {
        scrollCalls.push(opts);
      },
    } as unknown as HTMLElement;

    const moved = scrollChildIntoContainer(container, child, {
      axis: "horizontal",
      align: "center",
      behavior: "smooth",
    });

    expect(moved).toBe(true);
    expect(scrollCalls[0]?.behavior).toBe("auto");
  });

  it("returns false when child is not inside container", () => {
    (globalThis as { window?: unknown }).window = {
      matchMedia: () => ({ matches: false }),
    };
    const unrelated = {} as HTMLElement;
    const container = {
      contains: () => false,
    } as unknown as HTMLElement;

    expect(scrollChildIntoContainer(container, unrelated)).toBe(false);
  });
});
