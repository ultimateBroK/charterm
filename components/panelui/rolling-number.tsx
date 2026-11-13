'use client';

/**
 * RollingNumber / NumberFlow — a number whose digits roll smoothly to their new values.
 *
 * ```tsx
 * <RollingNumber value={events} />
 * <NumberFlow value={balance} format={{ style: 'currency', currency: 'USD' }} />
 * <NumberFlow value={winRate} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} suffix="%" />
 * ```
 *
 * Every digit is a column of ten, and the column is moved by a share of its
 * own height. Nothing is measured: one hidden `0` in flow gives the column the
 * width and the line box the font really has, and the ten digits stacked over
 * it are each exactly that tall, so `translateY(-30%)` is the 3 whatever the
 * type size turns out to be.
 *
 * That hidden `0` is also why the number sits on the text's baseline. A box
 * that clips its overflow takes its bottom edge as its baseline, which would
 * lift every digit above the words beside it. Here the clipping is done by an
 * absolutely positioned window inside the column (feathered via `.number-flow-mask`),
 * and the column's baseline is still the `0`'s.
 */
import { useMemo, type ComponentProps, type ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import type { ElementType as RenderElementType } from 'react';
import { cn } from '@/lib/utils';

/** Draws a part as another element, or composes it with a component: `render={<a href="/" />}`. */
type RenderProp<Tag extends RenderElementType> = { render?: useRender.ComponentProps<Tag>['render'] };

const rollingNumberVariants = tv({
  slots: {
    root: 'inline-flex items-baseline font-sans tabular-nums tracking-tight',
    column: 'number-flow-column relative inline-block leading-[1.3]',
    window: 'number-flow-mask absolute inset-0 overflow-hidden',
    strip:
      'absolute inset-x-0 top-0 block h-[1000%] transition-transform ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform motion-reduce:transition-none',
    digit: 'block h-[10%] text-center',
    affix: 'inline-block shrink-0',
  },
  variants: {
    tight: {
      true: {
        root: 'leading-[1.1]',
      },
    },
  },
});

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export interface RollingNumberProps extends Omit<ComponentProps<'span'>, 'children' | 'prefix'> {
  /** The number to show. Each digit rolls to its new value on its own. */
  value: number;
  /**
   * How the number is written: currency, percent, compact notation, how many
   * decimals. Passed to `Intl.NumberFormat`.
   */
  format?: Intl.NumberFormatOptions;
  /**
   * The locale the number is written in. Defaults to `en-US` rather than the
   * browser's, so a page rendered on a server writes the same thing the
   * browser then does.
   */
  locales?: Intl.LocalesArgument;
  /** How long a digit takes to roll, in milliseconds. */
  duration?: number;
  /** Optional prefix rendered before the formatted number (e.g. "+", "~"). */
  prefix?: ReactNode;
  /** Optional suffix rendered after the formatted number (e.g. "%", "R", " pips"). */
  suffix?: ReactNode;
  /** Optional className applied to the suffix wrapper. */
  suffixClassName?: string;
  /** Tighter hero line-height matching NumberFlow display numbers (0.85). */
  tight?: boolean;
  /** Fallback text rendered when `value` is not finite. Defaults to "—". */
  fallback?: string;
}

interface Piece {
  key: string;
  /** A digit to roll to, or `null` for a character that is just written. */
  digit: number | null;
  text: string;
}

/** Splits a formatted number into rolling digits and the characters around them. */
function piecesOf(parts: Intl.NumberFormatPart[]): Piece[] {
  // Whole digits are counted from the decimal point, so the units column is
  // the same column whatever is in front of it.
  let whole = parts.reduce((count, part) => (part.type === 'integer' ? count + part.value.length : count), 0);
  let fraction = 0;
  const pieces: Piece[] = [];

  parts.forEach((part, index) => {
    if (part.type === 'integer' || part.type === 'fraction') {
      for (const character of part.value) {
        const digit = character >= '0' && character <= '9' ? Number(character) : null;
        const key = part.type === 'integer' ? `i${(whole -= 1)}` : `f${(fraction += 1)}`;
        pieces.push({ key, digit, text: character });
      }
      return;
    }
    // A separator belongs to the digits on its right; anything else is keyed
    // by what it is, so a currency sign survives the number growing a digit.
    const key = part.type === 'group' ? `g${whole}` : `${part.type}${index}`;
    pieces.push({ key, digit: null, text: part.value });
  });

  return pieces;
}

export function RollingNumber({
  value,
  format,
  locales = 'en-US',
  duration = 450,
  prefix,
  suffix,
  suffixClassName,
  tight = false,
  fallback = '—',
  className,
  render,
  ...props
}: RollingNumberProps & RenderProp<'span'>) {
  const slots = rollingNumberVariants({ tight });

  // The options object is usually written inline, so it is new on every
  // render. Its contents are what the formatter depends on.
  const formatKey = JSON.stringify(format ?? null);
  const formatter = useMemo(
    () => new Intl.NumberFormat(locales, format),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locales, formatKey]
  );

  const isFiniteValue = typeof value === 'number' && Number.isFinite(value);
  const normalizedValue = isFiniteValue ? (Object.is(value, -0) ? 0 : value) : 0;

  const { label, pieces } = useMemo(() => {
    if (!isFiniteValue) {
      return { label: fallback, pieces: [] as Piece[] };
    }
    const parts = formatter.formatToParts(normalizedValue);
    const formatted = parts.map((part) => part.value).join('');
    const prefixStr = typeof prefix === 'string' || typeof prefix === 'number' ? String(prefix) : '';
    const suffixStr = typeof suffix === 'string' || typeof suffix === 'number' ? String(suffix) : '';
    return {
      label: `${prefixStr}${formatted}${suffixStr}`,
      pieces: piecesOf(parts),
    };
  }, [fallback, formatter, isFiniteValue, normalizedValue, prefix, suffix]);

  return useRender({
    defaultTagName: 'span',
    render,
    props: mergeProps(
      {
        className: cn(slots.root(), className),
        children: !isFiniteValue ? (
          <span>{fallback}</span>
        ) : (
          <>
            {/* What a screen reader gets: the number, once, as it is written. */}
            <span className="sr-only">{label}</span>
            {prefix != null && prefix !== '' && (
              <span aria-hidden="true" className={slots.affix()}>
                {prefix}
              </span>
            )}
            {pieces.map((piece) =>
              piece.digit === null ? (
                <span key={piece.key} aria-hidden="true">
                  {piece.text}
                </span>
              ) : (
                <span key={piece.key} aria-hidden="true" className={slots.column()}>
                  <span className="invisible">0</span>
                  <span className={slots.window()}>
                    <span
                      className={slots.strip()}
                      style={{
                        transform: `translateY(${-piece.digit * 10}%)`,
                        transitionDuration: `${duration}ms`,
                      }}
                    >
                      {DIGITS.map((digit) => (
                        <span key={digit} className={slots.digit()}>
                          {digit}
                        </span>
                      ))}
                    </span>
                  </span>
                </span>
              )
            )}
            {suffix != null && suffix !== '' && (
              <span aria-hidden="true" className={cn(slots.affix(), suffixClassName)}>
                {suffix}
              </span>
            )}
          </>
        ),
      },
      props
    ),
  });
}
RollingNumber.displayName = 'RollingNumber';

export const NumberFlow = RollingNumber;
export type NumberFlowProps = RollingNumberProps;
