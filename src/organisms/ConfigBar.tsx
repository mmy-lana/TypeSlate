import { TIME_OPTIONS, WORD_OPTIONS } from '../features/config/constants';
import { DurationSelector } from '../molecules/DurationSelector';
import { cn } from '../lib/cn';
import type { TestMode } from '../features/config/types';

export interface ConfigBarProps {
  mode: TestMode;
  time: number;
  words: number;
  onTimeChange: (time: number) => void;
  onWordsChange: (words: number) => void;
  dimmed?: boolean;
}

/**
 * Duration / word-count pills. Time mode exposes seconds; words and numbers
 * modes expose word/number counts; quote and paragraph modes expose neither.
 */
export function ConfigBar({
  mode,
  time,
  words,
  onTimeChange,
  onWordsChange,
  dimmed = false,
}: ConfigBarProps) {
  const showTime = mode === 'time';
  const showWords = mode === 'words' || mode === 'numbers';

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-center gap-1 transition-opacity duration-150',
        dimmed && 'pointer-events-none opacity-40',
      )}
    >
      {showTime && (
        <DurationSelector label="Time limit" options={TIME_OPTIONS} value={time} onChange={onTimeChange} />
      )}
      {showWords && (
        <DurationSelector label="Word count" options={WORD_OPTIONS} value={words} onChange={onWordsChange} />
      )}
    </div>
  );
}