import { BarChart3, RotateCcw } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';
import { Tooltip } from '../atoms/Tooltip';
import { ModeSelector, type SelectOption } from '../molecules/ModeSelector';
import { cn } from '../lib/cn';
import type { TestMode } from '../features/config/types';

export interface HeaderBarProps {
  mode: TestMode;
  onModeChange: (mode: TestMode) => void;
  onRestart: () => void;
  onOpenStats?: () => void;
  dimmed?: boolean;
}

const MODE_OPTIONS: readonly SelectOption<TestMode>[] = [
  { value: 'time', label: 'Time' },
  { value: 'words', label: 'Words' },
  { value: 'quote', label: 'Quote' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'numbers', label: 'Numbers' },
];

const KBD_CLASS =
  'inline-flex items-center rounded border border-surface-2 bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] leading-none text-text';

const RESTART_TOOLTIP = (
  <span className="inline-flex items-center gap-1">
    <span>Restart test</span>
    <span>(</span>
    <kbd className={KBD_CLASS}>Esc</kbd>
    <span>or</span>
    <kbd className={KBD_CLASS}>Tab</kbd>
    <span>+</span>
    <kbd className={KBD_CLASS}>Enter</kbd>
    <span>)</span>
  </span>
);

/**
 * Top chrome: brand, test-type selector, and Stats/Restart actions.
 * Mobile: brand + actions on row 1, mode pills as a snap-scrolling strip on
 * row 2. Desktop (sm+): one centered row — brand | pills | actions.
 */
export function HeaderBar({
  mode,
  onModeChange,
  onRestart,
  onOpenStats,
  dimmed = false,
}: HeaderBarProps) {
  return (
    <header className="mx-auto w-full max-w-5xl px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
      <div
        className={cn(
          'flex flex-col gap-2 transition-opacity duration-150 sm:grid sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-4',
          dimmed && 'pointer-events-none opacity-40',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-text">
            Type<span className="text-accent">Slate</span>
          </h1>
          <div className="flex items-center gap-1 sm:hidden">
            {onOpenStats && (
              <IconButton aria-label="Open test statistics" size="sm" onClick={onOpenStats}>
                <BarChart3 aria-hidden="true" className="h-5 w-5" />
              </IconButton>
            )}
            <Tooltip side="bottom" align="end" content={RESTART_TOOLTIP}>
              <IconButton aria-label="Restart test" size="sm" onClick={onRestart}>
                <RotateCcw aria-hidden="true" className="h-5 w-5" />
              </IconButton>
            </Tooltip>
          </div>
        </div>

        <ModeSelector
          label="Test type"
          options={MODE_OPTIONS}
          value={mode}
          onChange={onModeChange}
          className="-mx-4 max-w-full snap-x flex-nowrap gap-0 overflow-x-auto px-4 pb-1 sm:order-none sm:mx-0 sm:justify-self-center sm:flex-wrap sm:gap-1 sm:overflow-visible sm:px-0 sm:pb-0"
        />

        <div className="hidden items-center gap-1 sm:flex">
          {onOpenStats && (
            <IconButton aria-label="Open test statistics" size="sm" onClick={onOpenStats}>
              <BarChart3 aria-hidden="true" className="h-5 w-5" />
            </IconButton>
          )}
          <Tooltip side="bottom" align="end" content={RESTART_TOOLTIP}>
            <IconButton aria-label="Restart test" size="sm" onClick={onRestart}>
              <RotateCcw aria-hidden="true" className="h-5 w-5" />
            </IconButton>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}