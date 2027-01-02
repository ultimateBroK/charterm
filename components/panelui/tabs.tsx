'use client';

/**
 * Tabs — a few views of one thing, one at a time, chosen from a row of tabs.
 *
 * ```tsx
 * <Tabs defaultValue="overview">
 *   <Tabs.List>
 *     <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
 *     <Tabs.Trigger value="activity">
 *       Activity <Tabs.Badge>12</Tabs.Badge>
 *     </Tabs.Trigger>
 *   </Tabs.List>
 *   <Tabs.Content value="overview">…</Tabs.Content>
 *   <Tabs.Content value="activity">…</Tabs.Content>
 * </Tabs>
 * ```
 *
 * ## Three weights
 *
 * `segmented` sets the tabs in a track with the chosen one raised out of it:
 * a control for switching what a panel shows. `underline` is lighter, a line
 * under the chosen tab, for the sections of a page. `pills` fills the chosen
 * tab with the primary colour, for a filter that should be seen from across
 * the screen.
 *
 * ## It moves the way the hand did
 *
 * The marker slides to the new tab. The underline stretches as it goes, its
 * leading end arriving first and the trailing end catching up, so a long jump
 * reads as one movement and not as a line teleporting. The new panel slides
 * in from the side the tab was on, so going right looks like going right.
 *
 * ## A row that does not fit scrolls
 *
 * When the tabs are wider than the space for them, the row scrolls sideways
 * and fades at the end that has more, rather than wrapping onto a second line
 * or shrinking the labels.
 */
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { createContext, useContext, useEffect, useRef, type ComponentProps } from 'react';
import { tv } from '@/lib/utils';
import { useActiveScrollIntoView, useMergedRef } from '@/hooks/use-active-scroll-into-view';
import type { ScrollAlign } from '@/lib/ui/scroll-into-view';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import type { ElementType as RenderElementType } from 'react';

/** Draws a part as another element, or composes it with a component: `render={<a href="/" />}`. */
type RenderProp<Tag extends RenderElementType> = { render?: useRender.ComponentProps<Tag>['render'] };

export type TabsVariant = 'segmented' | 'underline' | 'pills';

/** One curve for the marker and the panel, so they move as one thing. */
const EASE = 'ease-[cubic-bezier(0.3,0.7,0.1,1)]';

const tabsVariants = tv({
  slots: {
    root: 'group/tabs flex flex-col gap-4 data-[orientation=vertical]:flex-row',
    list: [
      'relative z-0 flex shrink-0 items-center',
      'data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
      // Scrolls rather than wraps, with no bar of its own; the fade says there is more.
      'data-[orientation=horizontal]:max-w-full data-[orientation=horizontal]:overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      'data-overflow-start:[--fade-start:1.25rem] data-overflow-end:[--fade-end:1.25rem]',
      '[&[data-overflow-start],&[data-overflow-end]]:[mask-image:linear-gradient(to_right,transparent,#000_var(--fade-start,0px),#000_calc(100%-var(--fade-end,0px)),transparent)]',
    ],
    trigger: [
      'relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap text-sm font-medium outline-none select-none',
      'text-muted-foreground transition-colors duration-200 hover:text-foreground data-active:text-foreground',
      'data-disabled:pointer-events-none data-disabled:opacity-50',
      'focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset',
      '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
      'group-data-[orientation=vertical]/tabs:justify-start',
    ],
    indicator: 'absolute -z-10',
    badge: [
      'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums',
      'bg-foreground/[0.07] text-muted-foreground transition-colors duration-200',
      'in-data-active:bg-foreground/10 in-data-active:text-foreground',
    ],
    content: [
      'min-w-0 flex-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
      // The new panel arrives from the side its tab was on. The old one goes at once.
      `transition-[opacity,translate] duration-300 ${EASE} motion-reduce:transition-none`,
      'data-starting-style:opacity-0',
      'data-[activation-direction=right]:data-starting-style:translate-x-3 data-[activation-direction=left]:data-starting-style:-translate-x-3',
      'data-[activation-direction=down]:data-starting-style:translate-y-2 data-[activation-direction=up]:data-starting-style:-translate-y-2',
      'data-ending-style:hidden',
    ],
  },
  variants: {
    variant: {
      segmented: {
        list: 'w-fit gap-0.5 rounded-full border border-border/75 bg-muted/65 p-1 dark:bg-black dark:border-white/[0.12]',
        trigger: 'h-8 rounded-full px-3 data-active:text-(--tab-active-fg) data-active:font-semibold data-active:[&_svg]:text-(--tab-active-fg)',
        indicator: [
          'top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-full',
          'bg-(--tab-active-bg) ring-1 ring-inset ring-(--tab-active-ring)',
          `transition-[left,top,width,height] duration-250 ${EASE} motion-reduce:transition-none`,
        ],
      },
      underline: {
        list: 'w-fit gap-1 p-0.5 data-[orientation=horizontal]:max-w-full',
        trigger: [
          'h-8 rounded-full px-3 hover:bg-muted/70',
          'group-data-[orientation=vertical]/tabs:h-8 group-data-[orientation=vertical]/tabs:pe-4',
          'data-active:text-(--tab-active-fg) data-active:font-semibold data-active:[&_svg]:text-(--tab-active-fg) data-active:hover:bg-transparent',
        ],
        indicator: [
          'top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-full',
          'bg-(--tab-active-bg) ring-1 ring-inset ring-(--tab-active-ring)',
          `transition-[left,top,width,height] duration-250 ${EASE} motion-reduce:transition-none`,
        ],
      },
      pills: {
        list: 'w-fit gap-1 p-0.5',
        trigger:
          'h-8 rounded-full px-3.5 hover:bg-muted/70 data-active:text-(--tab-active-fg) data-active:font-semibold data-active:[&_svg]:text-(--tab-active-fg) data-active:hover:bg-transparent',
        badge: 'in-data-active:bg-foreground/15 in-data-active:text-(--tab-active-fg)',
        indicator: [
          'top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-full bg-(--tab-active-bg) ring-1 ring-inset ring-(--tab-active-ring)',
          `transition-[left,top,width,height] duration-250 ${EASE} motion-reduce:transition-none`,
        ],
      },
    },
  },
  compoundVariants: [
    // A vertical segmented list is a column of full-width rows.
    { variant: 'segmented', className: { list: 'data-[orientation=vertical]:w-48' } },
    { variant: 'pills', className: { list: 'data-[orientation=vertical]:w-48' } },
  ],
  defaultVariants: { variant: 'segmented' },
});

export interface TabsProps extends Omit<BaseTabs.Root.Props, 'className'> {
  /** How the tabs are drawn. Default `segmented`. */
  variant?: TabsVariant;
  className?: string;
}

/**
 * Holds which tab is chosen: `defaultValue`, or `value` with `onValueChange`.
 * `orientation="vertical"` puts the tabs in a column beside the content.
 */
function TabsRoot({ variant = 'segmented', className, ...props }: TabsProps) {
  return (
    <VariantContext.Provider value={variant}>
      <BaseTabs.Root
        data-slot="tabs"
        data-variant={variant}
        className={tabsVariants({ variant }).root({ className })}
        {...props}
      />
    </VariantContext.Provider>
  );
}
TabsRoot.displayName = 'Tabs';

const VariantContext = createContext<TabsVariant>('segmented');

export interface TabsListProps extends Omit<BaseTabs.List.Props, 'className'> {
  className?: string;
  /** Auto-scroll active or focused tabs into view when the list overflows. Default `true`. */
  autoScrollActive?: boolean;
  /** Alignment mode when auto-scrolling the active tab. Default `'center'`. */
  scrollAlign?: ScrollAlign;
}

/** The row of tabs, with the marker under the chosen one. */
function TabsList({
  className,
  children,
  autoScrollActive = true,
  scrollAlign = 'center',
  ref: forwardedRef,
  ...props
}: TabsListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const slots = tabsVariants({ variant: useContext(VariantContext) });
  const setListRef = useMergedRef(ref, forwardedRef);

  useActiveScrollIntoView(ref, {
    enabled: autoScrollActive,
    activeSelector: '[data-active], [aria-selected="true"]',
    axis: 'auto',
    align: scrollAlign,
    edgePadding: 48,
  });

  // Marks the ends that have more to scroll to, for the fade.
  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const read = () => {
      const start = list.scrollLeft > 2;
      const end = list.scrollLeft + list.clientWidth < list.scrollWidth - 2;
      list.toggleAttribute('data-overflow-start', start);
      list.toggleAttribute('data-overflow-end', end);
    };
    read();
    list.addEventListener('scroll', read, { passive: true });
    const observer = new ResizeObserver(read);
    observer.observe(list);
    return () => {
      list.removeEventListener('scroll', read);
      observer.disconnect();
    };
  }, []);

  return (
    <BaseTabs.List ref={setListRef} data-slot="tabs-list" className={slots.list({ className })} {...props}>
      {children}
      <BaseTabs.Indicator data-slot="tabs-indicator" className={slots.indicator()} renderBeforeHydration />
    </BaseTabs.List>
  );
}
TabsList.displayName = 'Tabs.List';

export interface TabsTriggerProps extends Omit<BaseTabs.Tab.Props, 'className'> {
  className?: string;
}

/**
 * One tab. Its `value` names the `Tabs.Content` it shows. An icon and a
 * `Tabs.Badge` can sit beside its label.
 */
function TabsTrigger({ className, ...props }: TabsTriggerProps) {
  const slots = tabsVariants({ variant: useContext(VariantContext) });
  return <BaseTabs.Tab data-slot="tabs-trigger" className={slots.trigger({ className })} {...props} />;
}
TabsTrigger.displayName = 'Tabs.Trigger';

export interface TabsBadgeProps extends ComponentProps<'span'> {}

/** A count beside a tab's label: unread, open, waiting. */
function TabsBadge({ className, render, ...props }: TabsBadgeProps & RenderProp<'span'>) {
  const slots = tabsVariants({ variant: useContext(VariantContext) });
  return useRender({
    defaultTagName: 'span',
    render,
    props: mergeProps({ 'data-slot': 'tabs-badge', className: slots.badge({ className }) }, props),
  });
}
TabsBadge.displayName = 'Tabs.Badge';

export interface TabsContentProps extends Omit<BaseTabs.Panel.Props, 'className'> {
  className?: string;
}

/** What one tab shows. Only the chosen one is in the page unless `keepMounted` is set. */
function TabsContent({ className, ...props }: TabsContentProps) {
  return <BaseTabs.Panel data-slot="tabs-content" className={tabsVariants().content({ className })} {...props} />;
}
TabsContent.displayName = 'Tabs.Content';

export const Tabs = Object.assign(TabsRoot, {
  List: TabsList,
  Trigger: TabsTrigger,
  Badge: TabsBadge,
  Content: TabsContent,
});

export { TabsList, TabsTrigger, TabsBadge, TabsContent };
