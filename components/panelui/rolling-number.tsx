'use client';

/**
 * RollingNumber — a number whose digits roll to their new values.
 *
 * ```tsx
 * <RollingNumber value={events} />
 * <RollingNumber value={balance} format={{ style: 'currency', currency: 'USD' }} />
 * ```
 *
 * Every digit sits in the same single-line (`1lh`) grid cell inside the clip
 * window and moves only via `transform: translateY((index - active) * 100%)`.
 * Because the active digit always rests at layout offset `0` with
 * `translateY(0%)` — rather than stacking ten `1lh` blocks in normal flow and
 * pulling them back with `translateY(calc(-digit * 1lh))` — Chromium/Blink
 * cannot introduce ±1px subpixel drift between layout-snapped siblings and
 * floating-point transforms at fractional DPR or browser zoom (e.g. 110%).
 * A hidden `0` in the same grid cell gives the column the width of a tabular
 * digit.
 *
 * The face is inherited. Forcing a monospace face makes `.` and `,` a full
 * digit wide, so a rolling number no longer lines up with the same digits
 * written beside it.
 *
 * The columns are keyed from the decimal point outwards. Going from 99 to 100
 * adds a hundreds column rather than re-labelling the two that were there, so
 * the nines roll to zeroes instead of being replaced by them.
 */
import { useMemo, type ComponentProps } from 'react';
import { tv } from 'tailwind-variants';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import type { ElementType as RenderElementType } from 'react';

/** Draws a part as another element, or composes it with a component: `render={<a href="/" />}`. */
type RenderProp<Tag extends RenderElementType> = { render?: useRender.ComponentProps<Tag>['render'] };

const rollingNumberVariants = tv({
  slots: {
    // One line box for every column. `lining-nums` keeps oldstyle figures off the baseline.
    // The typeface is inherited so punctuation keeps the width it has beside this number.
    root: 'inline-flex items-center leading-none tabular-nums lining-nums',
    column: 'inline-grid h-[1lh] shrink-0 leading-none',
    window: 'col-start-1 row-start-1 grid h-[1lh] overflow-clip leading-none',
    digit:
      'col-start-1 row-start-1 block h-[1lh] w-full text-center leading-none transition-transform ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
  },
});

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export interface RollingNumberProps extends Omit<ComponentProps<'span'>, 'children'> {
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
  duration = 600,
  className,
  render,
  ...props
}: RollingNumberProps & RenderProp<'span'>) {
  const slots = rollingNumberVariants();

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
      return { label: '—', pieces: [] as Piece[] };
    }
    const parts = formatter.formatToParts(normalizedValue);
    return { label: parts.map((part) => part.value).join(''), pieces: piecesOf(parts) };
  }, [formatter, isFiniteValue, normalizedValue]);

  return useRender({
    defaultTagName: 'span',
    render,
    props: mergeProps(
      {
        className: slots.root({ className }),
        children: !isFiniteValue ? (
          <span className="leading-none">—</span>
        ) : (
          <>
            {/* What a screen reader gets: the number, once, as it is written. */}
            <span className="sr-only">{label}</span>
            {pieces.map((piece) =>
              piece.digit === null ? (
                <span key={piece.key} aria-hidden="true" className="inline-block h-[1lh] leading-none select-none">
                  {piece.text}
                </span>
              ) : (
                <span
                  key={piece.key}
                  aria-hidden="true"
                  data-digit={piece.digit}
                  className={`${slots.column()} select-none`}
                >
                  <span className="invisible col-start-1 row-start-1 block leading-none">0</span>
                  <span className={slots.window()}>
                    {DIGITS.map((digit, index) => (
                      <span
                        key={digit}
                        className={slots.digit()}
                        style={{
                          transform: `translateY(${(index - piece.digit!) * 100}%)`,
                          transitionDuration: `${duration}ms`,
                        }}
                      >
                        {digit}
                      </span>
                    ))}
                  </span>
                </span>
              )
            )}
          </>
        ),
      },
      props
    ),
  });
}
RollingNumber.displayName = 'RollingNumber';
