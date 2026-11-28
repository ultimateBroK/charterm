'use client';

import { useMemo, type ComponentProps, type ReactNode } from 'react';
import { RollingNumber } from '@/components/panelui/rolling-number';
import { cn } from '@/lib/utils';

export interface TimeFlowProps extends Omit<ComponentProps<'span'>, 'children' | 'prefix'> {
  /** Formatted time string such as "17:14:05", "04:23", or "17:14". */
  time?: string | null;
  /** Explicit numeric time segments (used if `time` is not provided). */
  hours?: number | null;
  minutes?: number | null;
  seconds?: number | null;
  /** Roll duration in milliseconds. */
  duration?: number;
  /** Optional prefix / suffix around the rolling time display. */
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** Fallback text when time is missing or invalid. */
  fallback?: string;
}

const TWO_DIGIT_FORMAT: Intl.NumberFormatOptions = {
  minimumIntegerDigits: 2,
  maximumFractionDigits: 0,
  useGrouping: false,
};

function parseTimeSegments(
  time: string | null | undefined,
  hours?: number | null,
  minutes?: number | null,
  seconds?: number | null,
): number[] | null {
  if (typeof time === 'string') {
    const trimmed = time.trim();
    if (!trimmed || trimmed.includes('-')) return null;
    const rawParts = trimmed.split(':');
    if (rawParts.length < 2 || rawParts.length > 3) return null;
    const nums = rawParts.map((part) => Number(part));
    if (nums.some((n) => !Number.isInteger(n) || n < 0)) return null;
    return nums;
  }

  const out: number[] = [];
  if (typeof hours === 'number') {
    if (!Number.isFinite(hours) || hours < 0) return null;
    out.push(Math.trunc(hours));
  }
  if (typeof minutes === 'number') {
    if (!Number.isFinite(minutes) || minutes < 0) return null;
    out.push(Math.trunc(minutes));
  }
  if (typeof seconds === 'number') {
    if (!Number.isFinite(seconds) || seconds < 0) return null;
    out.push(Math.trunc(seconds));
  }
  return out.length >= 2 ? out : null;
}

/**
 * TimeFlow — rolling digit clock / countdown for HH:MM:SS, HH:MM, or MM:SS strings.
 */
export function TimeFlow({
  time,
  hours,
  minutes,
  seconds,
  duration = 320,
  prefix,
  suffix,
  fallback = '--:--:--',
  className,
  ...props
}: TimeFlowProps) {
  const segments = useMemo(
    () => parseTimeSegments(time, hours, minutes, seconds),
    [time, hours, minutes, seconds],
  );

  if (!segments) {
    return (
      <span
        className={cn('inline-flex items-center font-mono leading-none tabular-nums lining-nums tracking-tight', className)}
        {...props}
      >
        {prefix}
        <span className="leading-none">{fallback}</span>
        {suffix}
      </span>
    );
  }

  const srText = segments.map((n) => String(n).padStart(2, '0')).join(':');
  const prefixStr = typeof prefix === 'string' || typeof prefix === 'number' ? String(prefix) : '';
  const suffixStr = typeof suffix === 'string' || typeof suffix === 'number' ? String(suffix) : '';

  return (
    <span
      className={cn('inline-flex items-center font-mono leading-none tabular-nums lining-nums tracking-tight', className)}
      {...props}
    >
      <span className="sr-only">{`${prefixStr}${srText}${suffixStr}`}</span>
      {prefix != null && prefix !== '' && (
        <span aria-hidden="true" className="inline-flex items-center shrink-0 leading-none whitespace-pre">
          {prefix}
        </span>
      )}
      <span aria-hidden="true" className="inline-flex items-center leading-none">
        {segments.map((seg, idx) => (
          <span key={idx} className="inline-flex items-center leading-none">
            {idx > 0 && <span className="inline-block h-[1lh] shrink-0 leading-none">:</span>}
            <RollingNumber
              value={seg}
              format={TWO_DIGIT_FORMAT}
              duration={duration}
            />
          </span>
        ))}
      </span>
      {suffix != null && suffix !== '' && (
        <span aria-hidden="true" className="inline-flex items-center shrink-0 leading-none whitespace-pre">
          {suffix}
        </span>
      )}
    </span>
  );
}
TimeFlow.displayName = 'TimeFlow';

export interface DurationFlowProps extends Omit<ComponentProps<'span'>, 'children' | 'prefix'> {
  /** Total duration in minutes (e.g. 263 -> "4h 23m" / "4h23p"). */
  totalMinutes?: number | null;
  /** Roll duration in milliseconds. */
  duration?: number;
  /** "en" uses "h"/"m", "vi" uses "h"/"p". */
  locale?: 'vi' | 'en';
  /** Insert space between hours and minutes (e.g. "4h 23m" vs "4h23m"). */
  spaced?: boolean;
  /** Always show minutes even when exact hours (e.g. "2h 0m"). */
  showZeroMinutes?: boolean;
  prefix?: ReactNode;
  suffix?: ReactNode;
  fallback?: string;
}

const INTEGER_FORMAT: Intl.NumberFormatOptions = {
  useGrouping: false,
  maximumFractionDigits: 0,
};

/**
 * DurationFlow — rolling digit duration counter (e.g. "4h 23m", "45p").
 */
export function DurationFlow({
  totalMinutes,
  duration = 380,
  locale = 'en',
  spaced = true,
  showZeroMinutes = false,
  prefix,
  suffix,
  fallback = '--',
  className,
  ...props
}: DurationFlowProps) {
  const isValid = typeof totalMinutes === 'number' && Number.isFinite(totalMinutes);
  const clamped = isValid ? Math.max(0, Math.round(totalMinutes)) : 0;
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const minUnit = locale === 'vi' ? 'p' : 'm';
  const showMinutes = hours === 0 || mins > 0 || showZeroMinutes;

  if (!isValid) {
    return (
      <span
        className={cn('inline-flex items-center font-mono leading-none tabular-nums lining-nums tracking-tight', className)}
        {...props}
      >
        {prefix}
        <span className="leading-none">{fallback}</span>
        {suffix}
      </span>
    );
  }

  const labelBody =
    hours > 0
      ? showMinutes
        ? `${hours}h${spaced ? ' ' : ''}${mins}${minUnit}`
        : `${hours}h`
      : `${mins}${minUnit}`;
  const prefixStr = typeof prefix === 'string' || typeof prefix === 'number' ? String(prefix) : '';
  const suffixStr = typeof suffix === 'string' || typeof suffix === 'number' ? String(suffix) : '';

  return (
    <span
      className={cn('inline-flex items-center font-mono leading-none tabular-nums lining-nums tracking-tight', className)}
      {...props}
    >
      <span className="sr-only">{`${prefixStr}${labelBody}${suffixStr}`}</span>
      {prefix != null && prefix !== '' && (
        <span aria-hidden="true" className="inline-flex items-center shrink-0 leading-none whitespace-pre">
          {prefix}
        </span>
      )}
      <span aria-hidden="true" className="inline-flex items-center leading-none">
        {hours > 0 && (
          <span className="inline-flex items-center leading-none">
            <RollingNumber
              value={hours}
              format={INTEGER_FORMAT}
              duration={duration}
            />
            <span>h</span>
            {showMinutes && spaced ? <span>&nbsp;</span> : null}
          </span>
        )}
        {showMinutes && (
          <span className="inline-flex items-center leading-none">
            <RollingNumber
              value={mins}
              format={INTEGER_FORMAT}
              duration={duration}
            />
            <span>{minUnit}</span>
          </span>
        )}
      </span>
      {suffix != null && suffix !== '' && (
        <span aria-hidden="true" className="inline-flex items-center shrink-0 leading-none whitespace-pre">
          {suffix}
        </span>
      )}
    </span>
  );
}
DurationFlow.displayName = 'DurationFlow';
