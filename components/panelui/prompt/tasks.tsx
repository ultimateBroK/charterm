'use client';

import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Spinner } from '@/components/panelui/spinner';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { Band, useBandOpen } from './bands';
import { reducedMotion, useShimmer } from './shared';
import type {
  PromptTaskApprovalProps,
  PromptTaskProps,
  PromptTasksProps,
  PromptTaskStatus,
  PromptTaskStepProps,
  PromptTasksVariant,
  RenderProp,
} from './types';
import { promptVariants } from './variants';

/** A filled circle in the success colour with a tick drawn in it. */
const CheckCircle = ({ className }: { className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
      fill="var(--success)"
      stroke="var(--success)"
      strokeWidth="1.5"
    />
    <path d="M8 12.5L10.5 15L16 9" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const TasksVariantContext = createContext<PromptTasksVariant>('compact');

/** The parts of a task's children that are not its label. */
function splitTask(children: ReactNode) {
  const label: ReactNode[] = [];
  const steps: ReactNode[] = [];
  let approval: ReactNode = null;
  Children.forEach(children, (child) => {
    const name = isValidElement(child) ? (child.type as { displayName?: string }).displayName : undefined;
    if (name === 'Prompt.TaskStep') steps.push(child);
    else if (name === 'Prompt.TaskApproval') approval = child;
    else label.push(child);
  });
  return { label, steps, approval };
}

/** A ring that fills as tasks are done, and becomes a check when all of them are. */
function ProgressRing({ done, total }: { done: number; total: number }) {
  const complete = total > 0 && done === total;
  const r = 6.25;
  const length = 2 * Math.PI * r;
  if (complete) {
    return <CheckCircle className="size-4" />;
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 -rotate-90">
      <circle cx="8" cy="8" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        stroke="var(--success)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={`${(length * done) / Math.max(total, 1)} ${length}`}
        className="transition-[stroke-dasharray] duration-500 ease-out motion-reduce:transition-none"
      />
    </svg>
  );
}

/**
 * A band above the field with an agent's tasks: one line with a ring that
 * fills as they are done, opening into the list. The list scrolls past
 * `maxHeight`, and keeps the task in progress in view.
 */
export function PromptTasks({
  open,
  mode,
  title,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  maxHeight,
  variant = 'compact',
  badge,
  model,
  className,
  children,
  ...props
}: PromptTasksProps) {
  const shown = useBandOpen('Prompt.Tasks', open, mode, () => true);
  const slots = promptVariants();
  const [inner, setInner] = useState(defaultExpanded);
  const isExpanded = expanded ?? inner;
  const listId = useId();
  const list = useRef<HTMLOListElement>(null);
  const tasks = Children.toArray(children).filter(isValidElement) as ReactElement<PromptTaskProps>[];
  const done = tasks.filter((task) => task.props.status === 'done').length;
  const active = tasks.findIndex((task) => task.props.status === 'active' || task.props.status === 'waiting');

  // The task in progress is kept in the middle of the list, so a long run can
  // be followed without scrolling. The list scrolls, never the page.
  useEffect(() => {
    const node = list.current;
    const current = node?.querySelector<HTMLElement>('[data-status=active], [data-status=waiting]');
    if (!node || !current || !isExpanded) return;
    node.scrollTo({
      top: current.offsetTop - node.clientHeight / 2 + current.offsetHeight / 2,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    });
  }, [active, isExpanded]);

  const toggle = () => {
    if (expanded === undefined) setInner(!isExpanded);
    onExpandedChange?.(!isExpanded);
  };

  return (
    <Band
      edge="top"
      open={shown}
      slot="prompt-tasks"
      className={['flex-col items-stretch gap-0 px-0 pt-0.5', className].filter(Boolean).join(' ')}
      {...props}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={listId}
        onClick={toggle}
        className={slots.tasksHeader({ className: variant === 'timeline' ? 'h-11' : undefined })}
      >
        {variant === 'timeline' ? null : <ProgressRing done={done} total={tasks.length} />}
        <span className={slots.tasksTitle()}>{title}</span>
        {badge != null || model != null ? (
          <span className={slots.tasksBadge({ className: variant === 'timeline' ? 'ms-auto' : undefined })}>
            {badge}
            {badge != null && model != null ? <span aria-hidden="true" className="h-3 w-px bg-foreground/15" /> : null}
            {model != null ? <span className="font-normal text-foreground/80">{model}</span> : null}
          </span>
        ) : null}
        <span className={slots.tasksCount()}>
          {done}/{tasks.length}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={slots.tasksChevron({
            className: [
              isExpanded && 'rotate-180',
              variant === 'timeline' && (badge != null || model != null) && 'ms-0',
            ],
          })}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className={slots.tasksBody({ className: isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]' })}>
        <div className="min-h-0 overflow-hidden">
          <ol
            ref={list}
            id={listId}
            aria-label="Tasks"
            data-variant={variant}
            className={slots.tasksList({ className: variant === 'timeline' ? 'gap-0 px-2.5 pb-2' : undefined })}
            style={{ maxHeight: maxHeight ?? (variant === 'timeline' ? '20rem' : '10rem') }}
          >
            <TasksVariantContext.Provider value={variant}>{children}</TasksVariantContext.Provider>
          </ol>
        </div>
      </div>
    </Band>
  );
}
PromptTasks.displayName = 'Prompt.Tasks';

/** One task in `Prompt.Tasks`. Its children are its label, then any `Prompt.TaskStep`s and a `Prompt.TaskApproval`. */
export function PromptTask(props: PromptTaskProps & RenderProp<'li'>) {
  const variant = useContext(TasksVariantContext);
  return variant === 'timeline' ? <TimelineTask {...props} /> : <CompactTask {...props} />;
}
PromptTask.displayName = 'Prompt.Task';

function CompactTask({
  status = 'pending',
  className,
  children,
  render,
  icon: _icon,
  state: _state,
  meta: _meta,
  tag: _tag,
  expanded: _expanded,
  onExpandedChange: _onExpandedChange,
  ...props
}: PromptTaskProps & RenderProp<'li'>) {
  const slots = promptVariants();
  const { label, approval } = splitTask(children);
  const text = useShimmer(status === 'active');
  return useRender({
    defaultTagName: 'li',
    render,
    props: mergeProps(
      {
        'data-status': status,
        className: slots.task({ className }),
        children: (
          <>
            <span className={slots.taskMark()}>
              {status === 'done' ? (
                <CheckCircle className={slots.taskDone()} />
              ) : status === 'active' ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="size-3.5 text-foreground" />
              ) : status === 'error' ? (
                <span className={slots.taskError()}>!</span>
              ) : status === 'waiting' ? (
                <span className={slots.taskPending({ className: 'border-warning' })} />
              ) : (
                <span className={slots.taskPending()} />
              )}
            </span>
            <span
              ref={text}
              className={
                status === 'active'
                  ? slots.statusText({ className: 'whitespace-normal' })
                  : status === 'done'
                    ? 'text-muted-foreground line-through decoration-muted-foreground/40'
                    : status === 'error'
                      ? 'text-destructive'
                      : 'text-muted-foreground'
              }
            >
              {label}
            </span>
            <span className="sr-only">
              {status === 'done'
                ? ', done'
                : status === 'active'
                  ? ', in progress'
                  : status === 'error'
                    ? ', failed'
                    : status === 'waiting'
                      ? ', waiting for you'
                      : ''}
            </span>
            {approval}
          </>
        ),
      },
      props
    ),
  });
}
CompactTask.displayName = 'Prompt.Task';

function TaskMark({ status }: { status: PromptTaskStatus }) {
  const slots = promptVariants();
  if (status === 'done')
    return (
      <span
        className={slots.tlMark({ className: 'bg-[color-mix(in_oklab,var(--info)_16%,var(--popover))] text-info' })}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[11px] transition-[scale,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] starting:scale-50 starting:opacity-0 motion-reduce:transition-none"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
    );
  if (status === 'active')
    return (
      <span className={slots.tlMark()}>
        <Spinner variant="dither" aria-hidden="true" role={undefined} className="size-3.5 text-info" />
      </span>
    );
  if (status === 'waiting')
    return (
      <span className={slots.tlMark()}>
        <svg aria-hidden="true" viewBox="0 0 18 18" className="size-[18px]">
          <circle
            cx="9"
            cy="9"
            r="7.75"
            fill="none"
            stroke="var(--warning)"
            strokeWidth="1.5"
            strokeDasharray="2.4 2.2"
          />
        </svg>
      </span>
    );
  if (status === 'error')
    return (
      <span className={slots.tlMark({ className: 'bg-destructive text-[0.625rem] font-bold leading-none text-white' })}>
        !
      </span>
    );
  return (
    <span className={slots.tlMark()}>
      <span className="size-[18px] rounded-full border-[1.5px] border-border" />
    </span>
  );
}

/**
 * The rail where a task's steps are open: it leaves the mark, bends out to
 * the steps' dots, runs down past them and bends back into the next mark,
 * so the run still reads as one line.
 */
function Branch({ last }: { last: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-0 w-8">
      <svg viewBox="0 0 32 14" width="32" height="14" className="absolute -top-[8px] start-0 overflow-visible">
        <path
          d="M16.5 0 C16.5 8, 27.5 6, 27.5 14"
          fill="none"
          stroke="color-mix(in oklab, var(--foreground) 20%, transparent)"
          strokeWidth="1.5"
        />
      </svg>
      <span
        className={[
          'absolute start-[26.75px] top-[6px] w-[1.5px] bg-foreground/20',
          last ? 'bottom-3' : 'bottom-[6px]',
        ].join(' ')}
      />
      {last ? null : (
        <svg viewBox="0 0 32 14" width="32" height="14" className="absolute -bottom-[8px] start-0 overflow-visible">
          <path
            d="M27.5 0 C27.5 8, 16.5 6, 16.5 14"
            fill="none"
            stroke="color-mix(in oklab, var(--foreground) 20%, transparent)"
            strokeWidth="1.5"
          />
        </svg>
      )}
    </span>
  );
}

function TimelineTask({
  status = 'pending',
  icon,
  state,
  meta,
  tag,
  expanded,
  onExpandedChange,
  className,
  children,
  render,
  ...props
}: PromptTaskProps & RenderProp<'li'>) {
  const slots = promptVariants();
  const { label, steps, approval } = splitTask(children);
  const live = status === 'active' || status === 'waiting';
  const text = useShimmer(status === 'active');
  const stepsId = useId();
  const self = useRef<HTMLLIElement>(null);
  // Uncontrolled, the steps follow the task: shown while it runs or waits,
  // folded when it finishes, unless somebody opened or closed them since.
  const [manual, setManual] = useState<boolean | null>(null);
  useEffect(() => setManual(null), [status]);
  const hasMore = steps.length > 0 || approval != null;
  const open = hasMore && (expanded ?? manual ?? live);
  const canToggle = hasMore && status !== 'active';
  const [last, setLast] = useState(false);
  useEffect(() => {
    setLast(!self.current?.nextElementSibling);
  });

  const toggle = () => {
    if (!canToggle) return;
    if (expanded === undefined) setManual(!open);
    onExpandedChange?.(!open);
  };

  const chevron = (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={
        status === 'waiting'
          ? open
            ? 'rotate-180'
            : undefined
          : slots.tlChevron({ className: open ? 'rotate-180' : undefined })
      }
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );

  const end =
    status === 'waiting' ? (
      <span className={slots.tlTag({ className: 'ring-1 ring-warning/25' })}>
        {state ?? 'Needs you'}
        {hasMore ? chevron : null}
      </span>
    ) : (
      <>
        {canToggle ? chevron : null}
        {status === 'active' && state != null ? (
          <span className="font-medium text-info-foreground">{state}</span>
        ) : null}
        {status === 'pending' && tag != null ? <span className={slots.tlTag()}>{tag}</span> : null}
        {meta != null ? <span className="text-muted-foreground">{meta}</span> : null}
      </>
    );

  return useRender({
    defaultTagName: 'li',
    render,
    ref: self,
    props: mergeProps(
      {
        'data-status': status,
        'data-expanded': open ? '' : undefined,
        className: slots.tlTask({ className }),
        children: (
          <>
            <button
              type="button"
              disabled={!canToggle}
              data-current={status === 'active' || status === 'waiting' ? '' : undefined}
              aria-expanded={hasMore ? open : undefined}
              aria-controls={hasMore ? stepsId : undefined}
              onClick={toggle}
              className={slots.tlRow()}
            >
              <TaskMark status={status} />
              {icon != null ? <span className={slots.tlIcon()}>{icon}</span> : null}
              <span
                ref={text}
                className={slots.tlLabel({
                  className:
                    status === 'active'
                      ? slots.statusText({ className: 'text-transparent' })
                      : status === 'error'
                        ? 'text-destructive'
                        : status === 'waiting'
                          ? 'text-foreground'
                          : 'text-muted-foreground',
                })}
              >
                {label}
              </span>
              <span className={slots.tlEnd()}>{end}</span>
              <span className="sr-only">
                {status === 'done'
                  ? ', done'
                  : status === 'active'
                    ? ', in progress'
                    : status === 'waiting'
                      ? ', waiting for you'
                      : status === 'error'
                        ? ', failed'
                        : ''}
              </span>
            </button>
            {hasMore ? (
              <div
                id={stepsId}
                className={slots.tlStepsFold({ className: open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0' })}
              >
                {open && steps.length > 0 ? <Branch last={last} /> : null}
                <div className="min-h-0 overflow-hidden" inert={!open}>
                  {steps.length > 0 ? <ul className={slots.tlSteps()}>{steps}</ul> : null}
                  {approval != null ? <div className="ps-[36px] pe-2 pb-1">{approval}</div> : null}
                </div>
              </div>
            ) : null}
          </>
        ),
      },
      props
    ),
  });
}

/** One thing a task did on its way, shown under it in `timeline`. Write the steps after the task's label. */
export function PromptTaskStep({
  status = 'done',
  change,
  added,
  removed,
  meta,
  className,
  children,
  ...props
}: PromptTaskStepProps) {
  const slots = promptVariants();
  return (
    <li
      data-slot="prompt-task-step"
      data-status={status}
      data-change={change}
      className={slots.tlStep({
        className: [
          status === 'active' && 'text-foreground',
          change && slots.tlStepChange(),
          change === 'added' && 'text-success-foreground before:bg-success/12',
          change === 'removed' && 'text-destructive-foreground before:bg-destructive/12',
          className,
        ],
      })}
      {...props}
    >
      <span
        aria-hidden="true"
        className={
          status === 'active'
            ? slots.tlStepCurrent()
            : slots.tlStepDot({
                className: change === 'added' ? 'bg-success' : change === 'removed' ? 'bg-destructive' : undefined,
              })
        }
      />
      {change ? <span className="sr-only">{change === 'added' ? 'Added: ' : 'Removed: '}</span> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {added != null || removed != null ? (
        <span className={slots.tlStepMeta({ className: 'flex gap-1.5' })}>
          {added != null ? (
            <span className={slots.tlStepCount({ className: 'text-success-foreground' })}>+{added}</span>
          ) : null}
          {removed != null ? (
            <span className={slots.tlStepCount({ className: 'text-destructive-foreground' })}>−{removed}</span>
          ) : null}
        </span>
      ) : null}
      {meta != null ? <span className={slots.tlStepMeta()}>{meta}</span> : null}
    </li>
  );
}
PromptTaskStep.displayName = 'Prompt.TaskStep';

/**
 * What a waiting task asks for, with the two answers. Write it in a task
 * whose `status` is `waiting`; it opens under the task's row, as a sentence
 * and two buttons rather than a card, so the run still reads as one list.
 */
export function PromptTaskApproval({
  children,
  onApprove,
  onDecline,
  approveLabel = 'Approve',
  declineLabel = 'Decline',
  className,
  ...props
}: PromptTaskApprovalProps) {
  const slots = promptVariants();
  return (
    <div data-slot="prompt-task-approval" role="group" className={slots.approval({ className })} {...props}>
      <div>{children}</div>
      <div className={slots.approvalActions()}>
        <button type="button" className={slots.approvalDecline()} onClick={onDecline}>
          {declineLabel}
        </button>
        <button type="button" className={slots.approvalApprove()} onClick={onApprove}>
          {approveLabel}
        </button>
      </div>
    </div>
  );
}
PromptTaskApproval.displayName = 'Prompt.TaskApproval';
