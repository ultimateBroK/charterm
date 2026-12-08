'use client';

/**
 * Popover — a floating panel anchored to a trigger, opened on press or hover.
 *
 * ```tsx
 * <Popover>
 *   <Popover.Trigger render={<Button variant="outline" />}>Filters</Popover.Trigger>
 *   <Popover.Content align="end">
 *     <Popover.Header>
 *       <Popover.Title>Display options</Popover.Title>
 *       <Popover.Description>Toggle chart overlays.</Popover.Description>
 *     </Popover.Header>
 *   </Popover.Content>
 * </Popover>
 * ```
 */
import { Popover as BasePopover } from '@base-ui/react/popover';
import type { ComponentProps } from 'react';
import { FROSTED_POPOVER_SURFACE } from '@/components/panelui/frosted-surface';
import { cn, tv } from '@/lib/utils';

const popoverVariants = tv({
  slots: {
    positioner: 'z-[100] outline-none',
    popup: [
      `w-72 max-h-(--available-height) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-2xl p-4 outline-none transform-gpu ${FROSTED_POPOVER_SURFACE}`,
      'transition-[opacity,scale] duration-150 ease-out data-starting-style:will-change-[transform,opacity] data-ending-style:will-change-[transform,opacity]',
      'data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0',
      'motion-reduce:transition-none',
    ],
    header: 'flex flex-col gap-1 text-sm',
    title: 'font-medium',
    description: 'text-muted-foreground',
  },
});

export interface PopoverProps extends BasePopover.Root.Props {}

/** Holds whether the popover is open. Supports controlled, uncontrolled, and modal modes. */
function PopoverRoot(props: PopoverProps) {
  return <BasePopover.Root {...props} />;
}
PopoverRoot.displayName = 'Popover';

export interface PopoverTriggerProps extends BasePopover.Trigger.Props {}

/** Opens the popover on press, or on hover when `openOnHover` is set. */
function PopoverTrigger(props: PopoverTriggerProps) {
  return <BasePopover.Trigger data-slot="popover-trigger" {...props} />;
}
PopoverTrigger.displayName = 'Popover.Trigger';

export interface PopoverContentProps
  extends BasePopover.Popup.Props,
    Pick<
      BasePopover.Positioner.Props,
      'side' | 'align' | 'sideOffset' | 'alignOffset' | 'collisionPadding' | 'anchor'
    > {
  container?: BasePopover.Portal.Props['container'];
  className?: string;
}

/** Floating surface positioned against the trigger, automatically flipping when constrained. */
function PopoverContent({
  side = 'bottom',
  align = 'center',
  sideOffset = 6,
  alignOffset,
  collisionPadding = 8,
  anchor,
  container,
  className,
  ...props
}: PopoverContentProps) {
  const slots = popoverVariants();
  return (
    <BasePopover.Portal container={container}>
      <BasePopover.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        anchor={anchor}
        className={slots.positioner()}
      >
        <BasePopover.Popup
          data-slot="popover-content"
          className={cn(slots.popup(), className)}
          {...props}
        />
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}
PopoverContent.displayName = 'Popover.Content';

function PopoverHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="popover-header"
      className={cn(popoverVariants().header(), className)}
      {...props}
    />
  );
}
PopoverHeader.displayName = 'Popover.Header';

function PopoverTitle({ className, ...props }: ComponentProps<typeof BasePopover.Title>) {
  return (
    <BasePopover.Title
      data-slot="popover-title"
      className={cn(popoverVariants().title(), className)}
      {...props}
    />
  );
}
PopoverTitle.displayName = 'Popover.Title';

function PopoverDescription({
  className,
  ...props
}: ComponentProps<typeof BasePopover.Description>) {
  return (
    <BasePopover.Description
      data-slot="popover-description"
      className={cn(popoverVariants().description(), className)}
      {...props}
    />
  );
}
PopoverDescription.displayName = 'Popover.Description';

function PopoverClose(props: BasePopover.Close.Props) {
  return <BasePopover.Close data-slot="popover-close" {...props} />;
}
PopoverClose.displayName = 'Popover.Close';

export const Popover = Object.assign(PopoverRoot, {
  Trigger: PopoverTrigger,
  Content: PopoverContent,
  Header: PopoverHeader,
  Title: PopoverTitle,
  Description: PopoverDescription,
  Close: PopoverClose,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
  PopoverClose,
});

export {
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverDescription,
  PopoverClose,
};
