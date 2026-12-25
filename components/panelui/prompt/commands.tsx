'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Band } from './bands';
import { usePrompt } from './context';
import type { PromptCommandItem, PromptCommandsProps } from './types';
import { promptVariants } from './variants';

/**
 * A band above the field listing commands while the text is a trigger and a
 * word, `/sum`. The arrow keys move through it, Enter or Tab chooses, Escape
 * puts it away.
 */
export function PromptCommands({
  items,
  trigger = '/',
  onSelect,
  label = 'Commands',
  maxHeight = '12rem',
}: PromptCommandsProps) {
  const prompt = usePrompt('Prompt.Commands');
  const slots = promptVariants();
  const listId = useId();
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  const query =
    prompt.value.startsWith(trigger) && !/\s/.test(prompt.value)
      ? prompt.value.slice(trigger.length).toLowerCase()
      : null;
  const matches =
    query === null
      ? []
      : items
          .filter(
            (item) =>
              item.value.toLowerCase().includes(query) ||
              String(item.label ?? '')
                .toLowerCase()
                .includes(query) ||
              Boolean(
                item.keywords?.some((kw) =>
                  kw.replace(/^\//, '').toLowerCase().includes(query)
                )
              )
          )
          // Those whose name starts with what was typed come first.
          .sort(
            (a, b) =>
              Number(!a.value.toLowerCase().startsWith(query)) - Number(!b.value.toLowerCase().startsWith(query))
          );
  const open = matches.length > 0 && dismissed !== prompt.value;
  const active = Math.min(activeIndex, Math.max(matches.length - 1, 0));
  const optionId = (index: number) => `${listId}-${index}`;

  // A new query starts at the top of what it matches.
  useEffect(() => {
    setActiveIndex(0);
    setDismissed(null);
  }, [query]);

  const choose = (item: PromptCommandItem) => {
    if (onSelect) {
      onSelect(item);
      prompt.setValue('');
    } else {
      prompt.setValue(`${trigger}${item.value} `);
    }
  };

  // The field's keys come here first while the list is open.
  useEffect(() => {
    prompt.keyHandler.current = (event) => {
      if (!open) return false;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((active + step + matches.length) % matches.length);
        return true;
      }
      if ((event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) || event.key === 'Tab') {
        event.preventDefault();
        choose(matches[active]!);
        return true;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setDismissed(prompt.value);
        return true;
      }
      return false;
    };
    return () => {
      prompt.keyHandler.current = null;
    };
  });

  // The field points a screen reader at the highlighted command.
  const { setListbox } = prompt;
  useEffect(() => {
    setListbox(open ? { id: listId, active: optionId(active) } : null);
    return () => setListbox(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active, listId, setListbox]);

  // The highlighted row is kept in view inside the list.
  useEffect(() => {
    const node = list.current;
    const row = node?.querySelector<HTMLElement>('[aria-selected=true]');
    if (!node || !row) return;
    if (row.offsetTop < node.scrollTop) node.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > node.scrollTop + node.clientHeight) {
      node.scrollTop = row.offsetTop + row.offsetHeight - node.clientHeight;
    }
  }, [active]);

  return (
    <Band edge="top" open={open} slot="prompt-commands" className="flex-col items-stretch gap-0 px-0 pt-0">
      <div className={slots.commandsLabel()}>{label}</div>
      <div
        ref={list}
        id={listId}
        role="listbox"
        aria-label={typeof label === 'string' ? label : 'Commands'}
        className={slots.commandsList({ className: 'relative' })}
        style={{ maxHeight }}
      >
        {matches.map((item, index) => (
          <div
            key={item.value}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            className={slots.command()}
            // Pressed without taking focus from the field.
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => index !== active && setActiveIndex(index)}
            onClick={() => choose(item)}
          >
            {item.icon}
            <span className={slots.commandName()}>{item.label ?? `${trigger}${item.value}`}</span>
            {item.description ? <span className={slots.commandDescription()}>{item.description}</span> : null}
            <kbd className={slots.commandKeyHint()} aria-hidden="true">
              ↵
            </kbd>
          </div>
        ))}
      </div>
    </Band>
  );
}
PromptCommands.displayName = 'Prompt.Commands';
