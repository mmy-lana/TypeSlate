import { type ElementType, type HTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export type TextVariant = 'default' | 'muted' | 'dim' | 'accent' | 'mono';

export interface TextProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  variant?: TextVariant;
}

const variantClasses: Record<TextVariant, string> = {
  default: 'text-text',
  muted: 'text-text-muted',
  dim: 'text-text-dim',
  accent: 'text-accent',
  mono: 'font-mono text-text',
};

/** Semantic text primitive with color variants (default/muted/dim/accent/mono). */
export function Text({ as: Component = 'span', variant = 'default', className, ...props }: TextProps) {
  return <Component className={cn(variantClasses[variant], className)} {...props} />;
}