'use client';

/**
 * Collapsible — a disclosure panel driven by Base UI Collapsible primitives.
 *
 * ```tsx
 * <Collapsible open={open} onOpenChange={setOpen}>
 *   <Collapsible.Trigger>Details</Collapsible.Trigger>
 *   <Collapsible.Content>Hidden content</Collapsible.Content>
 * </Collapsible>
 * ```
 */
import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import { cn } from '@/lib/utils';

export interface CollapsibleProps extends BaseCollapsible.Root.Props {}

function CollapsibleRoot(props: CollapsibleProps) {
  return <BaseCollapsible.Root data-slot="collapsible" {...props} />;
}
CollapsibleRoot.displayName = 'Collapsible';

export interface CollapsibleTriggerProps extends BaseCollapsible.Trigger.Props {}

function CollapsibleTrigger(props: CollapsibleTriggerProps) {
  return <BaseCollapsible.Trigger data-slot="collapsible-trigger" {...props} />;
}
CollapsibleTrigger.displayName = 'Collapsible.Trigger';

export interface CollapsibleContentProps extends BaseCollapsible.Panel.Props {}

function CollapsibleContent({ className, ...props }: CollapsibleContentProps) {
  return (
    <BaseCollapsible.Panel
      data-slot="collapsible-content"
      className={cn(
        'overflow-hidden transform-gpu [contain:layout_style_paint] transition-[height,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]',
        'data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0',
        'motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}
CollapsibleContent.displayName = 'Collapsible.Content';

export const Collapsible = Object.assign(CollapsibleRoot, {
  Trigger: CollapsibleTrigger,
  Content: CollapsibleContent,
  Panel: CollapsibleContent,
  CollapsibleTrigger,
  CollapsibleContent,
});

export { CollapsibleTrigger, CollapsibleContent };
