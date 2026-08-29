import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

type ButtonVariant = 'primary' | 'subtle' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-slate-950 hover:bg-amber-300 active:bg-amber-500',
  subtle: 'bg-surface-2 text-text hover:bg-slate-700 active:bg-slate-600',
  ghost: 'bg-transparent text-text-muted hover:bg-surface hover:text-text active:bg-surface-2',
};

/**
 * Action button. Variants: primary (amber fill), subtle (raised), ghost (flat).
 * Always ≥44px tall for touch; focus-visible ring for keyboard users.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'subtle', className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium',
        'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'focus-visible:ring-offset-2 focus-visible:ring-offset-bg touch-manipulation select-none',
        'disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
});