import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  EMPTY_MESSAGE_QUEUE,
  IDLE_DRAIN,
  armOnRunEnd,
  endDrain,
  enqueueMessage,
  pauseDrain,
  rearmDrain,
  removeQueuedMessage,
  resumeDrain,
  takeNextMessage,
} from "./message-queue-state";

const msg = (id: string) => ({ id, text: `text-${id}` });

describe("enqueueMessage", () => {
  it("appends in order", () => {
    const two = enqueueMessage(enqueueMessage(EMPTY_MESSAGE_QUEUE, msg("a")), msg("b"));
    assert.deepEqual(two.map((i) => i.id), ["a", "b"]);
  });

  it("does not mutate the previous queue", () => {
    const one = enqueueMessage(EMPTY_MESSAGE_QUEUE, msg("a"));
    enqueueMessage(one, msg("b"));
    assert.equal(one.length, 1);
    assert.equal(EMPTY_MESSAGE_QUEUE.length, 0);
  });
});

describe("removeQueuedMessage", () => {
  it("drops the matching id and keeps the rest", () => {
    const queue = enqueueMessage(enqueueMessage(EMPTY_MESSAGE_QUEUE, msg("a")), msg("b"));
    assert.deepEqual(removeQueuedMessage(queue, "a").map((i) => i.id), ["b"]);
  });

  it("returns the same array for an unknown id", () => {
    const queue = enqueueMessage(EMPTY_MESSAGE_QUEUE, msg("a"));
    assert.equal(removeQueuedMessage(queue, "nope"), queue);
  });
});

describe("takeNextMessage", () => {
  it("pops the head and hands back the tail", () => {
    const queue = enqueueMessage(enqueueMessage(EMPTY_MESSAGE_QUEUE, msg("a")), msg("b"));
    const { message, next } = takeNextMessage(queue);
    assert.equal(message?.id, "a");
    assert.deepEqual(next.map((i) => i.id), ["b"]);
    assert.deepEqual(queue.map((i) => i.id), ["a", "b"]);
  });

  it("reports null and leaves the queue alone when empty", () => {
    const { message, next } = takeNextMessage(EMPTY_MESSAGE_QUEUE);
    assert.equal(message, null);
    assert.equal(next, EMPTY_MESSAGE_QUEUE);
  });
});

describe("armOnRunEnd", () => {
  it("arms on the falling edge so the head can be released", () => {
    assert.deepEqual(armOnRunEnd(IDLE_DRAIN, { wasRunning: true, isRunning: false }), {
      paused: false,
      draining: true,
    });
  });

  it("ignores a rising edge and a steady busy state", () => {
    assert.equal(armOnRunEnd(IDLE_DRAIN, { wasRunning: false, isRunning: true }), IDLE_DRAIN);
    assert.equal(armOnRunEnd(IDLE_DRAIN, { wasRunning: true, isRunning: true }), IDLE_DRAIN);
    assert.equal(armOnRunEnd(IDLE_DRAIN, { wasRunning: false, isRunning: false }), IDLE_DRAIN);
  });

  it("does not re-arm while a paused (cancelled) queue must wait", () => {
    const paused = pauseDrain(IDLE_DRAIN);
    assert.equal(armOnRunEnd(paused, { wasRunning: true, isRunning: false }), paused);
  });

  it("does not arm twice for one run", () => {
    const draining = armOnRunEnd(IDLE_DRAIN, { wasRunning: true, isRunning: false });
    assert.equal(armOnRunEnd(draining, { wasRunning: true, isRunning: false }), draining);
  });
});

describe("drain state transitions", () => {
  it("pause holds the queue, endDrain consumes the flag", () => {
    const draining = resumeDrain(IDLE_DRAIN);
    assert.deepEqual(draining, { paused: false, draining: true });
    assert.deepEqual(endDrain(draining), IDLE_DRAIN);
  });

  it("pause after resume keeps the pause when nothing was released", () => {
    assert.deepEqual(pauseDrain(IDLE_DRAIN), { paused: true, draining: false });
    assert.deepEqual(resumeDrain(pauseDrain(IDLE_DRAIN)), { paused: false, draining: true });
  });

  it("is idempotent so React can bail out of a re-render", () => {
    const paused = pauseDrain(IDLE_DRAIN);
    assert.equal(pauseDrain(paused), paused);
    const draining = resumeDrain(IDLE_DRAIN);
    assert.equal(resumeDrain(draining), draining);
    assert.equal(endDrain(IDLE_DRAIN), IDLE_DRAIN);
  });

  it("rearmDrain clears both flags, like an explicit send would", () => {
    assert.equal(rearmDrain(pauseDrain(IDLE_DRAIN)), IDLE_DRAIN);
    assert.equal(rearmDrain(resumeDrain(IDLE_DRAIN)), IDLE_DRAIN);
    assert.equal(rearmDrain(IDLE_DRAIN), IDLE_DRAIN);
  });
});
