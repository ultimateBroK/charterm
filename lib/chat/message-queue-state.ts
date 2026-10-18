/**
 * Messages parked while the assistant is still answering, so Enter during a run
 * does not have to be a no-op — plus the small state machine that decides when a
 * parked message is released.
 *
 * Everything here is pure so it can be tested without a DOM; the React wiring
 * lives in `hooks/use-composer-message-queue.ts`.
 */

export type QueuedMessage = {
  id: string;
  text: string;
};

export type MessageQueue = readonly QueuedMessage[];

export const EMPTY_MESSAGE_QUEUE: MessageQueue = [];

/** Append to the tail — queued messages keep the order the user typed them. */
export function enqueueMessage(queue: MessageQueue, message: QueuedMessage): MessageQueue {
  return [...queue, message];
}

/** Returns the same array when the id is unknown, so React can bail out. */
export function removeQueuedMessage(queue: MessageQueue, id: string): MessageQueue {
  const next = queue.filter((item) => item.id !== id);
  return next.length === queue.length ? queue : next;
}

/** Pops the head; `message` is `null` (and the queue untouched) when empty. */
export function takeNextMessage(queue: MessageQueue): {
  message: QueuedMessage | null;
  next: MessageQueue;
} {
  const [message, ...rest] = queue;
  if (!message) return { message: null, next: queue };
  return { message, next: rest };
}

/**
 * Whether a parked message may be released, and the one-shot flag that releases
 * exactly one message per finished run.
 *
 * `paused` means the user cancelled the live run: the queue must then wait for an
 * explicit resume instead of firing on its own right after a stop.
 */
export type DrainState = {
  paused: boolean;
  draining: boolean;
};

export const IDLE_DRAIN: DrainState = { paused: false, draining: false };

/**
 * A finished run (falling edge of `isRunning`) arms the queue for one message.
 * Pass the previous flag in — the falling edge is what matters, not the level, so
 * a queued message is never released twice for one run.
 */
export function armOnRunEnd(
  state: DrainState,
  change: { wasRunning: boolean; isRunning: boolean },
): DrainState {
  if (!change.wasRunning || change.isRunning) return state;
  if (state.paused || state.draining) return state;
  return { paused: false, draining: true };
}

/** A user cancel: hold the queue until the user asks for the next message. */
export function pauseDrain(state: DrainState): DrainState {
  if (state.paused && !state.draining) return state;
  return { paused: true, draining: false };
}

/** Explicit "keep sending": release the head now and un-pause. */
export function resumeDrain(state: DrainState): DrainState {
  if (state.draining && !state.paused) return state;
  return { paused: false, draining: true };
}

/** Consume the one-shot flag after a message was released. */
export function endDrain(state: DrainState): DrainState {
  if (!state.draining) return state;
  return { paused: state.paused, draining: false };
}

/** An explicit send of a new message also re-arms the queue, like the runtime does. */
export function rearmDrain(state: DrainState): DrainState {
  if (!state.paused && !state.draining) return state;
  return IDLE_DRAIN;
}
