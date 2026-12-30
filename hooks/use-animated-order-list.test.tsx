import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  buildAnimatedOrderEntries,
  reconcileOrderList,
  useAnimatedOrderList,
  type OrderListSnapshot,
  type OrderMotionPhase,
} from "./use-animated-order-list";

interface TestItem {
  id: string;
  label: string;
}

function makeSnapshot(items: TestItem[]): OrderListSnapshot<TestItem> {
  return {
    keys: items.map((i) => i.id),
    itemsByKey: new Map(items.map((i) => [i.id, i])),
    entering: new Map(),
    exiting: new Map(),
  };
}

describe("useAnimatedOrderList", () => {
  it("returns idle entries without false enter animations on initial SSR render", () => {
    const captured: { phases: OrderMotionPhase[]; keys: string[]; hasExiting: boolean } = {
      phases: [],
      keys: [],
      hasExiting: true,
    };

    function Harness({ items }: { items: TestItem[] }) {
      const { entries, hasExiting } = useAnimatedOrderList({
        items,
        getKey: (item) => item.id,
      });
      captured.phases = entries.map((e) => e.phase);
      captured.keys = entries.map((e) => e.key);
      captured.hasExiting = hasExiting;
      return (
        <ul>
          {entries.map((e) => (
            <li key={e.key} data-phase={e.phase}>
              {e.item.label}
            </li>
          ))}
        </ul>
      );
    }

    const html = renderToString(
      <Harness
        items={[
          { id: "101", label: "EURUSD" },
          { id: "102", label: "XAUUSD" },
        ]}
      />,
    );

    expect(captured.keys).toEqual(["101", "102"]);
    expect(captured.phases).toEqual(["idle", "idle"]);
    expect(captured.hasExiting).toBe(false);
    expect(html).toContain('data-phase="idle"');
    expect(html).not.toContain('data-phase="entering"');
    expect(html).not.toContain('data-phase="exiting"');
  });

  it("handles empty initial list cleanly", () => {
    function Harness() {
      const { entries, metaByKey, hasExiting } = useAnimatedOrderList<TestItem>({
        items: [],
        getKey: (item) => item.id,
      });
      return (
        <div
          data-count={entries.length}
          data-meta={metaByKey.size}
          data-exiting={String(hasExiting)}
        />
      );
    }

    const html = renderToString(<Harness />);
    expect(html).toContain('data-count="0"');
    expect(html).toContain('data-meta="0"');
    expect(html).toContain('data-exiting="false"');
  });
});

describe("reconcileOrderList & buildAnimatedOrderEntries", () => {
  it("applies capped stagger delays on simultaneous multi-order opens", () => {
    const prev = makeSnapshot([]);
    const nextItems = Array.from({ length: 7 }, (_, i) => ({
      id: `o-${i}`,
      label: `SYM${i}`,
    }));
    const { snapshot, changed, nextWakeAt } = reconcileOrderList({
      prev,
      nextItems,
      nextKeys: nextItems.map((i) => i.id),
      now: 1000,
      enterMs: 600,
      exitMs: 440,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    });

    expect(changed).toBe(true);
    expect(nextWakeAt).toBe(1600);
    expect(nextItems.map((i) => snapshot.entering.get(i.id)?.delayMs)).toEqual([
      0, 42, 84, 126, 168, 210, 210,
    ]);
  });

  it("caps simultaneous close_all animations at maxAnimatedBurst", () => {
    const initial = Array.from({ length: 20 }, (_, i) => ({
      id: `p-${i}`,
      label: `POS${i}`,
    }));
    const { snapshot, changed, nextWakeAt } = reconcileOrderList({
      prev: makeSnapshot(initial),
      nextItems: [],
      nextKeys: [],
      now: 2000,
      enterMs: 600,
      exitMs: 440,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    });

    expect(changed).toBe(true);
    expect(snapshot.exiting.size).toBe(12);
    expect(nextWakeAt).toBe(2440);
  });

  it("cancels exit and flips to entering when a key re-appears mid-exit", () => {
    const prev = makeSnapshot([{ id: "a", label: "EURUSD" }]);
    const afterClose = reconcileOrderList({
      prev,
      nextItems: [],
      nextKeys: [],
      now: 1000,
      enterMs: 600,
      exitMs: 440,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    }).snapshot;
    expect(afterClose.exiting.has("a")).toBe(true);

    const afterReopen = reconcileOrderList({
      prev: afterClose,
      nextItems: [{ id: "a", label: "EURUSD" }],
      nextKeys: ["a"],
      now: 1120,
      enterMs: 600,
      exitMs: 440,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    }).snapshot;
    expect(afterReopen.exiting.has("a")).toBe(false);
    expect(afterReopen.entering.has("a")).toBe(true);
    expect(afterReopen.entering.get("a")?.delayMs).toBe(0);
  });

  it("preserves original order across multi-exits and drops stale throttled ghosts", () => {
    const initial = [
      { id: "1", label: "A" },
      { id: "2", label: "B" },
      { id: "3", label: "C" },
      { id: "4", label: "D" },
    ];
    const remaining = [
      { id: "1", label: "A" },
      { id: "4", label: "D" },
    ];
    const { snapshot } = reconcileOrderList({
      prev: makeSnapshot(initial),
      nextItems: remaining,
      nextKeys: remaining.map((i) => i.id),
      now: 5000,
      enterMs: 600,
      exitMs: 440,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    });

    const liveView = buildAnimatedOrderEntries({
      initialized: true,
      isFreshReset: false,
      snapshot,
      items: remaining,
      keys: remaining.map((i) => i.id),
      now: 5050,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    });
    expect(liveView.entries.map((e) => `${e.key}:${e.phase}:${e.delayMs}`)).toEqual([
      "1:idle:0",
      "2:exiting:0",
      "3:exiting:42",
      "4:idle:0",
    ]);

    // Simulate returning from a backgrounded tab well past expiresAt + grace
    const healedView = buildAnimatedOrderEntries({
      initialized: true,
      isFreshReset: false,
      snapshot,
      items: remaining,
      keys: remaining.map((i) => i.id),
      now: 9000,
      staggerStepMs: 42,
      maxStaggerMs: 210,
      maxAnimatedBurst: 12,
    });
    expect(healedView.hasExiting).toBe(false);
    expect(healedView.entries.map((e) => e.key)).toEqual(["1", "4"]);
  });
});
