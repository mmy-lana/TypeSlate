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
 *
 * The `min-h-16` container is ALWAYS rendered. Before the first keystroke
 * (phase idle) an invisible placeholder matching the tallest readout's text
 * size reserves the 64px block so the typing area does not shift down on the
 * first keystroke (CLS fix). `elapsedMs` is guarded without a non-null
 * assertion — it is 0 while idle, and the readouts render only when running.
 */
export function LiveStats() {
  const snapshot = useTypingStore((state) => state.snapshot);
  const config = useTypingStore((state) => state.config);
  const nowMs = useTypingStore((state) => state.nowMs);

  const isRunning = snapshot.phase === 'running' && snapshot.startedAt !== null;
  // Avoid `snapshot.startedAt!`: when not running, elapsedMs is 0 and the
  // readouts below are not rendered (the placeholder is).
  const elapsedMs =
    isRunning && snapshot.startedAt !== null ? Math.max(0, nowMs - snapshot.startedAt) : 0;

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
      {isRunning ? (
        <>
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
        </>
      ) : (
        // Invisible placeholder reserving the height of the tallest running
        // readout (the time-mode countdown: text-4xl / sm:text-5xl, leading-none).
        // The min-h-16 container guarantees the same 64px block in both states,
        // so the typing area never shifts when the first keystroke mounts the
        // real readouts.
        <span aria-hidden className="invisible font-mono text-4xl leading-none sm:text-5xl">
          00
        </span>
      )}
    </div>
  );
}