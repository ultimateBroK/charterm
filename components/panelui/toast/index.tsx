'use client';

/**
 * Toast — a short message about something that just happened, which leaves on its own.
 *
 * ```tsx
 * <Toast.Provider position="bottom-right">
 *   <App />
 * </Toast.Provider>
 *
 * const toast = useToast();
 * toast.add({ title: 'Invoice sent', description: 'Harbour Bakery will get it in a minute.', type: 'success' });
 * toast.promise(save(), { loading: 'Saving draft', success: 'Draft saved', error: 'Could not save' });
 * ```
 *
 * ## The title changes through dither
 *
 * A toast's title is not swapped. When it arrives, it resolves out of a row of
 * dither cells from the start, with a caret riding the edge, the way a line
 * types itself onto a terminal. When it changes — a save going on to say
 * "Draft saved" where it said "Saving draft" — the old words dim, turn
 * monospace, are eaten by an ordered dither and the new ones resolve through
 * the same cells, so a reader
 * sees that this is the same toast with news, not a second one. When it
 * leaves, it dissolves back into the cells before the card fades.
 *
 * The cells and caret are drawn in the toast's colour; the settled text is the
 * ordinary foreground, so it reads as text and not as a highlight. With
 * reduced motion turned on, the title changes in place.
 *
 * ## Versions
 *
 * `effect` on the provider picks one of three. `type`, the default, does the
 * above to the title alone. `materialize` brings the whole card in through an
 * ordered dither first, and only then resolves its title and description
 * through the dither cells, so the toast builds itself in two steps; leaving,
 * the words dissolve and then the card does. `timer` adds a dithered bar along
 * the bottom that runs down the toast's time and pauses while the stack is open.
 *
 * ## The mark is a dither cell too
 *
 * Beside the title, a small square of ordered dither says what kind of toast
 * it is: filled solid in the success, info, warning or destructive colour, or
 * cycling through its densities while a `loading` toast waits.
 *
 * ## Stacked, then spread
 *
 * Several toasts stack into one, with the ones behind peeking out under it.
 * Hovering or focusing the stack spreads them into a list, and pauses their
 * timers while it is open. A toast can be swiped away towards the nearest edge.
 *
 * ## Announced, not focused
 *
 * Toasts are read out by a screen reader as they arrive, politely by default
 * and at once for `priority: 'high'`, without moving focus. F6 moves focus to
 * the stack, so its buttons can be reached from the keyboard. Anything that
 * needs an answer before the reader moves on belongs in an Alert Dialog.
 */
import { Toast as BaseToast } from '@base-ui/react/toast';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { tv } from '@/lib/utils';
import { FROSTED_POPOVER_SURFACE } from '@/components/panelui/frosted-surface';
import { maskStyle, prefersReducedMotion, SweepCells, useCardSweep, type SweepPhase } from './dither';
import { DitherText } from './dither-text';

export type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type ToastType = 'default' | 'success' | 'info' | 'warning' | 'destructive' | 'loading';
export type ToastEffect = 'type' | 'materialize' | 'timer';
export type ToastMotionVariant = 'open-long' | 'open-short' | 'close-profit' | 'close-loss' | 'close-cancel' | 'pending';

const toastVariants = tv({
  slots: {
    viewport: [
      'fixed z-[60] flex w-[calc(100vw-2*var(--toast-inset))] max-w-[23.5rem] outline-none [--toast-inset:0.75rem] sm:[--toast-inset:1.125rem]',
      'data-[position^=top]:top-[calc(var(--toast-top-offset,0px)+var(--toast-inset))] data-[position^=bottom]:bottom-(--toast-inset)',
      'data-[position$=left]:left-(--toast-inset) data-[position$=right]:right-(--toast-inset)',
      'data-[position$=center]:inset-x-0 data-[position$=center]:mx-auto',
    ],
    // In place, for a preview: as tall as the front toast, in the flow of the page.
    inlineViewport: 'relative w-full max-w-[23.5rem] [--toast-inset:0px] h-(--toast-frontmost-height,4.75rem) min-h-16',
    root: [
      'group/toast absolute z-[calc(100-var(--toast-index))] transform-gpu select-none overflow-hidden',
      'w-full sm:w-fit min-w-[min(17.5rem,100%)] max-w-full',
      'data-[layout=ticket]:w-[min(22.5rem,calc(100vw-2*var(--toast-inset)))]',
      'data-[position$=right]:right-0 data-[position$=left]:left-0 data-[position$=center]:inset-x-0 data-[position$=center]:mx-auto',
      `rounded-xl ${FROSTED_POPOVER_SURFACE}`,
      '[--gap:0.5rem] [--peek:0.45rem] [--shrink:calc(var(--toast-index)*0.04)]',
      // Frontmost and expanded toasts size to their content so text is never height-clamped or clipped;
      // collapsed behind-toasts match the frontmost box cleanly.
      'not-data-behind:h-auto data-expanded:h-auto',
      'not-data-expanded:data-behind:h-(--toast-frontmost-height,var(--toast-height)) not-data-expanded:data-behind:w-(--toast-frontmost-width,100%) not-data-expanded:data-behind:overflow-hidden',
      '[transition:transform_0.34s_cubic-bezier(0.22,1,0.36,1),opacity_0.16s]',
      'data-[position^=bottom]:bottom-0 data-[position^=bottom]:origin-bottom',
      'data-[position^=top]:top-0 data-[position^=top]:origin-top',
      // Collapsed: peeking out behind the front one, a little smaller each.
      'data-[position^=bottom]:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-var(--toast-index)*var(--peek)))_scale(calc(1-var(--shrink)))]',
      'data-[position^=top]:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+var(--toast-index)*var(--peek)))_scale(calc(1-var(--shrink)))]',
      // Spread: each at its own place in the list.
      'data-[position^=bottom]:data-expanded:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-var(--toast-offset-y)-var(--toast-index)*var(--gap)))]',
      'data-[position^=top]:data-expanded:transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+var(--toast-offset-y)+var(--toast-index)*var(--gap)))]',
      // A bridge over the gap, so moving the pointer between spread toasts does not collapse them.
      "after:absolute after:inset-x-0 after:h-(--gap) after:content-[''] data-[position^=bottom]:after:top-full data-[position^=top]:after:bottom-full",
      // Arriving from the edge it is pinned to (right from right, left from left, center from top/bottom).
      'data-[position$=right]:data-starting-style:transform-[translateX(calc(100%+var(--toast-inset)))]',
      'data-[position$=left]:data-starting-style:transform-[translateX(calc(-100%-var(--toast-inset)))]',
      'data-[position=bottom-center]:data-starting-style:transform-[translateY(calc(100%+var(--toast-inset)))_scale(0.96)]',
      'data-[position=top-center]:data-starting-style:transform-[translateY(calc(-100%-var(--toast-inset)))_scale(0.96)]',
      'data-starting-style:opacity-0 data-limited:opacity-0',
      // Leaving: keep the dismissed card above promoted toasts and non-interactive while its exit plays.
      // Materialize holds the card until its text and then the card itself have dithered out.
      'data-ending-style:opacity-0 data-ending-style:pointer-events-none data-ending-style:z-[calc(110-var(--toast-index))] data-ending-style:not-data-swipe-direction:[transition-delay:0s,0s]',
      'data-[effect=materialize]:data-ending-style:not-data-swipe-direction:[transition-delay:0s,0.9s]',
      'data-ending-style:data-[swipe-direction=left]:transform-[translateX(calc(var(--toast-swipe-movement-x)-100%-var(--toast-inset)))]',
      'data-ending-style:data-[swipe-direction=right]:transform-[translateX(calc(var(--toast-swipe-movement-x)+100%+var(--toast-inset)))]',
      'data-ending-style:data-[swipe-direction=up]:transform-[translateY(calc(var(--toast-swipe-movement-y)-100%-var(--toast-inset)))]',
      'data-ending-style:data-[swipe-direction=down]:transform-[translateY(calc(var(--toast-swipe-movement-y)+100%+var(--toast-inset)))]',
      'motion-reduce:transition-[opacity]',
    ],
    // A layer under or over the content, clipped to the card's corners.
    surface: 'pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]',
    // Flush edge-to-edge bottom progress rail cleanly clipped by rounded-xl.
    timerTrack: 'absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-foreground/[0.06] dark:bg-white/[0.06]',
    timer: 'block h-full w-full origin-left bg-(--toast-color) opacity-90 group-data-expanded/toast:[animation-play-state:paused] group-data-ending-style/toast:[animation-play-state:paused] motion-reduce:[animation:none!important]',
    content: [
      'relative flex flex-col gap-1.5 px-3.5 py-2.5 transition-opacity duration-200',
      'group-data-[effect=timer]/toast:pb-3',
      'group-data-[layout=ticket]/toast:gap-0 group-data-[layout=ticket]/toast:py-2.5',
      // Behind the front one, collapsed, its content stays hidden until the exiting card clears so text never ghosts through.
      'not-group-data-expanded/toast:group-data-behind/toast:opacity-0 not-data-expanded:data-behind:opacity-0',
    ],
    header: 'flex min-w-0 items-center gap-2.5',
    mark: [
      'inline-flex size-5 shrink-0 items-center justify-center rounded-md border',
      'border-[color-mix(in_oklab,var(--toast-color)_26%,transparent)]',
      'bg-[color-mix(in_oklab,var(--toast-color)_12%,transparent)]',
      'text-(--toast-color)',
    ],
    title: 'min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-[0.8125rem] font-semibold leading-5 tracking-[-0.01em] text-foreground',
    badge: 'shrink-0 self-center',
    description: 'min-w-0 break-words [overflow-wrap:anywhere] text-[0.75rem] leading-[1.125rem] text-muted-foreground',
    action: [
      'inline-flex h-6 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-border-strong/75 bg-card px-2.5 text-[0.75rem] font-medium text-foreground outline-none transition-colors',
      'hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring dark:bg-white/[0.06] dark:hover:bg-white/[0.11]',
    ],
    close: [
      "relative -me-1 inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-1 after:content-['']",
      'opacity-65 transition-[opacity,background-color,color] group-hover/toast:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
      'hover:bg-foreground/[0.08] hover:text-foreground pointer-coarse:opacity-100',
    ],
  },
});

/** The colour each type's edge blade, mark and progress rail are drawn in. */
const COLOR: Record<ToastType, string> = {
  default: 'var(--muted-foreground)',
  success: 'var(--bull)',
  info: 'var(--info)',
  warning: 'var(--warning)',
  destructive: 'var(--bear)',
  loading: 'var(--info)',
};

function StatusGlyph({ type }: { type: ToastType }) {
  switch (type) {
    case 'success':
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
          <path d="M3.5 8.25 6.5 11.25 12.5 4.75" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'destructive':
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
          <path d="M5 5l6 6m0-6-6 6" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
        </svg>
      );
    case 'warning':
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
          <path d="M8 3.25 13.25 12.5H2.75L8 3.25Z" stroke="currentColor" strokeWidth={1.55} strokeLinejoin="round" />
          <path d="M8 6.75v2.75" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
          <circle cx="8" cy="11" r="0.7" fill="currentColor" />
        </svg>
      );
    case 'info':
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
          <circle cx="8" cy="4.75" r="0.9" fill="currentColor" />
          <path d="M8 7.5v4.25" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
        </svg>
      );
    case 'loading':
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5 motion-safe:animate-spin">
          <circle cx="8" cy="8" r="5" stroke="currentColor" strokeOpacity={0.25} strokeWidth={1.75} />
          <path d="M8 3a5 5 0 0 1 5 5" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" />
        </svg>
      );
    case 'default':
    default:
      return (
        <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3">
          <circle cx="8" cy="8" r="2.75" fill="currentColor" opacity={0.85} />
        </svg>
      );
  }
}

function Mark({ type, icon }: { type: ToastType; icon?: ReactNode }) {
  const slots = toastVariants();
  return (
    <span data-slot="toast-mark" data-type={type} aria-hidden="true" className={slots.mark()}>
      {icon ?? <StatusGlyph type={type} />}
    </span>
  );
}

function swipeOf(position: ToastPosition): ('up' | 'down' | 'left' | 'right')[] {
  const vertical = position.startsWith('top') ? 'up' : 'down';
  if (position.endsWith('center')) return [vertical];
  return [position.endsWith('left') ? 'left' : 'right', vertical];
}

function textOf(node: ReactNode): string | null {
  return typeof node === 'string' || typeof node === 'number' ? String(node) : null;
}

/** What a toast can carry in `data`. */
export interface ToastData {
  /** Which dither this one toast is drawn with, overriding the provider's `effect`. */
  effect?: ToastEffect;
  /** Whether the title animates via ordered dither on mount/change. Default `true`. */
  dither?: boolean;
  /** Optional compact status/metric badge rendered on the header row beside the title. */
  badge?: ReactNode;
  /** Optional custom icon rendered inside the semantic status badge. */
  icon?: ReactNode;
  /** Optional semantic color override for the edge blade, mark, and progress bar (e.g. `var(--bull)`). */
  accentColor?: string;
  /** Layout preset: `default` for standard notifications, `ticket` for 2-tier trade execution cards. */
  layout?: 'default' | 'ticket';
  /** Optional semantic transition signature matched to the toast's anchored edge. */
  motion?: ToastMotionVariant;
}

function defaultMotionForType(type: ToastType): ToastMotionVariant {
  switch (type) {
    case 'success':
      return 'close-profit';
    case 'destructive':
      return 'close-loss';
    case 'default':
      return 'close-cancel';
    case 'info':
    case 'warning':
    case 'loading':
      return 'pending';
  }
}

const DEFAULT_TIMEOUT = 5000;

/** The keyframes the timer bar runs on, written once per provider. */
const KEYFRAMES =
  '@keyframes panelui-toast-timer{from{transform:scaleX(1)}to{transform:scaleX(0)}}' +
  '@keyframes panelui-toast-sweep{from{transform:translateX(-100%)}to{transform:translateX(250%)}}';

/** How long the card takes to dither in or out, in `materialize`. */
const CARD_MS = 520;
/** How long the text takes to dissolve before the card follows it out. */
const TEXT_OUT_MS = 380;

/**
 * A line of text that is held at its full size while it dithers in and out,
 * so the toast keeps its height and the stack does not jump as letters arrive.
 */
function Dithered({ text, show, accent, caret }: { text: string; show: boolean; accent: string; caret?: boolean }) {
  return (
    <span className="grid min-w-0">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 min-w-0 break-words pe-1">
        {text}
      </span>
      <span className="col-start-1 row-start-1 w-0 min-w-full break-words">
        <DitherText text={show ? text : ''} accent={accent} caret={caret} />
      </span>
    </span>
  );
}

function ToastItem({
  toast,
  index,
  position,
  swipe,
  effect: fallback,
  timeout: defaultTimeout,
  onFrontmostWidth,
}: {
  toast: ReturnType<typeof BaseToast.useToastManager>['toasts'][number];
  index: number;
  position: ToastPosition;
  swipe: ('up' | 'down' | 'left' | 'right')[];
  effect: ToastEffect;
  timeout: number;
  onFrontmostWidth?: (width: number) => void;
}) {
  const slots = toastVariants();
  const type: ToastType = toast.type && toast.type in COLOR ? (toast.type as ToastType) : 'default';
  const toastData = toast.data as ToastData | undefined;
  const effect = toastData?.effect ?? fallback;
  const motionVariant = toastData?.motion ?? defaultMotionForType(type);
  const ditherTitle = toastData?.dither !== false;
  const badge = toastData?.badge;
  const layout = toastData?.layout ?? 'default';
  const isTicket = layout === 'ticket';
  const accentColor = toastData?.accentColor ?? COLOR[type];
  const title = textOf(toast.title);
  const leaving = toast.transitionStatus === 'ending';
  const timeout = toast.timeout ?? defaultTimeout;
  const description = textOf(toast.description);
  const materialize = effect === 'materialize';
  const hasAction = Boolean(toast.actionProps);
  const hasDescription = Boolean(toast.description);
  const inlineAction = hasAction && !hasDescription;
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (index !== 0 || !onFrontmostWidth) return;
    const node = rootRef.current;
    if (!node) return;
    const report = () => {
      const w = node.offsetWidth;
      if (w > 0) onFrontmostWidth(w);
    };
    report();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(report);
    ro.observe(node);
    return () => ro.disconnect();
  }, [index, onFrontmostWidth]);

  // Materialize runs in order: the card dithers in, then its text resolves
  // through dither; leaving, the text dissolves first and the card follows.
  const [textIn, setTextIn] = useState(!materialize || prefersReducedMotion());
  const [cardOut, setCardOut] = useState(false);
  useEffect(() => {
    if (textIn) return;
    const timer = setTimeout(() => setTextIn(true), CARD_MS);
    return () => clearTimeout(timer);
  }, [textIn]);
  useEffect(() => {
    if (!materialize || !leaving) return;
    const timer = setTimeout(() => setCardOut(true), prefersReducedMotion() ? 0 : TEXT_OUT_MS);
    return () => clearTimeout(timer);
  }, [materialize, leaving]);

  const phase: SweepPhase = !materialize ? 'done' : cardOut ? 'out' : textIn ? 'done' : 'in';
  const sweep = useCardSweep(phase, CARD_MS);
  const showText = textIn && !leaving;

  // Stamp arrival once per mount / in-place update so toasts promoted back from
  // `data-behind` after a newer toast closes never falsely replay rail/glint/recoil.
  const updateKey = toast.updateKey ?? 0;
  const [arriving, setArriving] = useState(true);
  useEffect(() => {
    setArriving(true);
    if (prefersReducedMotion()) {
      setArriving(false);
      return;
    }
    const timer = setTimeout(() => setArriving(false), 780);
    return () => clearTimeout(timer);
  }, [updateKey]);

  return (
    <BaseToast.Root
      ref={rootRef}
      toast={toast}
      swipeDirection={swipe}
      data-slot="toast"
      data-type={type}
      data-effect={effect}
      data-layout={layout}
      data-position={position}
      data-toast-motion={motionVariant}
      data-toast-arriving={arriving && !leaving && index === 0 ? '' : undefined}
      data-behind={index > 0 ? '' : undefined}
      className={slots.root()}
      style={{
        '--toast-color': accentColor,
        borderColor: 'color-mix(in oklab, var(--toast-color) 24%, var(--border-strong))',
        ...sweep.mask,
      } as CSSProperties}
    >
      <span aria-hidden="true" className={slots.surface()}>
        <span data-slot="toast-ring" className="toast-motion-ring" />
        <span data-slot="toast-glint" className="toast-motion-glint" />
      </span>
      {materialize && phase !== 'done' ? (
        <span aria-hidden="true" className={slots.surface({ className: 'z-20' })}>
          <SweepCells phase={phase} edge={sweep.edge} color={accentColor} className="absolute inset-0 size-full" />
        </span>
      ) : null}
      <BaseToast.Content data-slot="toast-content" className={slots.content({ className: 'toast-motion-content' })}>
        <div className={slots.header()}>
          <Mark type={type} icon={toastData?.icon} />
          <BaseToast.Title data-slot="toast-title" className={slots.title()}>
            {title !== null && ditherTitle ? (
              <Dithered text={title} show={showText} accent={accentColor} />
            ) : (
              toast.title
            )}
          </BaseToast.Title>
          {badge ? <span data-slot="toast-badge" className={slots.badge()}>{badge}</span> : null}
          {inlineAction ? <BaseToast.Action data-slot="toast-action" className={slots.action()} /> : null}
          <BaseToast.Close data-slot="toast-close" aria-label="Dismiss" className={slots.close()}>
            <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" className="size-3.5">
              <path d="M4.5 4.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
            </svg>
          </BaseToast.Close>
        </div>
        {hasDescription ? (
          <BaseToast.Description
            data-slot="toast-description"
            className={slots.description({
              className: isTicket
                ? 'mt-2 border-t border-border/50 pt-2 dark:border-white/[0.08]'
                : 'ps-[1.875rem]',
            })}
          >
            {materialize && description !== null ? (
              <Dithered text={description} show={showText} accent={accentColor} caret={false} />
            ) : (
              toast.description
            )}
          </BaseToast.Description>
        ) : null}
        {hasAction && hasDescription ? (
          <div className={isTicket ? 'mt-2 flex items-center justify-end gap-2' : 'mt-1 flex items-center gap-2 ps-[1.875rem]'}>
            <BaseToast.Action data-slot="toast-action" className={slots.action()} />
          </div>
        ) : null}
      </BaseToast.Content>
      {effect === 'timer' ? (
        <span aria-hidden="true" className={slots.surface()}>
          <span className={slots.timerTrack()}>
            {timeout > 0 ? (
              // Restarted by every update, which also restarts the toast's own timer.
              <span
                key={toast.updateKey ?? 0}
                data-slot="toast-timer"
                className={slots.timer()}
                style={{
                  animation: `panelui-toast-timer ${timeout}ms linear forwards`,
                  animationPlayState: leaving ? 'paused' : undefined,
                }}
              />
            ) : (
              // No timeout: it waits, so the bar sweeps instead of running down.
              <span
                data-slot="toast-timer"
                className={slots.timer({ className: 'w-2/5 origin-center' })}
                style={{ animation: 'panelui-toast-sweep 1.4s cubic-bezier(0.45,0,0.55,1) infinite' }}
              />
            )}
          </span>
        </span>
      ) : null}
    </BaseToast.Root>
  );
}

function ToastList({
  position,
  inline,
  effect,
  timeout,
  topOffsetClassName,
}: {
  position: ToastPosition;
  inline: boolean;
  effect: ToastEffect;
  timeout: number;
  topOffsetClassName?: string;
}) {
  const { toasts } = BaseToast.useToastManager();
  const slots = toastVariants();
  const swipe = swipeOf(position);
  const viewportRef = useRef<HTMLDivElement>(null);
  const lastFrontWidthRef = useRef<number>(0);

  const handleFrontmostWidth = useCallback((width: number) => {
    if (lastFrontWidthRef.current === width) return;
    lastFrontWidthRef.current = width;
    viewportRef.current?.style.setProperty('--toast-frontmost-width', `${width}px`);
  }, []);

  const viewport = (
    <BaseToast.Viewport
      ref={viewportRef}
      data-slot="toast-viewport"
      data-position={position}
      data-inline={inline ? '' : undefined}
      className={inline ? slots.inlineViewport() : slots.viewport({ className: topOffsetClassName })}
    >
      <style>{KEYFRAMES}</style>
      {toasts.map((toast, index) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          index={index}
          position={position}
          swipe={swipe}
          effect={effect}
          timeout={timeout}
          onFrontmostWidth={index === 0 ? handleFrontmostWidth : undefined}
        />
      ))}
    </BaseToast.Viewport>
  );

  return inline ? viewport : <BaseToast.Portal>{viewport}</BaseToast.Portal>;
}

export interface ToastProviderProps extends Omit<BaseToast.Provider.Props, 'children'> {
  /** Which corner or edge of the screen the toasts gather at. Default `bottom-right`. */
  position?: ToastPosition;
  /**
   * Draws the stack where the provider is, in the flow of the page, instead
   * of pinned to a corner of the screen. For a preview or a thumbnail.
   */
  inline?: boolean;
  /**
   * How the toasts are dithered. `type` writes the title through dither
   * cells. `materialize` dithers the whole card in, then resolves its title and
   * description through dither inside it, and runs the same backwards when it
   * leaves. `timer` writes the title as `type` does and runs a dithered bar down
   * the toast's time. One toast can choose its own with `data: { effect }`.
   * Default `type`.
   */
  effect?: ToastEffect;
  /** Optional Tailwind class setting `--toast-top-offset` so top-anchored stacks clear persistent headers. */
  topOffsetClassName?: string;
  children?: ReactNode;
}

/**
 * Holds the toasts and draws them. Put it once near the root; `useToast()`
 * works anywhere inside it. Takes `timeout` (ms, default 5000, `0` to stay),
 * `limit` (default 3) and a `toastManager` from `createToaster()` for
 * toasts raised outside React.
 */
function ToastProvider({
  position = 'bottom-right',
  inline = false,
  effect = 'type',
  topOffsetClassName,
  children,
  ...props
}: ToastProviderProps) {
  return (
    <BaseToast.Provider {...props}>
      {children}
      <ToastList
        position={position}
        inline={inline}
        effect={effect}
        timeout={props.timeout ?? DEFAULT_TIMEOUT}
        topOffsetClassName={topOffsetClassName}
      />
    </BaseToast.Provider>
  );
}
ToastProvider.displayName = 'Toast.Provider';

/**
 * Raises, updates and closes toasts. `add({ title, description, type, timeout,
 * actionProps })` returns an id; `update(id, …)` changes one in place, and its
 * title dissolves into the new one; `promise(p, { loading, success, error })`
 * follows a promise through the three; `close(id)` dismisses one, or all.
 */
export const useToast = BaseToast.useToastManager;

/** A toast manager for code outside React. Pass it to `Toast.Provider` as `toastManager`. */
export const createToaster = BaseToast.createToastManager;

export const Toast = { Provider: ToastProvider };

export { ToastProvider };
