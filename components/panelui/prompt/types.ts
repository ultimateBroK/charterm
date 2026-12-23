import type {
  ComponentProps,
  ElementType as RenderElementType,
  KeyboardEvent,
  ReactNode,
  RefObject,
} from 'react';
import type { useRender } from '@base-ui/react/use-render';
import type { ButtonProps } from '@/components/panelui/button';
import type { MenuContentProps, MenuItemProps } from '@/components/panelui/menu';
import type { TextareaProps } from '@/components/panelui/textarea';

/** Draws a part as another element, or composes it with a component: `render={<a href="/" />}`. */
export type RenderProp<Tag extends RenderElementType> = { render?: useRender.ComponentProps<Tag>['render'] };

export type PromptState = 'idle' | 'submitted' | 'streaming' | 'error';

export interface PromptMessage {
  /** What was written, trimmed. */
  text: string;
  /** The files that were attached, in the order they were added. */
  files: File[];
}

export interface PromptAttachment {
  id: string;
  file: File;
  /** An object URL for an image, to show it by. */
  preview?: string;
}

export type PromptRejectReason = 'accept' | 'max-files';

export interface PromptContextValue {
  value: string;
  setValue(value: string): void;
  attachments: PromptAttachment[];
  addFiles(files: Iterable<File>): void;
  removeAttachment(id: string): void;
  openFileDialog(): void;
  status: PromptState;
  /** The state the developer has put the prompt in, which bands open by. */
  mode?: string;
  busy: boolean;
  disabled: boolean;
  empty: boolean;
  submit(): void;
  stop(): void;
  hasStop: boolean;
  dragging: boolean;
  setDragging(dragging: boolean): void;
  fieldId: string;
  /** The field's card, for a menu that spans it. */
  fieldRef: RefObject<HTMLDivElement | null>;
  /** A part that wants the field's keys first, such as the command list. Returns true when it used the key. */
  keyHandler: { current: ((event: KeyboardEvent<HTMLTextAreaElement>) => boolean) | null };
  /** What the field should point a screen reader at while the command list is open. */
  listbox: { id: string; active?: string } | null;
  setListbox(listbox: { id: string; active?: string } | null): void;
}

export interface PromptProps extends Omit<ComponentProps<'form'>, 'onSubmit' | 'defaultValue'> {
  /** What is written in the field, when the caller holds it. */
  value?: string;
  /** What the field starts with, when the caller does not hold it. */
  defaultValue?: string;
  /** Called with what is written, each time it changes, and with `''` when it is sent. */
  onValueChange?: (value: string) => void;
  /** Called with the text and the files when the message is sent. */
  onSubmit?: (message: PromptMessage) => void;
  /**
   * Where the answer is. `submitted` and `streaming` stop the field being
   * sent and turn the submit button into a stop button; `error` marks the
   * field. Default `idle`.
   */
  status?: PromptState;
  /** Called when the stop button is pressed. Without it, the button cannot be pressed while busy. */
  onStop?: () => void;
  /** Turns the whole prompt off. */
  disabled?: boolean;
  /** Files attached to begin with, such as those of a message being edited and sent again. */
  defaultFiles?: File[];
  /** Which files can be attached, as for `<input type="file">`: `image/*,.pdf`. Default any. */
  accept?: string;
  /** How many files can be attached at once. Default no limit. */
  maxFiles?: number;
  /** Called with the files that were not taken, and why. */
  onReject?: (files: File[], reason: PromptRejectReason) => void;
  /**
   * The state the prompt is in, named by you: `"connect"`, `"tasks"`,
   * `"writing"`. Each band given a `mode` of its own opens while this
   * matches it and folds away otherwise.
   */
  mode?: string;
}

/** A band's `mode`: the prompt mode, or modes, it is open in. */
export type PromptBandMode = string | string[];

export interface PromptBannerProps extends ComponentProps<'div'> {
  /** Whether it is shown. It folds under the field when it is not. Default: shown, or with `mode`, while the prompt is in that mode. */
  open?: boolean;
  /** The prompt modes it is shown in. It folds away in any other. */
  mode?: PromptBandMode;
}

export interface PromptBannerActionProps extends ButtonProps {}

export interface PromptStatusProps extends ComponentProps<'div'> {
  /** Whether it is shown. Default: while `status` is `submitted` or `streaming`, or with `mode`, while the prompt is in that mode. */
  open?: boolean;
  /** The prompt modes it is shown in. It folds away in any other. */
  mode?: PromptBandMode;
  /** Something before the words: the model's mark, a tool's icon. */
  icon?: ReactNode;
  /** Whether a spinner turns at its end. Default `true`. */
  spinner?: boolean;
}

export interface PromptContextProps extends ComponentProps<'div'> {
  /** Whether it is shown. It folds under the field when it is not. Default: shown, or with `mode`, while the prompt is in that mode. */
  open?: boolean;
  /** The prompt modes it is shown in. It folds away in any other. */
  mode?: PromptBandMode;
}

export interface PromptContextItemProps extends ComponentProps<'span'> {
  /** Called when it is pressed. Passing this makes the item a button. */
  onSelect?: () => void;
}

export interface PromptHintProps extends ComponentProps<'p'> {}

export interface PromptFieldProps extends ComponentProps<'div'> {
  /**
   * `stacked` puts the text above a footer. `inline` puts every part in one
   * row, the text between them, for a one-line composer; the row wraps as
   * the text grows. Default `stacked`.
   */
  layout?: 'stacked' | 'inline';
}

export interface PromptTextareaProps extends Omit<TextareaProps, 'value' | 'defaultValue' | 'onChange' | 'variant'> {}

export interface PromptAttachmentsProps extends ComponentProps<'ul'> {}

export interface PromptFooterProps extends ComponentProps<'div'> {}

export interface PromptToolsProps extends ComponentProps<'div'> {}

export interface PromptToolProps extends Omit<ButtonProps, 'aria-pressed'> {
  /** What it does, for a screen reader and for the tooltip. Shown beside the icon with `showLabel`. */
  label: string;
  /** Whether it is switched on, for a tool that stays on. Leave it out for one that acts once. */
  pressed?: boolean;
  /** Called with the new state when a tool with `pressed` is pressed. */
  onPressedChange?: (pressed: boolean) => void;
  /** Writes the label beside the icon. */
  showLabel?: boolean;
  /** Optional classes applied to the visible label span (e.g. responsive hiding on narrow viewports). */
  labelClassName?: string;
}

export interface PromptAttachProps extends Omit<PromptToolProps, 'label' | 'pressed' | 'onPressedChange'> {
  /** Default `Attach files`. */
  label?: string;
}

export interface PromptModelItem {
  value: string;
  label: string;
  /** Shown before the label, in the list and on the button once chosen. */
  icon?: ReactNode;
  /** A second line in the list. */
  description?: ReactNode;
}

export interface PromptModelProps {
  /** The models to choose from. */
  items: readonly PromptModelItem[];
  /** The chosen model, when the caller holds it. */
  value?: string;
  /** The model chosen to begin with, when the caller does not hold it. */
  defaultValue?: string;
  /** Called with the model's `value` when another is chosen. */
  onValueChange?: (value: string) => void;
  /** `pill` has an edge, like the tools beside it. `ghost` has none until hovered. Default `pill`. */
  variant?: 'pill' | 'ghost';
  /** What a screen reader calls the button. Default `Model`. */
  label?: string;
  className?: string;
}

export interface PromptMenuProps extends Omit<MenuContentProps, 'children'> {
  /** What a screen reader and the tooltip call the button. Default `Add`. */
  label?: string;
  /** Replaces the plus on the button. */
  icon?: ReactNode;
  /** The menu: `Prompt.AttachItem`, and any `Menu` items, check items and submenus. */
  children?: ReactNode;
  /** `field` opens the menu as wide as the field, lined up with it, for items with descriptions. Default `auto`. */
  width?: 'auto' | 'field';
}

export interface PromptAttachItemProps extends Omit<MenuItemProps, 'children'> {
  /** Default `Add files`. */
  children?: ReactNode;
  /** The keys shown at its end. Default `⌘U`; pass `null` for none. ⌘U and Ctrl+U in the field open the picker. */
  shortcut?: ReactNode;
}

export interface PromptSubmitProps extends Omit<ButtonProps, 'type' | 'children'> {
  /** Makes the button a voice button while the field is empty. Called when it is pressed. */
  onVoice?: () => void;
  /** Whether voice is being heard. The bars move while it is. */
  listening?: boolean;
  /** What a screen reader calls the button while it sends. Default `Send`. */
  sendLabel?: string;
  /** While it stops the answer. Default `Stop`. */
  stopLabel?: string;
  /** While it starts voice. Default `Speak`. */
  voiceLabel?: string;
}

export type PromptTaskStatus = 'pending' | 'active' | 'waiting' | 'done' | 'error';

/** How `Prompt.Tasks` draws its list. */
export type PromptTasksVariant = 'compact' | 'timeline';

export interface PromptTasksProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** Whether the band is shown. It folds under the field when it is not. Default: shown, or with `mode`, while the prompt is in that mode. */
  open?: boolean;
  /** The prompt modes it is shown in. It folds away in any other. */
  mode?: PromptBandMode;
  /** What the agent is doing, on the band's one line: "Preparing the release". */
  title: ReactNode;
  /** Whether the list is open under the title, when the caller holds it. */
  expanded?: boolean;
  /** Whether the list starts open, when the caller does not hold it. Default `false`. */
  defaultExpanded?: boolean;
  /** Called when the title is pressed to open or close the list. */
  onExpandedChange?: (expanded: boolean) => void;
  /** How tall the list grows before it scrolls, as a CSS length. Default `10rem`, or `20rem` for `timeline`. */
  maxHeight?: string;
  /**
   * `compact` is a list of lines. `timeline` joins the tasks with a rail, gives
   * each an icon and a reading at its end, and opens the one in progress into
   * its steps. Default `compact`.
   */
  variant?: PromptTasksVariant;
  /** A small label beside the count, such as which agent is running: "Release bot". */
  badge?: ReactNode;
  /** The model the agent runs on, written in the badge after its name: "Opus 5.5". */
  model?: ReactNode;
}

export interface PromptTaskProps extends ComponentProps<'li'> {
  /**
   * `pending`, `active` (its words are lit while it runs), `waiting` (it needs
   * someone before it can go on), `done` (a check) or `error`. Default `pending`.
   */
  status?: PromptTaskStatus;
  /** For `timeline`: a glyph for what the task works in, such as the app or the file type. */
  icon?: ReactNode;
  /** For `timeline`: the reading at the row's end while it runs or waits: "Editing", "Needs you". */
  state?: ReactNode;
  /** For `timeline`: the time at the row's end, such as how long it has taken: "34s". */
  meta?: ReactNode;
  /** For `timeline`: a flag on a task still to come, such as "Approval" for one that will stop for an answer. */
  tag?: ReactNode;
  /**
   * For `timeline`: whether its steps are shown, when the caller holds it.
   * Uncontrolled, they are shown while the task runs or waits, and a finished
   * task opens and closes when its row is pressed.
   */
  expanded?: boolean;
  /** Called when the row is pressed to show or hide its steps. */
  onExpandedChange?: (expanded: boolean) => void;
}

export interface PromptTaskStepProps extends ComponentProps<'li'> {
  /** `done` greys it; `active` marks it as the step the task is on. Default `done`. */
  status?: 'done' | 'active';
  /** What the step did to the work: `added` sets it on green, `removed` on red. */
  change?: 'added' | 'removed';
  /** Lines added, written green at its end: `18` becomes "+18". */
  added?: number;
  /** Lines removed, written red at its end: `3` becomes "−3". */
  removed?: number;
  /** A short reading at its end: a file and line, a diff count, a test tally. */
  meta?: ReactNode;
}

export interface PromptTaskApprovalProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** What will happen if it is approved: "Open a pull request against main with 3 files". */
  children: ReactNode;
  /** Called when Approve is pressed. */
  onApprove?: () => void;
  /** Called when Decline is pressed. */
  onDecline?: () => void;
  /** The approving button's label. Default "Approve". */
  approveLabel?: ReactNode;
  /** The declining button's label. Default "Decline". */
  declineLabel?: ReactNode;
}

export interface PromptCommandItem {
  /** What is typed after the trigger to reach it: `summarise` for `/summarise`. */
  value: string;
  /** Its name in the list. Default the trigger and the value. */
  label?: ReactNode;
  /** What it does, after the name. */
  description?: ReactNode;
  /** Optional extra aliases / keywords matched while filtering. */
  keywords?: readonly string[];
  icon?: ReactNode;
}

export interface PromptCommandsProps {
  /** The commands. */
  items: readonly PromptCommandItem[];
  /** The character that opens the list when the field starts with it. Default `/`. */
  trigger?: string;
  /**
   * Called with the command chosen. With it, the field is cleared and the
   * command is yours to show; without it, the command is written into the field.
   */
  onSelect?: (item: PromptCommandItem) => void;
  /** The heading over the list. Default `Commands`. */
  label?: ReactNode;
  /** How tall the list grows before it scrolls, as a CSS length. Default `12rem`. */
  maxHeight?: string;
}

export interface PromptRecorderProps extends ComponentProps<'div'> {
  /** What has been heard so far, written in as it arrives. */
  transcript?: ReactNode;
  /** Shown, lit by a moving sweep, until there is a transcript. Default `Listening…`. */
  placeholder?: ReactNode;
  /** Called when the cross is pressed, to throw the recording away. */
  onCancel?: () => void;
  /** Called when the check is pressed, to keep it. */
  onDone?: () => void;
  /**
   * How loud the input is now, from 0 to 1, to draw from a real microphone.
   * Without it the wave moves on its own, as a sign that it is listening.
   */
  level?: number;
  /** What a screen reader calls the cross. Default `Cancel recording`. */
  cancelLabel?: string;
  /** And the check. Default `Finish recording`. */
  doneLabel?: string;
}
