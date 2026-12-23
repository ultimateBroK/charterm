'use client';

/**
 * Prompt — where a message to an assistant is written, with what goes with
 * it: files, a model, tools, and a button that sends it.
 *
 * ```tsx
 * <Prompt onSubmit={({ text, files }) => send(text, files)} status={status} onStop={stop}>
 *   <Prompt.Field>
 *     <Prompt.Attachments />
 *     <Prompt.Textarea placeholder="Ask anything" />
 *     <Prompt.Footer>
 *       <Prompt.Tools>
 *         <Prompt.Menu>
 *           <Prompt.AttachItem />
 *         </Prompt.Menu>
 *         <Prompt.Model items={models} defaultValue="swift" />
 *       </Prompt.Tools>
 *       <Prompt.Submit />
 *     </Prompt.Footer>
 *   </Prompt.Field>
 *   <Prompt.Status>Reading the files</Prompt.Status>
 * </Prompt>
 * ```
 *
 * ## A field in a tray
 *
 * The field is a raised card. What is said about it, rather than in it, sits
 * in bands that the card overlaps: `Prompt.Banner` above for something to do
 * first, `Prompt.Status` below for what the answer is doing, and
 * `Prompt.Context` below, inset, for where the message is going. A band opens
 * and closes with its `open` prop, folding under the card, so a band can come
 * and go without the page jumping by more than its own height.
 *
 * ## Modes
 *
 * A prompt that changes with what the app is doing names its states with
 * `mode`, and each band says which of them it belongs to with its own
 * `mode`. The bands that match open and the others fold, in one movement,
 * so the card moves once, by the difference between them. A band's own
 * `open` still wins over its mode.
 *
 * ## Sending
 *
 * Enter sends and Shift+Enter starts a new line; Enter while a character is
 * still being composed is left to the input method. `onSubmit` is handed the
 * text, trimmed, and the files, and the field is cleared. Nothing is sent
 * while it is empty or while `status` is `submitted` or `streaming`.
 *
 * ## One button, four jobs
 *
 * `Prompt.Submit` sends. While the answer is on its way it stops it instead,
 * calling `onStop`, with a ring turning round it. Given `onVoice`, it is a
 * voice button while the field is empty, and its bars move while `listening`.
 * The icons cross-fade in place, so the button never moves under the pointer.
 *
 * ## Files
 *
 * Files arrive from `Prompt.AttachItem` in the menu or `Prompt.Attach`, from
 * ⌘U or Ctrl+U in the field, from a paste, or dropped on the field.
 * `accept` and `maxFiles` decide which are taken, and `onReject` is told about
 * the rest. Images are shown as thumbnails, anything else as a chip with its
 * name and size.
 */
import { PromptAttach, PromptAttachItem, PromptAttachments, PromptField, PromptTextarea } from './attachments';
import { PromptBanner, PromptBannerAction, PromptContext, PromptContextItem, PromptHint, PromptStatus } from './bands';
import { PromptCommands } from './commands';
import { PromptRoot } from './context';
import { PromptFooter, PromptMenu, PromptModel, PromptSubmit, PromptTool, PromptTools } from './controls';
import { PromptRecorder } from './recorder';
import { PromptTask, PromptTaskApproval, PromptTasks, PromptTaskStep } from './tasks';

export const Prompt = Object.assign(PromptRoot, {
  Banner: PromptBanner,
  BannerAction: PromptBannerAction,
  Field: PromptField,
  Attachments: PromptAttachments,
  Textarea: PromptTextarea,
  Footer: PromptFooter,
  Tools: PromptTools,
  Tool: PromptTool,
  Attach: PromptAttach,
  Menu: PromptMenu,
  AttachItem: PromptAttachItem,
  Model: PromptModel,
  Submit: PromptSubmit,
  Status: PromptStatus,
  Tasks: PromptTasks,
  Task: PromptTask,
  TaskStep: PromptTaskStep,
  TaskApproval: PromptTaskApproval,
  Commands: PromptCommands,
  Recorder: PromptRecorder,
  Context: PromptContext,
  ContextItem: PromptContextItem,
  Hint: PromptHint,
});

/* By name as well, for a Server Component, which cannot dot into a client
   module. */
export {
  PromptBanner,
  PromptBannerAction,
  PromptField,
  PromptAttachments,
  PromptTextarea,
  PromptFooter,
  PromptTools,
  PromptTool,
  PromptAttach,
  PromptMenu,
  PromptAttachItem,
  PromptModel,
  PromptSubmit,
  PromptStatus,
  PromptTasks,
  PromptTask,
  PromptTaskStep,
  PromptTaskApproval,
  PromptCommands,
  PromptRecorder,
  PromptContext,
  PromptContextItem,
  PromptHint,
};

export type {
  PromptState,
  PromptMessage,
  PromptAttachment,
  PromptRejectReason,
  PromptProps,
  PromptBandMode,
  PromptBannerProps,
  PromptBannerActionProps,
  PromptStatusProps,
  PromptContextProps,
  PromptContextItemProps,
  PromptHintProps,
  PromptFieldProps,
  PromptTextareaProps,
  PromptAttachmentsProps,
  PromptFooterProps,
  PromptToolsProps,
  PromptToolProps,
  PromptAttachProps,
  PromptModelItem,
  PromptModelProps,
  PromptMenuProps,
  PromptAttachItemProps,
  PromptSubmitProps,
  PromptTaskStatus,
  PromptTasksVariant,
  PromptTasksProps,
  PromptTaskProps,
  PromptTaskStepProps,
  PromptTaskApprovalProps,
  PromptCommandItem,
  PromptCommandsProps,
  PromptRecorderProps,
} from './types';
