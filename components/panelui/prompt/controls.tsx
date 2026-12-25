'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/panelui/button';
import { Menu } from '@/components/panelui/menu';
import { Select } from '@/components/panelui/select';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { usePrompt } from './context';
import type {
  PromptFooterProps,
  PromptMenuProps,
  PromptModelProps,
  PromptSubmitProps,
  PromptToolProps,
  PromptToolsProps,
  RenderProp,
} from './types';
import { promptVariants } from './variants';

/** The row under the text: tools at the start, the submit button at the end. */
export function PromptFooter({ className, render, ...props }: PromptFooterProps & RenderProp<'div'>) {
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps({ 'data-slot': 'prompt-footer', className: promptVariants().footer({ className }) }, props),
  });
}
PromptFooter.displayName = 'Prompt.Footer';

/** The tools at the start of the footer. Wraps onto a second line where it has to. */
export function PromptTools({ className, render, ...props }: PromptToolsProps & RenderProp<'div'>) {
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps({ 'data-slot': 'prompt-tools', className: promptVariants().tools({ className }) }, props),
  });
}
PromptTools.displayName = 'Prompt.Tools';

/** A round button in the footer, holding an icon. With `pressed`, it switches on and off. */
export function PromptTool({
  label,
  pressed,
  onPressedChange,
  showLabel = false,
  labelClassName,
  onClick,
  className,
  children,
  variant = 'outline',
  ...props
}: PromptToolProps) {
  const prompt = usePrompt('Prompt.Tool');
  const needsAriaLabel = !showLabel || Boolean(labelClassName);
  return (
    <Button
      data-slot="prompt-tool"
      variant={variant}
      shape="pill"
      size={showLabel ? 'md' : 'icon'}
      aria-label={needsAriaLabel ? label : undefined}
      title={needsAriaLabel ? label : undefined}
      aria-pressed={pressed}
      disabled={prompt.disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && pressed !== undefined) onPressedChange?.(!pressed);
      }}
      className={promptVariants().tool({
        className: [showLabel ? 'px-2.5 sm:px-3' : 'size-8 sm:size-9', className],
      })}
      {...props}
    >
      {children}
      {showLabel ? labelClassName ? <span className={labelClassName}>{label}</span> : label : null}
    </Button>
  );
}
PromptTool.displayName = 'Prompt.Tool';

/** Chooses the model the message goes to. The button shows the chosen one's icon and name. */
export function PromptModel({
  items,
  value,
  defaultValue,
  onValueChange,
  variant = 'pill',
  label = 'Model',
  className,
}: PromptModelProps) {
  const prompt = usePrompt('Prompt.Model');
  const slots = promptVariants();
  return (
    <Select
      items={items}
      value={value}
      defaultValue={defaultValue ?? (value === undefined ? items[0]?.value : undefined)}
      onValueChange={(next) => {
        if (typeof next === 'string') onValueChange?.(next);
      }}
      disabled={prompt.disabled}
    >
      <Select.Trigger
        aria-label={label}
        variant={variant}
        size="md"
        className={[
          'h-8 px-2 text-xs sm:h-9 sm:px-2.5 sm:text-sm',
          variant === 'ghost'
            ? 'text-foreground/90 hover:text-foreground dark:hover:bg-white/[0.06] dark:data-popup-open:bg-white/[0.08]'
            : 'shadow-none dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:bg-white/[0.07]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Select.Value className={slots.modelValue()}>
          {(chosen: string | null) => {
            const item = items.find((entry) => entry.value === chosen);
            return item ? (
              <>
                {item.icon}
                <span className="truncate" title={item.label}>{item.label}</span>
              </>
            ) : null;
          }}
        </Select.Value>
      </Select.Trigger>
      <Select.Content>
        {items.map((item) => (
          <Select.Item key={item.value} value={item.value} icon={item.icon} description={item.description}>
            {item.label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  );
}
PromptModel.displayName = 'Prompt.Model';

/**
 * One round button that opens a menu of everything that can be added to the
 * message: files, tools, modes. It keeps the footer to one button however
 * many there are.
 */
export function PromptMenu({
  label = 'Add',
  icon,
  children,
  side = 'top',
  align = 'start',
  width = 'auto',
  className,
  ...props
}: PromptMenuProps) {
  const prompt = usePrompt('Prompt.Menu');
  return (
    <Menu>
      <Menu.Trigger
        disabled={prompt.disabled}
        aria-label={label}
        title={label}
        render={<Button data-slot="prompt-menu" variant="outline" shape="pill" size="icon" />}
        className={promptVariants().menuTrigger()}
      >
        {icon ?? (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        )}
      </Menu.Trigger>
      <Menu.Content
        side={side}
        align={align}
        anchor={width === 'field' ? prompt.fieldRef : undefined}
        className={
          [width === 'field' ? 'w-(--anchor-width) rounded-2xl p-1.5' : undefined, className]
            .filter(Boolean)
            .join(' ') || undefined
        }
        {...props}
      >
        {children}
      </Menu.Content>
    </Menu>
  );
}
PromptMenu.displayName = 'Prompt.Menu';

/** Five bars that move while listening, and rest at fixed heights otherwise. */
function Waveform({ listening }: { listening: boolean }) {
  const bars = useRef<(SVGRectElement | null)[]>([]);
  const resting = [6, 12, 16, 10, 6];
  useEffect(() => {
    if (!listening || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animations = bars.current.map((bar, index) =>
      bar?.animate([{ scale: '1 0.35' }, { scale: '1 1.15' }, { scale: '1 0.35' }], {
        duration: 700 + index * 90,
        delay: index * -160,
        iterations: Infinity,
        easing: 'ease-in-out',
      })
    );
    return () => animations.forEach((animation) => animation?.cancel());
  }, [listening]);
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
      {resting.map((height, index) => (
        <rect
          key={index}
          ref={(node) => {
            bars.current[index] = node;
          }}
          x={3.25 + index * 4}
          y={12 - height / 2}
          width="1.75"
          height={height}
          rx="0.875"
          style={{ transformOrigin: 'center', transformBox: 'fill-box' }}
        />
      ))}
    </svg>
  );
}

type SubmitMode = 'send' | 'stop' | 'voice';

/** Sends the message. While busy it stops the answer, and with `onVoice` it starts voice while the field is empty. */
export function PromptSubmit({
  onVoice,
  listening = false,
  sendLabel = 'Send',
  stopLabel = 'Stop',
  voiceLabel = 'Speak',
  onClick,
  className,
  disabled,
  ...props
}: PromptSubmitProps) {
  const prompt = usePrompt('Prompt.Submit');
  const slots = promptVariants();
  const mode: SubmitMode = prompt.busy ? 'stop' : prompt.empty && onVoice ? 'voice' : 'send';
  const label = mode === 'stop' ? stopLabel : mode === 'voice' ? voiceLabel : sendLabel;
  const off = disabled || prompt.disabled || (mode === 'send' && prompt.empty) || (mode === 'stop' && !prompt.hasStop);

  // Each icon is always there and only the one for the mode is shown, so they
  // can cross-fade in place.
  const shown = (which: SubmitMode) =>
    mode === which ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 -rotate-45';

  return (
    <Button
      data-slot="prompt-submit"
      data-mode={mode}
      type={mode === 'send' ? 'submit' : 'button'}
      aria-label={label}
      aria-pressed={mode === 'voice' ? listening : undefined}
      disabled={off}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (mode === 'stop') prompt.stop();
        if (mode === 'voice') onVoice?.();
      }}
      className={slots.submit({ className })}
      {...props}
    >
      <span className={slots.submitIcon({ className: shown('send') })}>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </span>
      <span className={slots.submitIcon({ className: shown('stop') })}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <rect x="7" y="7" width="10" height="10" rx="2" />
        </svg>
      </span>
      <span className={slots.submitIcon({ className: shown('voice') })}>
        <Waveform listening={mode === 'voice' && listening} />
      </span>
      {/* A ring turning round the button while the answer is on its way. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 46 46"
        fill="none"
        className={slots.submitRing({ className: mode === 'stop' ? 'opacity-100' : 'opacity-0' })}
      >
        <circle cx="23" cy="23" r="21.5" stroke="currentColor" strokeOpacity="0.15" strokeWidth="1.5" />
        <circle
          cx="23"
          cy="23"
          r="21.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="30 105"
          className="origin-center animate-spin motion-reduce:animate-none [animation-duration:1.1s]"
        />
      </svg>
    </Button>
  );
}
PromptSubmit.displayName = 'Prompt.Submit';
