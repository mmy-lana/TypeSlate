import {
  cloneElement,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '../lib/cn';

export interface TooltipProps {
  /** Tooltip body: plain text or rich content (e.g. <kbd> badges). */
  content: ReactNode;
  /** A single focusable trigger (IconButton, Button, …). */
  children: ReactElement;
  side?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
  className?: string;
}

const sideClass: Record<NonNullable<TooltipProps['side']>, string> = {
  top: 'bottom-full mb-2',
  bottom: 'top-full mt-2',
};

const alignClass: Record<NonNullable<TooltipProps['align']>, string> = {
  start: 'left-0',
  center: 'left-1/2 -translate-x-1/2',
  end: 'right-0',
};

/**
 * Lightweight tooltip: shows `content` on hover and keyboard focus. The
 * trigger is wired with `aria-describedby` pointing at the tooltip element
 * (`role="tooltip"`, generated `id`), so the description is announced to AT on
 * focus. The tooltip stays in the DOM with `opacity-0` when closed — kept in
 * the a11y tree because `display:none`/`visibility:hidden` would hide it from
 * AT and break `aria-describedby` — and fades in on open. Non-interactive
 * (`pointer-events-none`) so it never steals clicks from the trigger.
 *
 * Mobile-safe: `align="end"` + `max-w-[min(20rem,calc(100vw-1rem))]` keep the
 * floating panel inside the 375px viewport when the trigger sits near a screen
 * edge; `whitespace-normal` lets long content wrap instead of overflowing.
 *
 * Note: the injected hover/focus handlers override any same-named handlers on
 * the trigger. The restart IconButtons in this app declare no such handlers,
 * so nothing is lost; if a future trigger needs its own, chain them inside the
 * inject object here.
 */
export function Tooltip({
  content,
  children,
  side = 'bottom',
  align = 'center',
  className,
}: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  // `children` is `ReactElement` (props generic defaults to `unknown` in
  // @types/react 19), so cloneElement's props param would be `unknown` and
  // reject the injected handlers. Widen to an index-signature props type for
  // the clone call only — no `any`, no change to the public API.
  const trigger = cloneElement(
    children as ReactElement<Record<string, unknown>>,
    {
      'aria-describedby': id,
      onMouseEnter: () => setOpen(true),
      onMouseLeave: () => setOpen(false),
      onFocus: () => setOpen(true),
      onBlur: () => setOpen(false),
    },
  );

  return (
    <span className="relative inline-flex">
      {trigger}
      <span
        role="tooltip"
        id={id}
        className={cn(
          'pointer-events-none absolute z-50 whitespace-normal',
          'max-w-[min(20rem,calc(100vw-1rem))]',
          'rounded-md bg-surface-2 px-2 py-1 text-xs text-text shadow-lg',
          'transition-opacity duration-150',
          sideClass[side],
          alignClass[align],
          open ? 'opacity-100' : 'opacity-0',
          className,
        )}
      >
        {content}
      </span>
    </span>
  );
}