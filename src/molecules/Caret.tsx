import { type CSSProperties } from 'react';
import { cn } from '../lib/cn';

interface CaretProps {
  x: number;
  y: number;
  height: number;
  visible: boolean;
}

/**
 * Animated typing caret. Positioned inside the content wrapper via a
 * compositor-only `transform: translate(x, y)`; width/height stay static.
 * `prefers-reduced-motion` disables the transition globally (base layer).
 */
export function Caret({ x, y, height, visible }: CaretProps) {
  const style: CSSProperties = {
    transform: `translate(${x}px, ${y}px)`,
    height: `${height}px`,
  };

  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute left-0 top-0 w-0.5 rounded-sm bg-accent',
        'transition-transform duration-75 ease-out will-change-transform',
        visible ? 'opacity-100' : 'opacity-0',
      )}
      style={style}
    />
  );
}