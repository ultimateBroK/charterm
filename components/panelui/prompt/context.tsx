'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import type { PromptAttachment, PromptContextValue, PromptProps } from './types';
import { promptVariants } from './variants';

const PromptStore = createContext<PromptContextValue | null>(null);

export function usePrompt(part: string): PromptContextValue {
  const prompt = useContext(PromptStore);
  if (!prompt) throw new Error(`${part} must be used inside a <Prompt>.`);
  return prompt;
}

/** Whether a file is one `accept` allows: a MIME type, a `type/*` family or an extension. */
function accepts(file: File, accept: string | undefined) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  return accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith('.')) return name.endsWith(rule);
      if (rule.endsWith('/*')) return file.type.startsWith(rule.slice(0, -1));
      return file.type === rule;
    });
}

function attach(file: File): PromptAttachment {
  return {
    id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
    file,
    preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
  };
}

export function PromptRoot({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  onSubmit,
  status = 'idle',
  onStop,
  disabled = false,
  defaultFiles,
  accept,
  maxFiles,
  onReject,
  mode,
  className,
  children,
  ...props
}: PromptProps) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const value = controlledValue ?? internalValue;
  const [attachments, setAttachments] = useState<PromptAttachment[]>(() => (defaultFiles ?? []).map(attach));
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const keyHandler = useRef<PromptContextValue['keyHandler']['current']>(null);
  const [listbox, setListbox] = useState<PromptContextValue['listbox']>(null);
  const fieldId = useId();
  const busy = status === 'submitted' || status === 'streaming';
  const empty = value.trim() === '' && attachments.length === 0;

  const setValue = useCallback(
    (next: string) => {
      if (controlledValue === undefined) setInternalValue(next);
      onValueChange?.(next);
    },
    [controlledValue, onValueChange]
  );

  // Kept in a ref as well, for the cleanup on unmount, which sees only the
  // first render's state otherwise.
  const live = useRef(attachments);
  live.current = attachments;
  useEffect(
    () => () => {
      for (const attachment of live.current) if (attachment.preview) URL.revokeObjectURL(attachment.preview);
    },
    []
  );

  const addFiles = useCallback(
    (incoming: Iterable<File>) => {
      const list = [...incoming];
      const refused = list.filter((file) => !accepts(file, accept));
      const taken = list.filter((file) => accepts(file, accept));
      if (refused.length > 0) onReject?.(refused, 'accept');
      const room = maxFiles === undefined ? taken.length : Math.max(0, maxFiles - live.current.length);
      if (taken.length > room) onReject?.(taken.slice(room), 'max-files');
      const added = taken.slice(0, room).map(attach);
      if (added.length > 0) setAttachments((current) => [...current, ...added]);
    },
    [accept, maxFiles, onReject]
  );

  const removeAttachment = useCallback((id: string) => {
    setAttachments((current) => {
      const gone = current.find((attachment) => attachment.id === id);
      if (gone?.preview) URL.revokeObjectURL(gone.preview);
      return current.filter((attachment) => attachment.id !== id);
    });
  }, []);

  const openFileDialog = useCallback(() => fileInput.current?.click(), []);

  const submit = useCallback(() => {
    if (busy || disabled || empty) return;
    onSubmit?.({ text: value.trim(), files: attachments.map((attachment) => attachment.file) });
    setValue('');
    // The previews are not revoked here: the caller may still be showing the files.
    setAttachments([]);
  }, [busy, disabled, empty, onSubmit, value, attachments, setValue]);

  const stop = useCallback(() => onStop?.(), [onStop]);

  const context = useMemo<PromptContextValue>(
    () => ({
      value,
      setValue,
      attachments,
      addFiles,
      removeAttachment,
      openFileDialog,
      status,
      mode,
      busy,
      disabled,
      empty,
      submit,
      stop,
      hasStop: onStop !== undefined,
      dragging,
      setDragging,
      fieldId,
      fieldRef,
      keyHandler,
      listbox,
      setListbox,
    }),
    [
      value,
      setValue,
      attachments,
      addFiles,
      removeAttachment,
      openFileDialog,
      status,
      mode,
      busy,
      disabled,
      empty,
      submit,
      stop,
      onStop,
      dragging,
      fieldId,
      listbox,
    ]
  );

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  return (
    <PromptStore.Provider value={context}>
      <form
        data-slot="prompt"
        data-status={status}
        data-mode={mode}
        aria-busy={busy || undefined}
        className={promptVariants().root({ className })}
        onSubmit={send}
        {...props}
      >
        {children}
        <input
          ref={fileInput}
          type="file"
          multiple={maxFiles !== 1}
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            // Cleared, so choosing the same file again still counts as a change.
            event.target.value = '';
          }}
        />
      </form>
    </PromptStore.Provider>
  );
}
PromptRoot.displayName = 'Prompt';
