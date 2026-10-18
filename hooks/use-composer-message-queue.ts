"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  IDLE_DRAIN,
  armOnRunEnd,
  endDrain,
  enqueueMessage,
  pauseDrain,
  rearmDrain,
  removeQueuedMessage,
  resumeDrain,
  takeNextMessage,
  type DrainState,
  type MessageQueue,
} from "@/lib/chat/message-queue-state";

type UseComposerMessageQueueOptions = {
  /** True while the assistant is streaming an answer. */
  isRunning: boolean;
  /** Write the text into the composer and submit it. */
  dispatch: (text: string) => void;
};

/**
 * Message parking for the composer: while the assistant is answering, a submitted
 * message lands in a queue instead of being dropped, and the queue is drained one
 * message per finished run (`lib/chat/message-queue-state.ts` holds the rules).
 */
export function useComposerMessageQueue({
  isRunning,
  dispatch,
}: UseComposerMessageQueueOptions) {
  const [queue, setQueue] = useState<MessageQueue>([]);
  const [drain, setDrain] = useState<DrainState>(IDLE_DRAIN);

  const wasRunning = useRef(isRunning);
  useEffect(() => {
    const change = { wasRunning: wasRunning.current, isRunning };
    wasRunning.current = isRunning;
    setDrain((current) => armOnRunEnd(current, change));
  }, [isRunning]);

  // One message per idle turn: dispatching starts a run, whose end re-arms this.
  useEffect(() => {
    if (!drain.draining || isRunning) return;
    const { message, next } = takeNextMessage(queue);
    setDrain(endDrain);
    if (!message) return;
    setQueue(next);
    dispatch(message.text);
  }, [drain, isRunning, queue, dispatch]);

  const enqueue = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setQueue((current) => enqueueMessage(current, { id: createQueueId(), text: trimmed }));
    setDrain(rearmDrain);
  }, []);

  const remove = useCallback((id: string) => {
    setQueue((current) => removeQueuedMessage(current, id));
  }, []);

  /** Called when the user stops the live run, so it is not followed by a send. */
  const pause = useCallback(() => setDrain(pauseDrain), []);

  /** Explicit "keep sending" after a stop. */
  const resume = useCallback(() => setDrain(resumeDrain), []);

  return { queue, paused: drain.paused, enqueue, remove, pause, resume };
}

function createQueueId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
