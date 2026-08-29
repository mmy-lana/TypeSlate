import { cn } from '../lib/cn';
import { formatNumber } from '../lib/format';
import { Pill } from '../atoms/Pill';

export interface DurationSelectorProps {
  label: string;
  options: readonly number[];
  value: number;
  onChange: (value: number) => void;
  className?: string;
}

/**
 * Numeric pill selector for durations (seconds) or word counts.
 * Values are formatted with `Intl.NumberFormat` via lib/format.
 */
export function DurationSelector({
  label,
  options,
  value,
  onChange,
  className,
}: DurationSelectorProps) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap items-center gap-1', className)}>
      {options.map((option) => (
        <Pill
          key={option}
          role="radio"
          aria-checked={value === option}
          active={value === option}
          onClick={() => onChange(option)}
        >
          {formatNumber(option)}
        </Pill>
      ))}
    </div>
  );
}