import { type ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Active state renders the amber underline used for config selection. */
  active?: boolean;
}

/**
 * Selectable config chip. Pair with `role="radio"`/`aria-checked` (radiogroup)
 * when used as a mutually-exclusive selector. Always a ≥44px tap target.
 */
export function Pill({ active = false, className, type = 'button', ...props }: PillProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        'min-h-11 min-w-11 shrink-0 rounded-md px-3 py-2 text-sm font-medium',
        'transition-colors duration-150 touch-manipulation select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
        active
          ? 'text-accent underline decoration-accent decoration-2 underline-offset-8'
          : 'text-text-dim hover:text-text-muted active:text-text',
        className,
      )}
      {...props}
    />
  );
}