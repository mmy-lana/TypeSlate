import { countChars, countRemainingWords, netWpmAt } from '../features/typing/metrics';
import { useTypingStore } from '../features/typing/store/typingStore';
import { formatNumber, formatWpm } from '../lib/format';

/**
 * Minimal live stats while the test is running.
 *
 * - Time mode: a prominent countdown plus a subtle net-WPM readout.
 * - Words / Numbers mode: remaining-words count plus a subtle net-WPM readout.
 * - Quote / Paragraph mode: subtle net-WPM readout only.
 *
 * Elapsed time comes from the store's `nowMs` clock sample (updated on every
 * keystroke and per-second tick), keeping the render free of impure reads.
 */
export function LiveStats() {
  const snapshot = useTypingStore((state) => state.snapshot);
  const config = useTypingStore((state) => state.config);
  const nowMs = useTypingStore((state) => state.nowMs);

  if (snapshot.phase !== 'running' || snapshot.startedAt === null) return null;

  const elapsedMs = Math.max(0, nowMs - snapshot.startedAt);
  const counts = countChars(snapshot.chars);
  const typedEntries = counts.correct + counts.incorrect + counts.extra;
  const uncorrectedErrors = counts.incorrect + counts.extra;
  const wpm = netWpmAt(typedEntries, uncorrectedErrors, elapsedMs);

  const mode = config?.mode;
  const timeSeconds =
    mode === 'time'
      ? Math.ceil(Math.max(0, (config?.time ?? 30) * 1000 - elapsedMs) / 1000)
      : null;
  const remainingWords =
    mode === 'words' || mode === 'numbers'
      ? countRemainingWords(snapshot.chars, snapshot.currentIndex)
      : null;

  return (
    <div className="flex min-h-16 flex-wrap items-center justify-center gap-x-8 gap-y-2">
      {timeSeconds !== null && (
        <span
          role="timer"
          aria-label="Time remaining"
          className="tnum font-mono text-4xl leading-none text-text sm:text-5xl"
        >
          {formatNumber(timeSeconds)}
        </span>
      )}
      {remainingWords !== null && (
        <span className="flex items-baseline gap-1.5">
          <span className="tnum font-mono text-2xl leading-none text-text sm:text-3xl">
            {formatNumber(remainingWords)}
          </span>
          <span className="text-xs text-text-dim">words left</span>
        </span>
      )}
      <span className="flex items-baseline gap-1.5">
        <span className="tnum font-mono text-2xl leading-none text-text sm:text-3xl">
          {formatWpm(wpm)}
        </span>
        <span className="text-xs text-text-dim">wpm</span>
      </span>
    </div>
  );
}