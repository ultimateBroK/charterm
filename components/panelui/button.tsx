/**
 * Button — something to press, in the weight its action deserves.
 *
 * ```tsx
 * <Button>Save</Button>
 * <Button variant="outline" size="sm">Cancel</Button>
 * <Button variant="ghost" size="icon" aria-label="Close"><XIcon /></Button>
 * <Button loading>Saving</Button>
 * ```
 *
 * ## Weight
 *
 * `default` is the one action a view is for, and there should be one of it.
 * `secondary` and `outline` are the actions beside it, `ghost` the ones that
 * should not draw the eye until they are looked for, and `destructive` the
 * one that cannot be taken back.
 *
 * ## Loading
 *
 * `loading` sets a spinner over the label and stops presses. The label stays
 * in place, hidden, so the width does not change: a button that resizes as it
 * is pressed moves whatever sits beside it.
 *
 * ## A link that looks like a button
 *
 * An action that goes to another page is a link, whatever it looks like, so
 * that it opens in a new tab and reads as a link to a screen reader. Pass the
 * link as `render` and the button's look and behaviour are put on it:
 * `<Button render={<a href="/" />}>Home</Button>`. The button is the headless
 * button primitive underneath, so keyboard handling, `disabled` and focus work
 * the same whatever it is drawn as.
 */
import { Button as BaseButton } from '@base-ui/react/button';
import { isValidElement, type ComponentProps, type ReactElement } from 'react';
import type { VariantProps } from 'tailwind-variants';
import { tv } from '@/lib/utils';
import { Spinner as DitherSpinner } from '@/components/panelui/spinner';

export const buttonVariants = tv({
  base: [
    'relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap font-medium outline-none',
    'transition-[background-color,color,border-color] duration-150 motion-reduce:transition-none',
    'focus-visible:ring-[3px] focus-visible:ring-ring/40',
    'disabled:cursor-default disabled:opacity-50 aria-busy:cursor-progress',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  ],
  variants: {
    variant: {
      default:
        'border border-foreground/20 bg-foreground/92 text-background backdrop-blur-md shadow-[0_2px_8px_rgb(0_0_0/0.12)] hover:not-disabled:bg-foreground hover:not-disabled:border-foreground/30 dark:border-white/[0.28] dark:bg-white/[0.90] dark:text-black dark:shadow-[0_2px_10px_rgb(0_0_0/0.40)] dark:hover:not-disabled:bg-white dark:hover:not-disabled:border-white/[0.42]',
      secondary:
        'border border-foreground/[0.14] bg-foreground/[0.05] text-foreground backdrop-blur-md shadow-none hover:not-disabled:bg-foreground/[0.09] hover:not-disabled:border-foreground/[0.22] dark:bg-white/[0.07] dark:border-white/[0.16] dark:text-foreground dark:shadow-none dark:hover:not-disabled:bg-white/[0.13] dark:hover:not-disabled:border-white/[0.24]',
      outline:
        'border border-foreground/[0.16] bg-card/70 text-foreground backdrop-blur-md shadow-none hover:not-disabled:bg-foreground/[0.06] hover:not-disabled:text-foreground hover:not-disabled:border-foreground/[0.24] dark:bg-white/[0.05] dark:border-white/[0.17] dark:text-foreground dark:shadow-none dark:hover:not-disabled:bg-white/[0.11] dark:hover:not-disabled:border-white/[0.25]',
      ghost:
        'text-foreground/85 hover:not-disabled:bg-foreground/[0.06] hover:not-disabled:text-foreground dark:hover:not-disabled:bg-white/[0.08] dark:hover:not-disabled:text-foreground',
      destructive:
        'border border-destructive/40 bg-destructive/88 text-destructive-foreground backdrop-blur-md shadow-[var(--btn-frosted-shadow)] hover:not-disabled:bg-destructive focus-visible:ring-destructive/40',
      link: 'text-foreground underline-offset-4 hover:underline',
    },
    size: {
      xs: 'h-7 rounded-md px-2.5 text-xs [&_svg:not([class*=size-])]:size-3.5',
      sm: 'h-8 rounded-md px-3 text-[0.8125rem]',
      md: 'h-9 rounded-lg px-4 text-sm',
      lg: 'h-11 rounded-xl px-5 text-[0.9375rem]',
      'icon-xs': 'size-7 rounded-md [&_svg:not([class*=size-])]:size-3.5',
      'icon-sm': 'size-8 rounded-md',
      icon: 'size-9 rounded-lg',
      'icon-lg': 'size-11 rounded-xl [&_svg:not([class*=size-])]:size-5',
    },
    /** `pill` rounds the ends fully, whatever the size. */
    shape: {
      default: '',
      pill: 'rounded-full',
    },
    /** Stretches the button to fill its container width. */
    fullWidth: {
      true: 'w-full',
      false: '',
    },
  },
  defaultVariants: { variant: 'default', size: 'md', shape: 'default', fullWidth: false },
});

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>;
export type ButtonShape = NonNullable<VariantProps<typeof buttonVariants>['shape']>;

export interface ButtonProps extends ComponentProps<'button'> {
  /** How much the button asks to be pressed. Default `default`. */
  variant?: ButtonVariant;
  /** Its height and padding. The `icon` sizes are square, for a button that holds only an icon. Default `md`. */
  size?: ButtonSize;
  /** `pill` rounds the ends fully. Default `default`. */
  shape?: ButtonShape;
  /** Stretches the button to fill its container width. */
  fullWidth?: boolean;
  /** Shows a spinner over the label, sets `aria-busy` and stops presses, keeping the width. */
  loading?: boolean;
  /**
   * An element to draw the button as, such as `<a href="/" />` or a router's
   * link, or a function of the props and state that returns one. It takes the
   * button's classes, children, ref and event handlers. A link stays a link: it
   * is not given `type`, and Space does not press it.
   */
  render?: BaseButton.Props['render'];
  /**
   * Whether `render` draws a native `<button>`. Set automatically for an
   * element; pass it when `render` is a function that returns something else.
   */
  nativeButton?: boolean;
}

function Spinner({ size }: { size?: ButtonSize }) {
  const sizeClass =
    size === 'xs' || size === 'icon-xs'
      ? 'size-3.5'
      : size === 'icon-lg'
        ? 'size-5'
        : 'size-4';
  return (
    <DitherSpinner
      variant="dither"
      data-slot="button-spinner"
      aria-hidden="true"
      role={undefined}
      className={`absolute inset-0 m-auto ${sizeClass}`}
    />
  );
}

/** A button. Every attribute of `<button>` passes through. */
function ButtonRoot({
  variant,
  size,
  shape,
  fullWidth,
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  render,
  nativeButton,
  ...props
}: ButtonProps) {
  // An element to render tells whether it is a native button; a function cannot, so it says.
  const native = nativeButton ?? (render === undefined || (isValidElement(render) && render.type === 'button'));
  return (
    <BaseButton
      type={native ? type : undefined}
      data-slot="button"
      data-variant={variant ?? 'default'}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      focusableWhenDisabled={loading}
      nativeButton={native}
      render={render as ReactElement | undefined}
      className={buttonVariants({ variant, size, shape, fullWidth, className })}
      {...(props as Omit<BaseButton.Props, 'className'>)}
    >
      {loading ? <Spinner size={size} /> : null}
      {/* `contents`, so the label still lays out in the button's own row. */}
      <span className={loading ? 'invisible contents' : 'contents'}>{children}</span>
    </BaseButton>
  );
}
ButtonRoot.displayName = 'Button';

export const Button = ButtonRoot;
