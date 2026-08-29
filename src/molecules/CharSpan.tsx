import { forwardRef, type HTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import type { CharStatus } from '../features/typing/types';

const statusClasses: Record<CharStatus, string> = {
  pending: 'text-text-muted',
  correct: 'text-text',
  incorrect: 'text-incorrect',
  extra: 'text-extra',
};

export interface CharSpanProps extends HTMLAttributes<HTMLSpanElement> {
  char: string;
  status: CharStatus;
}

/**
 * One character of the target text with status-based styling.
 * `aria-hidden` because the characters are decorative renderings of text that
 * is already meaningful only while typing; phase changes are announced via
 * `aria-live` elsewhere. The active char can be measured through `ref`.
 */
export const CharSpan = forwardRef<HTMLSpanElement, CharSpanProps>(function CharSpan(
  { char, status, className, ...props },
  ref,
) {
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-char-status={status}
      className={cn(statusClasses[status], className)}
      {...props}
    >
      {char}
    </span>
  );
});