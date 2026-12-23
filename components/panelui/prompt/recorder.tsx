'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/panelui/button';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { reducedMotion, useShimmer, XIcon } from './shared';
import type { PromptRecorderProps, RenderProp } from './types';
import { promptVariants } from './variants';

/** Enough history to fill a wide field; only as many bars as fit are drawn. */
const BARS = 160;
/** A bar and the gap after it, in pixels: `w-[3px]` and `gap-[2px]`. */
const BAR_PITCH = 5;

/**
 * Takes the place of the text and the footer while voice is recorded: what
 * has been heard so far, the sound as a wave scrolling to the left, how long
 * it has been, and buttons to throw it away or keep it.
 */
export function PromptRecorder({
  transcript,
  placeholder = 'Listening…',
  onCancel,
  onDone,
  level,
  cancelLabel = 'Cancel recording',
  doneLabel = 'Finish recording',
  className,
  render,
  ...props
}: PromptRecorderProps & RenderProp<'div'>) {
  const slots = promptVariants();
  // Starts on a low murmur rather than flat silence, so the wave is never a row of dots.
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({ length: BARS }, (_, i) => 0.12 + 0.06 * Math.sin(i * 1.7))
  );
  const [seconds, setSeconds] = useState(0);
  const latest = useRef(level);
  latest.current = level;
  const listening = useShimmer(!transcript);
  // The wave fills its row from the cross to the timer, however wide that is.
  const wave = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(48);
  useEffect(() => {
    const node = wave.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      setFits(Math.max(8, Math.min(BARS, Math.floor((entry!.contentRect.width + 2) / BAR_PITCH))));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const started = Date.now();
    const clock = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    if (reducedMotion() && latest.current === undefined) {
      setLevels(Array.from({ length: BARS }, (_, i) => 0.25 + 0.2 * Math.sin(i / 3)));
      return () => window.clearInterval(clock);
    }
    let t = 0;
    let smooth = 0.2;
    const tick = window.setInterval(() => {
      t += 1;
      // Speech: phrases that swell and fall, with syllables riding on them.
      const phrase = Math.max(0, Math.sin(t / 11) * 0.6 + 0.45);
      const syllable = Math.abs(Math.sin(t * 0.85 + Math.sin(t * 0.31) * 2));
      const target = latest.current ?? Math.min(1, 0.1 + phrase * (0.3 + syllable * 0.6) + Math.random() * 0.12);
      smooth += (target - smooth) * 0.55;
      setLevels((current) => [...current.slice(1), smooth]);
    }, 70);
    return () => {
      window.clearInterval(clock);
      window.clearInterval(tick);
    };
  }, []);

  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps(
      {
        'data-slot': 'prompt-recorder',
        className: slots.recorder({ className }),
        children: (
          <>
            <p aria-live="polite" className={slots.recorderTranscript()}>
              {transcript || (
                <span ref={listening} className={slots.recorderListening()}>
                  {placeholder}
                </span>
              )}
            </p>
            <div className={slots.recorderControls()}>
              <Button variant="ghost" size="icon" shape="pill" aria-label={cancelLabel} onClick={onCancel}>
                <XIcon />
              </Button>
              <div ref={wave} aria-hidden="true" className={slots.recorderWave()}>
                {levels.slice(-fits).map((value, index) => (
                  <span key={index} className={slots.recorderBar()} style={{ height: `${3 + value * 33}px` }} />
                ))}
              </div>
              <span role="timer" aria-label={`Recording, ${time}`} className={slots.recorderTime()}>
                <span className={slots.recorderDot()} />
                {time}
              </span>
              <Button shape="pill" aria-label={doneLabel} onClick={onDone} className={slots.recorderDone()}>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </Button>
            </div>
          </>
        ),
      },
      props
    ),
  });
}
PromptRecorder.displayName = 'Prompt.Recorder';
