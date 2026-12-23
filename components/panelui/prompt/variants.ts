import { tv } from 'tailwind-variants';

export const promptVariants = tv({
  slots: {
    root: 'isolate flex w-full flex-col',
    /*
     * A band is a grid row that goes from no height to its own, so its
     * opening can be animated without measuring it. The negative margin that
     * tucks it under the card moves with it, or the card would be pulled
     * over nothing while the band is shut.
     */
    band: 'grid transition-[grid-template-rows,margin] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
    bandClip: 'min-h-0 overflow-hidden',
    bandInner:
      'flex items-center gap-2.5 border-x border-border/75 bg-muted/85 px-3.5 text-[0.8125rem] text-muted-foreground transition-opacity duration-300 motion-reduce:transition-none sm:px-4 sm:text-sm dark:border-white/[0.08] dark:bg-[rgb(8_8_8/0.86)] [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
    bannerAction: 'ms-auto h-7 px-3 text-xs',
    // The card. It sits over the bands, so its rounded corners show the tray behind them.
    field: [
      'relative z-10 flex flex-col rounded-[1.25rem] border border-border/80 bg-card/88 text-card-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.85),0_2px_10px_-2px_rgb(15_23_42/0.06)] sm:rounded-[1.375rem]',
      'dark:border-white/[0.10] dark:bg-[rgb(8_8_8/0.80)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_12px_32px_-12px_rgb(0_0_0/0.88)]',
      'transition-[border-color,box-shadow] duration-200',
      'focus-within:border-primary/45 dark:focus-within:border-primary/45 has-[textarea:focus-visible]:shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_4px_16px_-4px_rgb(15_23_42/0.10)] dark:has-[textarea:focus-visible]:shadow-[inset_0_1px_0_rgb(255_255_255/0.10),0_14px_36px_-12px_rgb(0_0_0/0.92)]',
      'data-dragging:border-primary data-dragging:ring-4 data-dragging:ring-primary/10',
      'data-[status=error]:border-destructive/60',
      // One line: the parts sit in a row, and the text takes the room between them.
      'data-[layout=inline]:flex-row data-[layout=inline]:flex-wrap data-[layout=inline]:items-end data-[layout=inline]:gap-1.5 data-[layout=inline]:rounded-[1.75rem] data-[layout=inline]:p-2',
    ],
    textarea:
      'px-3.5 pb-1 pt-3 text-sm leading-5 sm:px-4 sm:pb-1 sm:pt-3.5 sm:text-[0.9375rem] sm:leading-6 in-data-[layout=inline]:min-w-0 in-data-[layout=inline]:flex-1 in-data-[layout=inline]:basis-40 in-data-[layout=inline]:px-1.5 in-data-[layout=inline]:py-2',
    attachments:
      'flex flex-wrap gap-2 px-3 pt-2.5 sm:pt-3 in-data-[layout=inline]:basis-full in-data-[layout=inline]:px-1 in-data-[layout=inline]:pb-1 in-data-[layout=inline]:pt-1',
    attachment: [
      'group/attachment relative flex items-center gap-2 rounded-xl border border-border/80 bg-background/85 text-xs dark:border-white/[0.09] dark:bg-white/[0.04]',
      'transition-[opacity,scale] duration-200 ease-out starting:scale-90 starting:opacity-0 motion-reduce:transition-none',
    ],
    // Not clipped, so the remove button can sit over the corner; the picture rounds itself.
    attachmentImage: 'size-14 p-0',
    attachmentFile: 'h-14 max-w-56 py-2 pe-8 ps-2',
    attachmentGlyph:
      'flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground dark:bg-white/[0.05] [&_svg]:size-4',
    attachmentName: 'block truncate font-medium text-foreground',
    attachmentMeta: 'block truncate text-muted-foreground',
    attachmentRemove: [
      'absolute -end-1.5 -top-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs outline-none',
      'opacity-0 transition-opacity group-hover/attachment:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
      'hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3',
    ],
    // Bottom-aligned: when the tools wrap, the submit button stays on their last row.
    footer: 'flex items-end justify-between gap-1.5 p-2 pt-1 sm:gap-2 sm:p-2.5 sm:pt-1.5',
    // The padding makes a row of tools as tall as the submit button, so a single row lines up with it.
    tools: 'flex min-w-0 flex-wrap items-center gap-1 py-0.5 sm:gap-1.5',
    // Switched on, a tool is drawn in the theme's info colour, so it reads as on at a glance.
    tool: [
      'h-8 border-border/75 bg-transparent text-xs shadow-none sm:h-9 sm:text-sm',
      'hover:not-disabled:bg-accent/70 hover:not-disabled:text-foreground',
      'dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-muted-foreground dark:hover:not-disabled:border-white/[0.15] dark:hover:not-disabled:bg-white/[0.07] dark:hover:not-disabled:text-foreground',
      'aria-pressed:border-[color-mix(in_oklab,var(--info)_40%,transparent)] aria-pressed:bg-[color-mix(in_oklab,var(--info)_12%,transparent)] aria-pressed:text-[var(--info)]',
      'aria-pressed:hover:not-disabled:bg-[color-mix(in_oklab,var(--info)_18%,transparent)] aria-pressed:hover:not-disabled:text-[var(--info)]',
      'dark:aria-pressed:border-[color-mix(in_oklab,var(--info)_42%,transparent)] dark:aria-pressed:bg-[color-mix(in_oklab,var(--info)_12%,transparent)] dark:aria-pressed:text-[var(--info)]',
      'dark:aria-pressed:hover:not-disabled:bg-[color-mix(in_oklab,var(--info)_18%,transparent)] dark:aria-pressed:hover:not-disabled:text-[var(--info)]',
    ],
    // The plus turns to a cross while its menu is open.
    menuTrigger:
      'size-8 border-border/75 bg-transparent shadow-none hover:not-disabled:bg-accent/70 data-popup-open:bg-accent/80 sm:size-9 dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:not-disabled:border-white/[0.15] dark:hover:not-disabled:bg-white/[0.07] dark:data-popup-open:bg-white/[0.09] [&_svg]:transition-transform [&_svg]:duration-200 data-popup-open:[&_svg]:rotate-45 motion-reduce:[&_svg]:transition-none',
    modelValue: 'flex min-w-0 items-center gap-1.5 sm:gap-2 [&_svg]:size-3.5 sm:[&_svg]:size-4',
    submit: [
      'relative size-8 shrink-0 overflow-visible rounded-full p-0 shadow-none sm:size-9',
      'disabled:opacity-40',
      'data-[mode=send]:disabled:opacity-100 data-[mode=send]:disabled:border-border/75 data-[mode=send]:disabled:bg-muted/80 data-[mode=send]:disabled:text-muted-foreground/75',
      'dark:data-[mode=send]:disabled:border-white/[0.09] dark:data-[mode=send]:disabled:bg-white/[0.06] dark:data-[mode=send]:disabled:text-white/35',
    ],
    submitIcon:
      'absolute inset-0 m-auto flex items-center justify-center transition-[opacity,scale,rotate] duration-200 ease-out motion-reduce:transition-none [&_svg]:size-4 sm:[&_svg]:size-[17px]',
    submitRing:
      'pointer-events-none absolute -inset-[3px] size-[calc(100%+6px)] text-primary transition-opacity duration-200',
    statusText:
      'min-w-0 truncate bg-[linear-gradient(90deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)] bg-[length:250%_100%] bg-clip-text text-transparent',
    statusSpinner: 'ms-auto size-4 text-muted-foreground',
    // The strip folds like a band: its tuck under the card moves with it.
    contextFold:
      'mx-4 grid transition-[grid-template-rows,margin,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
    context: [
      'relative flex items-center gap-x-4 gap-y-1 rounded-b-[1rem] border border-t-0 border-border/75 bg-muted/85 px-3.5 pb-2 pt-6.5 text-xs text-muted-foreground dark:border-white/[0.08] dark:bg-[rgb(8_8_8/0.86)]',
      'flex-wrap [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-3.5',
    ],
    contextItem: 'inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap',
    contextButton:
      'cursor-pointer rounded-md outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
    tasksHeader:
      'flex h-9 w-full cursor-pointer items-center gap-2.5 px-4 text-start outline-none transition-colors hover:text-foreground focus-visible:text-foreground',
    tasksTitle: 'min-w-0 truncate font-medium text-foreground',
    tasksCount: 'shrink-0 tabular-nums',
    tasksChevron: 'ms-auto transition-transform duration-200 motion-reduce:transition-none',
    tasksBody:
      'grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
    tasksList: [
      'relative flex flex-col overflow-y-auto overscroll-contain px-2 py-1 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]',
      // Rows fade out at the edges they scroll past, instead of being cut by them.
      '[mask-image:linear-gradient(to_bottom,transparent,black_0.75rem,black_calc(100%-0.75rem),transparent)]',
    ],
    task: 'flex flex-wrap items-start gap-x-2.5 rounded-lg px-2 py-1 text-sm',
    tasksBadge:
      'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md bg-foreground/[0.05] px-2 text-xs font-medium text-muted-foreground [&_svg]:size-3.5',
    /*
     * The timeline. Columns, measured from the row's start: the mark is
     * centred at 17px, the icon starts at 36px, and a step's text starts
     * there too, with its dot at 27px, between the two.
     */
    tlTask: [
      'relative flex flex-col text-sm',
      // The rail runs from under the mark to the top of the next one; a
      // finished task's is drawn in the accent, the rest in the border colour.
      "before:absolute before:start-[16.25px] before:top-[26px] before:-bottom-[8px] before:w-[1.5px] before:rounded-full before:bg-foreground/20 before:content-[''] last:before:hidden",
      'before:transition-colors before:duration-500 data-[status=done]:before:bg-info',
      // With its steps open, the branch carries the rail instead.
      'data-expanded:before:hidden',
    ],
    tlRow: [
      'group/tl relative z-10 flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-start outline-none',
      'transition-colors duration-150 enabled:cursor-pointer enabled:hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring/60',
      'data-current:bg-foreground/[0.04]',
    ],
    tlMark: 'relative flex size-[18px] shrink-0 items-center justify-center rounded-full bg-popover',
    tlIcon: 'flex size-5 shrink-0 items-center justify-center text-foreground/80 [&_svg]:size-4',
    tlLabel: 'min-w-0 flex-1 truncate',
    tlEnd: 'ms-auto flex shrink-0 items-center gap-2 ps-2 text-xs tabular-nums',
    tlChevron:
      'size-3.5 text-muted-foreground opacity-0 transition-[opacity,rotate] duration-200 group-hover/tl:opacity-100 group-focus-visible/tl:opacity-100 motion-reduce:transition-none',
    tlTag:
      'inline-flex h-6 items-center gap-1 rounded-md bg-warning/12 px-2 text-xs font-medium text-warning-foreground [&_svg]:size-3',
    tlStepsFold:
      'relative grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
    tlSteps: 'flex flex-col ps-[36px] pe-2 pt-0.5 pb-1',
    tlStep: 'relative flex h-7 items-center text-[0.8125rem] text-muted-foreground',
    // A step that added or removed something is set on a tint of its own,
    // green or red, reaching back under its dot.
    tlStepChange:
      "before:absolute before:inset-y-0.5 before:-start-1.5 before:-end-1.5 before:rounded-md before:content-[''] [&>*:not([aria-hidden])]:relative",
    tlStepCount: 'tabular-nums',
    tlStepDot: 'absolute -start-[12px] top-1/2 size-[7px] -translate-y-1/2 rounded-full bg-muted-foreground/55',
    tlStepCurrent:
      'absolute -start-[14.5px] top-1/2 flex size-3 -translate-y-1/2 items-center justify-center rounded-full bg-info/20 after:size-1.5 after:rounded-full after:bg-info after:content-[""]',
    tlStepMeta: 'ms-auto shrink-0 ps-3 text-xs tabular-nums text-muted-foreground/80',
    approval: 'basis-full flex flex-col gap-2 py-1 text-[0.8125rem] leading-snug text-muted-foreground',
    approvalActions: 'flex items-center justify-end gap-1',
    approvalDecline:
      'inline-flex h-7 items-center rounded-full px-3 text-[0.8125rem] font-medium text-foreground outline-none transition-colors hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring',
    approvalApprove:
      'inline-flex h-7 items-center rounded-full bg-foreground px-3.5 text-[0.8125rem] font-medium text-background shadow-xs outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring',
    taskMark: 'mt-0.5 flex size-4 shrink-0 items-center justify-center',
    // Pops in as the task finishes.
    taskDone:
      'size-4 transition-[scale,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] starting:scale-50 starting:opacity-0 motion-reduce:transition-none',
    taskPending: 'size-3.5 rounded-full border-[1.5px] border-dashed border-muted-foreground/50',
    taskError:
      'flex size-4 items-center justify-center rounded-full bg-destructive text-[0.625rem] font-bold leading-none text-white',
    commandsLabel: 'px-4 pb-1 pt-2.5 text-xs font-medium text-muted-foreground',
    commandsList:
      'flex flex-col gap-0.5 overflow-y-auto overscroll-contain px-2 pb-1.5 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]',
    command:
      'group/cmd flex cursor-pointer items-center gap-2.5 rounded-lg border border-transparent px-2.5 py-1.5 text-[0.8125rem] sm:text-sm text-foreground/80 transition-colors hover:bg-foreground/[0.04] dark:hover:bg-white/[0.05] aria-selected:border-primary/45 aria-selected:bg-primary/15 aria-selected:text-foreground aria-selected:shadow-xs [&_svg]:text-muted-foreground aria-selected:[&_svg]:text-primary',
    commandName: 'shrink-0 font-mono text-[0.8125rem] font-semibold group-aria-selected/cmd:text-primary',
    commandDescription: 'min-w-0 flex-1 truncate text-muted-foreground group-aria-selected/cmd:text-foreground/95',
    commandKeyHint:
      'ms-auto shrink-0 rounded border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary opacity-0 transition-opacity group-aria-selected/cmd:opacity-100',
    recorder: 'flex flex-col',
    recorderTranscript: 'min-h-[3.25rem] px-4 pb-1 pt-3.5 text-[0.9375rem] leading-6 text-foreground',
    recorderListening:
      'bg-[linear-gradient(90deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)] bg-[length:250%_100%] bg-clip-text text-transparent',
    recorderControls: 'flex items-center gap-1.5 p-2.5 pt-1.5',
    // Older sound fades out to the left as it scrolls away.
    recorderWave:
      'flex h-10 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_18%)]',
    recorderBar:
      'w-[3px] shrink-0 rounded-full bg-foreground transition-[height] duration-75 ease-out motion-reduce:transition-none',
    recorderTime: 'flex shrink-0 items-center gap-1.5 ps-1.5 text-xs font-medium tabular-nums text-muted-foreground',
    recorderDot: 'size-2 animate-pulse rounded-full bg-destructive motion-reduce:animate-none',
    recorderDone: 'size-10 p-0 [&_svg]:size-[18px]',
    hint: 'px-3.5 pt-2 text-[11px] sm:px-4 sm:text-xs text-muted-foreground [&_kbd]:rounded-[0.3rem] [&_kbd]:border [&_kbd]:border-border/75 [&_kbd]:bg-muted/75 [&_kbd]:px-1 [&_kbd]:py-px [&_kbd]:font-sans [&_kbd]:text-[0.6875rem] [&_kbd]:text-foreground dark:[&_kbd]:border-white/[0.10] dark:[&_kbd]:bg-white/[0.05]',
  },
  variants: {
    /** Where a band sits against the card. */
    edge: {
      top: {
        bandInner: 'rounded-t-[1.25rem] border-t pb-[calc(0.625rem+1.5rem)] pt-2.5 sm:rounded-t-[1.375rem]',
      },
      bottom: {
        bandInner: 'rounded-b-[1.25rem] border-b pb-2.5 pt-[calc(0.625rem+1.5rem)] sm:rounded-b-[1.375rem]',
      },
    },
    open: { true: { bandInner: 'opacity-100' }, false: { bandInner: 'opacity-0' } },
  },
  compoundVariants: [
    { edge: 'top', open: true, className: { band: 'mb-[-1.5rem] grid-rows-[1fr]' } },
    { edge: 'top', open: false, className: { band: 'mb-0 grid-rows-[0fr]' } },
    { edge: 'bottom', open: true, className: { band: 'mt-[-1.5rem] grid-rows-[1fr]' } },
    { edge: 'bottom', open: false, className: { band: 'mt-0 grid-rows-[0fr]' } },
  ],
});
