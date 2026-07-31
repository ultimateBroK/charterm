import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { BREATH_PATTERNS, POSTURE_STRETCHES, useWellnessStore } from "./store";
import type { WalkLog } from "./types";

const WALK: WalkLog = {
  id: "w1",
  timestamp: "2024-01-01T00:00:00.000Z",
  durationMinutes: 15,
  energyRating: 4,
};

beforeEach(() => {
  useWellnessStore.setState({
    walkLogs: [],
    completedStretches: [],
    eyeCareTimerEnabled: true,
    eyeCareIntervalMins: 20,
  });
});

test("exposes breath patterns and posture stretch presets", () => {
  assert.ok(BREATH_PATTERNS.length >= 3);
  assert.ok(POSTURE_STRETCHES.length >= 3);
  for (const p of BREATH_PATTERNS) {
    assert.equal(typeof p.id, "string");
    assert.equal(typeof p.totalCycles, "number");
  }
});

test("addWalkLog prepends and deleteWalkLog removes", () => {
  const s = useWellnessStore.getState();
  s.addWalkLog(WALK);
  assert.equal(useWellnessStore.getState().walkLogs[0].id, "w1");
  s.addWalkLog({ ...WALK, id: "w2" });
  assert.equal(useWellnessStore.getState().walkLogs[0].id, "w2");
  s.deleteWalkLog("w1");
  assert.deepEqual(
    useWellnessStore.getState().walkLogs.map((w) => w.id),
    ["w2"],
  );
});

test("toggleStretch adds then removes an id", () => {
  const s = useWellnessStore.getState();
  s.toggleStretch("p1");
  assert.deepEqual(useWellnessStore.getState().completedStretches, ["p1"]);
  s.toggleStretch("p2");
  assert.deepEqual(useWellnessStore.getState().completedStretches, ["p1", "p2"]);
  s.toggleStretch("p1");
  assert.deepEqual(useWellnessStore.getState().completedStretches, ["p2"]);
});

test("resetStretches empties the completed list", () => {
  const s = useWellnessStore.getState();
  s.toggleStretch("p1");
  s.resetStretches();
  assert.deepEqual(useWellnessStore.getState().completedStretches, []);
});

test("setEyeCareTimerEnabled toggles the flag", () => {
  const s = useWellnessStore.getState();
  s.setEyeCareTimerEnabled(false);
  assert.equal(useWellnessStore.getState().eyeCareTimerEnabled, false);
  s.setEyeCareTimerEnabled(true);
  assert.equal(useWellnessStore.getState().eyeCareTimerEnabled, true);
});
