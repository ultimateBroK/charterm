'use client';

/**
 * Progress — PanelUI determinate, indeterminate, and segmented progress bar.
 *
 * Adapted for web from https://panelui.dev/docs/components/progress using
 * tailwind-variants + Base UI useRender while preserving Charterm theme roles.
 */
import type { ComponentProps, ElementType as RenderElementType, ReactNode } from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { tv } from '@/lib/utils';
import { cn } from '@/lib/utils';

type RenderProp<Tag extends RenderElementType> = {
  render?: useRender.ComponentProps<Tag>['render'];
};

export type ProgressColor = 'primary' | 'info' | 'success' | 'warning' | 'destructive' | 'muted';
export type ProgressSize = 'xs' | 'sm' | 'md' | 'lg';

export const progressVariants = tv({
  slots: {
    root: 'flex w-full flex-col gap-2',
    header: 'flex items-baseline justify-between gap-3 text-sm',
    label: 'min-w-0 truncate font-medium text-foreground',
    valueLabel: 'ms-auto shrink-0 font-mono tabular-nums text-muted-foreground',
    track: 'flex w-full overflow-hidden rounded-full',
    indicator:
      'h-full rounded-full transition-[width,background-color] duration-300 ease-out motion-reduce:transition-none',
  },
  variants: {
    color: {
      primary: { track: 'bg-primary/16', indicator: 'bg-primary' },
      info: { track: 'bg-info/16', indicator: 'bg-info' },
      success: { track: 'bg-success/16', indicator: 'bg-success' },
      warning: { track: 'bg-warning/16', indicator: 'bg-warning' },
      destructive: { track: 'bg-destructive/16', indicator: 'bg-destructive' },
      muted: { track: 'bg-muted-foreground/16', indicator: 'bg-muted-foreground/60' },
    },
    size: {
      xs: { root: 'gap-1', header: 'text-micro', label: 'font-normal text-muted-foreground', track: 'h-1' },
      sm: { root: 'gap-1.5', header: 'text-caption', label: 'font-medium text-muted-foreground', track: 'h-1.5' },
      md: { track: 'h-2' },
      lg: { track: 'h-3' },
    },
  },
  defaultVariants: {
    color: 'primary',
    size: 'md',
  },
});

export interface ProgressSegment {
  value: number;
  color?: ProgressColor;
  className?: string;
  label?: string;
}

export interface ProgressProps
  extends Omit<ComponentProps<'div'>, 'color'>,
    RenderProp<'div'> {
  /** Color role matching PanelUI palette tokens. Defaults to `'primary'`. */
  color?: ProgressColor;
  /** Track height variant. Defaults to `'md'`. */
  size?: ProgressSize;
  /** Current value within `[minValue, maxValue]`. Ignored when `indeterminate` is true. */
  value?: number;
  /** Lower bound of the range. Defaults to `0`. */
  minValue?: number;
  /** Upper bound of the range. Defaults to `100`. */
  maxValue?: number;
  /** Render a looping sweep animation for unknown-duration tasks. */
  indeterminate?: boolean;
  /** Extra classes for the indicator bar(s). */
  indicatorClassName?: string;
  /** Extra classes applied directly to the track element (useful when `label` is set). */
  trackClassName?: string;
  /** Optional caption rendered above the track on the left. */
  label?: ReactNode;
  /** Render the formatted value above the track on the right. Hidden while `indeterminate`. */
  showValueLabel?: boolean;
  /** Override for the right-hand value text. */
  valueLabel?: ReactNode;
  /** Intl number format options for automatic value formatting. */
  formatOptions?: Intl.NumberFormatOptions;
  /** Extra classes for the label + value header row. */
  headerClassName?: string;
  /** Extra classes for the label span. */
  labelClassName?: string;
  /** Extra classes for the value label span. */
  valueLabelClassName?: string;
  /** Optional multi-segment split rendered inside the PanelUI track. */
  segments?: ProgressSegment[];
}

function clamp(value: number, min: number, max: number): number {
  if (!(value > min)) return min;
  if (value > max) return max;
  return value;
}

function fractionOf(value: number, min: number, max: number): number {
  const span = max - min;
  if (!(span > 0)) return 0;
  return clamp((value - min) / span, 0, 1);
}

function formatProgressValue(
  value: number,
  fraction: number,
  valueLabel?: ReactNode,
  formatOptions?: Intl.NumberFormatOptions
): ReactNode {
  if (valueLabel != null) return valueLabel;
  if (formatOptions) {
    try {
      return new Intl.NumberFormat(undefined, formatOptions).format(
        formatOptions.style === 'percent' ? fraction : value
      );
    } catch {
      // Fallback to rounded percentage when partial Intl implementations throw.
    }
  }
  return `${Math.round(fraction * 100)}%`;
}

/**
 * Determinate, indeterminate, and segmented progress bar following PanelUI semantics.
 */
export function Progress({
  className,
  indicatorClassName,
  trackClassName,
  headerClassName,
  labelClassName,
  valueLabelClassName,
  value = 0,
  minValue = 0,
  maxValue = 100,
  indeterminate = false,
  label,
  showValueLabel = false,
  valueLabel,
  formatOptions,
  color = 'primary',
  size = 'md',
  segments,
  render,
  ...props
}: ProgressProps) {
  const slots = progressVariants({ color, size });
  const clampedValue = clamp(value, minValue, maxValue);
  const fraction = fractionOf(clampedValue, minValue, maxValue);
  const pct = fraction * 100;

  const showValue = showValueLabel && !indeterminate;
  const hasHeader = label != null || showValue;
  const spoken = formatProgressValue(clampedValue, fraction, valueLabel, formatOptions);
  const spokenText = typeof spoken === 'string' ? spoken : `${Math.round(pct)}%`;

  const hasSegments = Boolean(segments && segments.length > 0);
  const a11yLabel = typeof label === 'string' ? label : undefined;

  const trackProps = {
    role: 'progressbar' as const,
    'aria-label': a11yLabel,
    'aria-busy': indeterminate ? true : undefined,
    'aria-valuemin': hasSegments ? 0 : indeterminate ? undefined : minValue,
    'aria-valuemax': hasSegments ? 100 : indeterminate ? undefined : maxValue,
    'aria-valuenow': hasSegments ? undefined : indeterminate ? undefined : clampedValue,
    'aria-valuetext': hasSegments ? undefined : indeterminate ? undefined : spokenText,
    className: slots.track({
      className: cn(!hasHeader && className, trackClassName),
    }),
    children: hasSegments ? (
      segments!.map((seg, idx) => {
        const segWidth = clamp(seg.value, 0, 100);
        if (segWidth <= 0) return null;
        const segSlots = progressVariants({ color: seg.color ?? color ?? 'primary', size });
        return (
          <div
            key={idx}
            title={seg.label}
            className={cn(
              segSlots.indicator(),
              'rounded-none first:rounded-s-full last:rounded-e-full',
              indicatorClassName,
              seg.className
            )}
            style={{ width: `${segWidth}%` }}
          />
        );
      })
    ) : indeterminate ? (
      <>
        <div
          className={slots.indicator({
            className: cn(
              'w-[40%] animate-[panelui-progress-sweep_1.1s_ease-in-out_infinite] motion-reduce:hidden',
              indicatorClassName
            ),
          })}
        />
        <div
          className={slots.indicator({
            className: cn(
              'hidden w-full animate-[panelui-progress-pulse_1.8s_ease-in-out_infinite] motion-reduce:block',
              indicatorClassName
            ),
          })}
        />
      </>
    ) : (
      <div
        className={slots.indicator({ className: indicatorClassName })}
        style={{ width: `${pct}%` }}
      />
    ),
  };

  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps(
      hasHeader
        ? {
            className: slots.root({ className }),
            children: (
              <>
                <div className={slots.header({ className: headerClassName })}>
                  {label != null ? (
                    <span className={slots.label({ className: labelClassName })}>{label}</span>
                  ) : (
                    <span />
                  )}
                  {showValue ? (
                    <span className={slots.valueLabel({ className: valueLabelClassName })}>
                      {spoken}
                    </span>
                  ) : null}
                </div>
                <div {...trackProps} />
              </>
            ),
          }
        : trackProps,
      props
    ),
  });
}

Progress.displayName = 'Progress';
