import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { PRESET_ROUTINES, useGymStore } from "./store";
import type { WorkoutRoutine } from "./types";

const SAMPLE: WorkoutRoutine = {
  id: "r-test",
  title: "Test Routine",
  description: "unit test routine",
  category: "fullbody",
  durationMinutes: 20,
  difficulty: "beginner",
  exercises: [
    {
      id: "x1",
      name: "Squat",
      category: "legs",
      targetMuscles: ["Quads"],
      equipment: "Barbell",
      sets: 2,
      reps: 10,
      weightKg: 50,
      restSeconds: 90,
    },
    {
      id: "x2",
      name: "Plank",
      category: "core",
      targetMuscles: ["Core"],
      equipment: "Bodyweight",
      sets: 1,
      reps: "30s",
      restSeconds: 30,
    },
  ],
};

// Reset to a clean baseline before each test (keep the action functions).
beforeEach(() => {
  useGymStore.setState({
    routines: [...PRESET_ROUTINES],
    logs: [],
    activeSession: null,
  });
});

test("store seeds preset routines", () => {
  assert.ok(PRESET_ROUTINES.length >= 3);
  assert.deepEqual(useGymStore.getState().routines, PRESET_ROUTINES);
});

test("addRoutine prepends and deleteRoutine removes", () => {
  const { addRoutine, deleteRoutine } = useGymStore.getState();
  addRoutine(SAMPLE);
  assert.equal(useGymStore.getState().routines[0].id, "r-test");
  deleteRoutine("r-test");
  assert.ok(!useGymStore.getState().routines.some((r) => r.id === "r-test"));
});

test("startSession builds a logged-exercise scaffold", () => {
  useGymStore.getState().startSession(SAMPLE);
  const s = useGymStore.getState().activeSession;
  assert.ok(s);
  assert.equal(s!.routine?.id, "r-test");
  assert.equal(s!.exerciseIndex, 0);
  assert.equal(s!.loggedExercises.length, 2);
  // reps: number stays; non-number reps default to 10
  assert.equal(s!.loggedExercises[0].sets.length, 2);
  assert.equal(s!.loggedExercises[0].sets[0].reps, 10);
  assert.equal(s!.loggedExercises[1].sets[0].reps, 10);
  assert.equal(s!.loggedExercises[0].sets[0].weightKg, 50);
});

test("updateSetLog mutates the target set", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  g.updateSetLog(0, 0, 60, 8, true);
  const set = useGymStore.getState().activeSession!.loggedExercises[0].sets[0];
  assert.deepEqual(set, { setNumber: 1, weightKg: 60, reps: 8, completed: true });
});

test("completeSet flags completion and starts the rest timer", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  g.completeSet(0, 0);
  const s = useGymStore.getState().activeSession!;
  assert.equal(s.loggedExercises[0].sets[0].completed, true);
  assert.equal(s.isResting, true);
  assert.equal(s.restTimerSeconds, 90); // first exercise restSeconds
});

test("nextExercise / prevExercise clamp within bounds", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  g.nextExercise();
  assert.equal(useGymStore.getState().activeSession!.exerciseIndex, 1);
  g.nextExercise(); // already last → clamped
  assert.equal(useGymStore.getState().activeSession!.exerciseIndex, 1);
  g.prevExercise();
  assert.equal(useGymStore.getState().activeSession!.exerciseIndex, 0);
  g.prevExercise(); // already first → clamped
  assert.equal(useGymStore.getState().activeSession!.exerciseIndex, 0);
});

test("rest timer ticks down and skips", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  g.startRestTimer(2);
  assert.equal(useGymStore.getState().activeSession!.restTimerSeconds, 2);
  g.tickRestTimer();
  assert.equal(useGymStore.getState().activeSession!.restTimerSeconds, 1);
  g.tickRestTimer(); // hits 0 → stops resting
  assert.equal(useGymStore.getState().activeSession!.restTimerSeconds, 0);
  assert.equal(useGymStore.getState().activeSession!.isResting, false);

  g.startRestTimer(30);
  g.skipRestTimer();
  assert.equal(useGymStore.getState().activeSession!.restTimerSeconds, 0);
  assert.equal(useGymStore.getState().activeSession!.isResting, false);
});

test("finishSession computes volume, logs it and clears the session", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  // complete two sets: 60x8 + 50x10 = 480 + 500 = 980
  g.updateSetLog(0, 0, 60, 8, true);
  g.updateSetLog(0, 1, 50, 10, true);
  const log = g.finishSession("felt good", 4);
  assert.ok(log);
  assert.equal(log!.totalVolumeKg, 980);
  assert.equal(log!.notes, "felt good");
  assert.equal(log!.feelingRating, 4);
  assert.equal(useGymStore.getState().activeSession, null);
  assert.equal(useGymStore.getState().logs[0].id, log!.id);
});

test("finishSession returns null with no active session", () => {
  assert.equal(useGymStore.getState().finishSession(), null);
});

test("cancelSession clears the active session", () => {
  const g = useGymStore.getState();
  g.startSession(SAMPLE);
  g.cancelSession();
  assert.equal(useGymStore.getState().activeSession, null);
});
