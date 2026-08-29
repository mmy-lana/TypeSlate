import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Icon-only controls must expose an accessible name. */
  'aria-label': string;
  size?: 'sm' | 'md';
}

/**
 * Icon-only square button, always a ≥44px tap target.
 * Pass the icon as children with `aria-hidden` on the icon itself.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { 'aria-label': ariaLabel, size = 'md', className, type = 'button', children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md text-text-muted',
        'transition-colors duration-150 touch-manipulation select-none',
        'hover:bg-surface hover:text-text active:bg-surface-2',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
        size === 'sm' ? 'h-11 w-11' : 'h-12 w-12',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});