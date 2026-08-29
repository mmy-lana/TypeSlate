import { cn } from '../lib/cn';

export interface StatPillProps {
  label: string;
  value: string;
  className?: string;
}

/** Metric readout: uppercase micro-label above a tabular-nums mono value. */
export function StatPill({ label, value, className }: StatPillProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5', className)}>
      <span className="truncate text-[0.6875rem] font-medium uppercase tracking-wider text-text-dim">
        {label}
      </span>
      <span className="tnum truncate font-mono text-xl leading-6 text-text">{value}</span>
    </div>
  );
}