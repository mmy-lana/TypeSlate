import { cn } from '../lib/cn';
import { Pill } from '../atoms/Pill';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface ModeSelectorProps<T extends string> {
  label: string;
  options: readonly SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Generic radio-style pill selector for test mode. Feature-agnostic:
 * callers supply options, so organisms own the domain mapping.
 */
export function ModeSelector<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: ModeSelectorProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('flex flex-wrap items-center gap-1', className)}>
      {options.map((option) => (
        <Pill
          key={option.value}
          role="radio"
          aria-checked={value === option.value}
          active={value === option.value}
          onClick={() => onChange(option.value)}
          className="snap-start"
        >
          {option.label}
        </Pill>
      ))}
    </div>
  );
}