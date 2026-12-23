'use client';

import { useEffect, useRef, type ComponentProps } from 'react';
import { Button } from '@/components/panelui/button';
import { Spinner } from '@/components/panelui/spinner';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { usePrompt } from './context';
import { useShimmer } from './shared';
import type {
  PromptBandMode,
  PromptBannerActionProps,
  PromptBannerProps,
  PromptContextItemProps,
  PromptContextProps,
  PromptContextValue,
  PromptHintProps,
  PromptStatusProps,
  RenderProp,
} from './types';
import { promptVariants } from './variants';

export function Band({
  edge,
  open,
  slot,
  className,
  children,
  ...props
}: ComponentProps<'div'> & { edge: 'top' | 'bottom'; open: boolean; slot: string }) {
  const slots = promptVariants({ edge, open });
  const clip = useRef<HTMLDivElement>(null);
  // Nothing in a shut band can be reached. Set on the element: how React
  // writes a boolean `inert` differs between versions.
  useEffect(() => {
    clip.current?.toggleAttribute('inert', !open);
  }, [open]);
  return (
    <div data-slot={slot} data-open={open ? '' : undefined} className={slots.band()}>
      <div ref={clip} className={slots.bandClip()}>
        <div className={slots.bandInner({ className })} {...props}>
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * Whether a band is open: its own `open` if given, else whether the
 * prompt's mode is one of the band's, else what the band does by default.
 */
export function useBandOpen(
  part: string,
  open: boolean | undefined,
  mode: PromptBandMode | undefined,
  fallback: (prompt: PromptContextValue) => boolean
) {
  const prompt = usePrompt(part);
  if (open !== undefined) return open;
  if (mode !== undefined)
    return prompt.mode !== undefined && (Array.isArray(mode) ? mode : [mode]).includes(prompt.mode);
  return fallback(prompt);
}

/** A band above the field, for something to do before or while writing: connect an account, pick a project. */
export function PromptBanner({ open, mode, ...props }: PromptBannerProps) {
  const shown = useBandOpen('Prompt.Banner', open, mode, () => true);
  return <Band edge="top" open={shown} slot="prompt-banner" {...props} />;
}
PromptBanner.displayName = 'Prompt.Banner';

/** The banner's button, at its end. */
export function PromptBannerAction({ className, size = 'sm', shape = 'pill', ...props }: PromptBannerActionProps) {
  return (
    <Button
      data-slot="prompt-banner-action"
      size={size}
      shape={shape}
      className={promptVariants().bannerAction({ className })}
      {...props}
    />
  );
}
PromptBannerAction.displayName = 'Prompt.BannerAction';

/** A band under the field saying what the answer is doing, with the words lit by a moving sweep. */
export function PromptStatus({ open, mode, icon, spinner = true, children, ...props }: PromptStatusProps) {
  const shown = useBandOpen('Prompt.Status', open, mode, (prompt) => prompt.busy);
  const slots = promptVariants();
  const text = useShimmer(shown);
  return (
    <Band edge="bottom" open={shown} slot="prompt-status" role="status" {...props}>
      {icon}
      <span ref={text} className={slots.statusText()}>
        {children}
      </span>
      {spinner ? (
        <Spinner variant="dither" aria-hidden="true" role={undefined} className={slots.statusSpinner()} />
      ) : null}
    </Band>
  );
}
PromptStatus.displayName = 'Prompt.Status';

/** A strip under the field, inset from its edges, for where the message is going: a branch, a folder, a ticket. */
export function PromptContext({ open, mode, className, render, ...props }: PromptContextProps & RenderProp<'div'>) {
  const shown = useBandOpen('Prompt.Context', open, mode, () => true);
  const slots = promptVariants();
  const clip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    clip.current?.toggleAttribute('inert', !shown);
  }, [shown]);
  const element = useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps({ className: slots.context({ className }) }, props),
  });
  return (
    <div
      data-slot="prompt-context"
      data-open={shown ? '' : undefined}
      className={slots.contextFold({
        className: shown ? '-mt-5 grid-rows-[1fr] opacity-100' : 'mt-0 grid-rows-[0fr] opacity-0',
      })}
    >
      <div ref={clip} className="min-h-0 overflow-hidden">
        {element}
      </div>
    </div>
  );
}
PromptContext.displayName = 'Prompt.Context';

/** One fact in the context strip, with an icon before it. */
export function PromptContextItem({
  onSelect,
  className,
  children,
  render,
  ...props
}: PromptContextItemProps & RenderProp<'span'>) {
  const slots = promptVariants();
  // Called before any branch, so a prop that changes later cannot change the hook count.
  const rendered = useRender({
    defaultTagName: 'span',
    render,
    props: mergeProps(
      { 'data-slot': 'prompt-context-item', className: slots.contextItem({ className }), children: <>{children}</> },
      props
    ),
  });
  if (onSelect) {
    return (
      <button
        type="button"
        data-slot="prompt-context-item"
        onClick={onSelect}
        className={slots.contextItem({ className: [slots.contextButton(), className] })}
      >
        {children}
      </button>
    );
  }
  return rendered;
}
PromptContextItem.displayName = 'Prompt.ContextItem';

/** A quiet line under the prompt. Keys written in `<kbd>` are drawn as keys. */
export function PromptHint({ className, children, render, ...props }: PromptHintProps & RenderProp<'p'>) {
  return useRender({
    defaultTagName: 'p',
    render,
    props: mergeProps(
      {
        'data-slot': 'prompt-hint',
        className: promptVariants().hint({ className }),
        children: (
          <>
            {children ?? (
              <>
                <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
              </>
            )}
          </>
        ),
      },
      props
    ),
  });
}
PromptHint.displayName = 'Prompt.Hint';
