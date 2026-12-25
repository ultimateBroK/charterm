'use client';

import type * as ReactTypes from 'react';
import type { ClipboardEvent, DragEvent, KeyboardEvent } from 'react';
import { Menu } from '@/components/panelui/menu';
import { Textarea } from '@/components/panelui/textarea';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { usePrompt } from './context';
import { PromptTool } from './controls';
import { XIcon } from './shared';
import type {
  PromptAttachItemProps,
  PromptAttachProps,
  PromptAttachmentsProps,
  PromptFieldProps,
  PromptTextareaProps,
  RenderProp,
} from './types';
import { promptVariants } from './variants';

/** The card that holds the text, the files and the footer. Files can be dropped on it. */
export function PromptField({
  layout = 'stacked',
  className,
  onDragOver,
  onDragLeave,
  onDrop,
  render,
  ...props
}: PromptFieldProps & RenderProp<'div'>) {
  const prompt = usePrompt('Prompt.Field');
  const hasFiles = (event: DragEvent) => [...event.dataTransfer.types].includes('Files');
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps(
      {
        ref: prompt.fieldRef,
        'data-slot': 'prompt-field',
        'data-layout': layout,
        'data-status': prompt.status,
        'data-dragging': prompt.dragging ? '' : undefined,
        className: promptVariants().field({ className }),
        onDragOver: (event: ReactTypes.DragEvent<HTMLDivElement>) => {
          onDragOver?.(event);
          if (prompt.disabled || !hasFiles(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
          if (!prompt.dragging) prompt.setDragging(true);
        },
        onDragLeave: (event: ReactTypes.DragEvent<HTMLDivElement>) => {
          onDragLeave?.(event);
          // Leaving for a child of the field is not leaving the field.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) prompt.setDragging(false);
        },
        onDrop: (event: ReactTypes.DragEvent<HTMLDivElement>) => {
          onDrop?.(event);
          prompt.setDragging(false);
          if (prompt.disabled || !hasFiles(event)) return;
          event.preventDefault();
          prompt.addFiles(event.dataTransfer.files);
        },
      },
      props
    ),
  });
}
PromptField.displayName = 'Prompt.Field';

/** Where the message is written. Enter sends, Shift+Enter starts a new line, and pasted files are attached. */
export function PromptTextarea({
  className,
  minRows = 2,
  maxRows = 10,
  onKeyDown,
  onPaste,
  'aria-label': ariaLabel = 'Message',
  ...props
}: PromptTextareaProps) {
  const prompt = usePrompt('Prompt.Textarea');
  return (
    <Textarea
      id={prompt.fieldId}
      variant="ghost"
      aria-label={ariaLabel}
      minRows={minRows}
      maxRows={maxRows}
      disabled={prompt.disabled}
      value={prompt.value}
      onChange={(event) => prompt.setValue(event.target.value)}
      aria-controls={prompt.listbox?.id}
      aria-activedescendant={prompt.listbox?.active}
      onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.nativeEvent.isComposing || prompt.keyHandler.current?.(event)) return;
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        // The usual shortcut for attaching, where underlining means nothing.
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'u') {
          event.preventDefault();
          prompt.openFileDialog();
          return;
        }
        // `isComposing`: Enter that ends a composition in an input method is not a send.
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          prompt.submit();
        }
      }}
      onPaste={(event: ClipboardEvent<HTMLTextAreaElement>) => {
        onPaste?.(event);
        const files = event.clipboardData.files;
        if (event.defaultPrevented || files.length === 0) return;
        event.preventDefault();
        prompt.addFiles(files);
      }}
      className={promptVariants().textarea({ className })}
      {...props}
    />
  );
}
PromptTextarea.displayName = 'Prompt.Textarea';

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The files attached so far: images as thumbnails, anything else as a chip. Takes no room while there are none. */
export function PromptAttachments({
  className,
  'aria-label': ariaLabel = 'Attached files',
  render,
  ...props
}: PromptAttachmentsProps & RenderProp<'ul'>) {
  const prompt = usePrompt('Prompt.Attachments');
  const slots = promptVariants();
  // The hook runs even with nothing attached, so the first file does not
  // change the hook count.
  const element = useRender({
    defaultTagName: 'ul',
    render,
    props: mergeProps(
      {
        'data-slot': 'prompt-attachments',
        'aria-label': ariaLabel,
        className: slots.attachments({ className }),
        children: (
          <>
            {prompt.attachments.map(({ id, file, preview }) => (
              <li
                key={id}
                className={slots.attachment({ className: preview ? slots.attachmentImage() : slots.attachmentFile() })}
              >
                {preview ? (
                  <img src={preview} alt={file.name} className="size-full rounded-[inherit] object-cover" />
                ) : (
                  <>
                    <span aria-hidden="true" className={slots.attachmentGlyph()}>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                        <path d="M14 3v5h5" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className={slots.attachmentName()}>{file.name}</span>
                      <span className={slots.attachmentMeta()}>{formatSize(file.size)}</span>
                    </span>
                  </>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  className={slots.attachmentRemove()}
                  onClick={() => prompt.removeAttachment(id)}
                >
                  <XIcon />
                </button>
              </li>
            ))}
          </>
        ),
      },
      props
    ),
  });
  return prompt.attachments.length === 0 ? null : element;
}
PromptAttachments.displayName = 'Prompt.Attachments';

const PaperclipIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m16 6-8.41 8.59a2 2 0 0 0 2.83 2.83l8.41-8.59a4 4 0 0 0-5.66-5.66l-8.58 8.59a6 6 0 1 0 8.49 8.49L21.5 12" />
  </svg>
);

/** A tool that opens the file picker. Files can also be pasted, or dropped on the field. */
export function PromptAttach({ label = 'Attach files', onClick, children, ...props }: PromptAttachProps) {
  const prompt = usePrompt('Prompt.Attach');
  return (
    <PromptTool
      label={label}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) prompt.openFileDialog();
      }}
      {...props}
    >
      {children ?? <PaperclipIcon />}
    </PromptTool>
  );
}
PromptAttach.displayName = 'Prompt.Attach';

/** The menu item that opens the file picker. */
export function PromptAttachItem({ children = 'Add files', shortcut = '⌘U', onClick, ...props }: PromptAttachItemProps) {
  const prompt = usePrompt('Prompt.AttachItem');
  return (
    <Menu.Item
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) prompt.openFileDialog();
      }}
      {...props}
    >
      <PaperclipIcon />
      {children}
      {shortcut === null ? null : <Menu.Shortcut>{shortcut}</Menu.Shortcut>}
    </Menu.Item>
  );
}
PromptAttachItem.displayName = 'Prompt.AttachItem';
