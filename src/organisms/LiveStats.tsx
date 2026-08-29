import { countChars, netWpmAt, rawWpmAt } from '../features/typing/metrics';
import { useTypingStore } from '../features/typing/store/typingStore';
import { StatPill } from '../molecules/StatPill';
import { formatNumber, formatPercent, formatWpm } from '../lib/format';

/**
 * Live metric strip while the test is running.
 * Mobile: two-column (Net WPM / Accuracy). Desktop (sm+): four columns.
 *
 * Elapsed time comes from the store's `nowMs` clock sample (updated on every
 * keystroke and per-second tick), keeping the render free of impure reads.
 */
export function LiveStats() {
  const snapshot = useTypingStore((state) => state.snapshot);
  const nowMs = useTypingStore((state) => state.nowMs);

  if (snapshot.phase !== 'running' || snapshot.startedAt === null) return null;

  const elapsedMs = Math.max(0, nowMs - snapshot.startedAt);
  const counts = countChars(snapshot.chars);
  const typedEntries = counts.correct + counts.incorrect + counts.extra;
  const uncorrectedErrors = counts.incorrect + counts.extra;
  const accuracy = typedEntries === 0 ? 100 : (counts.correct / typedEntries) * 100;

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 sm:gap-x-10">
      <StatPill label="Net WPM" value={formatWpm(netWpmAt(typedEntries, uncorrectedErrors, elapsedMs))} />
      <StatPill label="Raw WPM" value={formatWpm(rawWpmAt(typedEntries, elapsedMs))} />
      <StatPill label="Accuracy" value={`${formatPercent(accuracy)}%`} />
      <StatPill label="Errors" value={formatNumber(uncorrectedErrors)} />
    </div>
  );
}