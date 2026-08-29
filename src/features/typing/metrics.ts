import type { TestMode } from '../config/types';
import { CHARS_PER_WORD, SPACE_CHAR } from './constants';
import type { CharState, CharStatus, Metrics, PerSecondSample, TypingSnapshot } from './types';

export interface CharCounts {
  correct: number;
  incorrect: number;
  extra: number;
  pending: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Count chars by status. */
export function countChars(chars: readonly CharState[]): CharCounts {
  const counts: CharCounts = { correct: 0, incorrect: 0, extra: 0, pending: 0 };
  for (const char of chars) {
    counts[char.status as CharStatus] += 1;
  }
  return counts;
}

/** Remaining whole words in `chars` starting at `fromIndex` (live progress). */
export function countRemainingWords(chars: readonly CharState[], fromIndex: number): number {
  let words = 0;
  let inWord = false;
  for (let i = fromIndex; i < chars.length; i += 1) {
    const isSpace = chars[i].char === SPACE_CHAR;
    if (!isSpace && !inWord) {
      inWord = true;
      words += 1;
    }
    if (isSpace) inWord = false;
  }
  return words;
}

/** Raw WPM: all typed entries (correct + incorrect + extra) / 5 per minute. */
export function rawWpmAt(typedEntries: number, elapsedMs: number): number {
  const elapsedMin = elapsedMs / 60000;
  return elapsedMin > 0 ? typedEntries / CHARS_PER_WORD / elapsedMin : 0;
}

/** Net WPM: typed entries minus uncorrected errors, clamped at 0. */
export function netWpmAt(typedEntries: number, uncorrectedErrors: number, elapsedMs: number): number {
  const elapsedMin = elapsedMs / 60000;
  if (elapsedMin <= 0) return 0;
  return Math.max(0, (typedEntries - uncorrectedErrors) / CHARS_PER_WORD / elapsedMin);
}

/**
 * Consistency: 100 × (1 − coefficient of variation) over per-second raw WPM
 * samples (sample standard deviation). Requires ≥2 ACTIVE samples, else 100.
 *
 * `useTimer` prepends a baseline sample at second 0 (`pushSecond(0, 0)` →
 * `buildSample` → `{ second: 0, rawWpm: 0 }`) at the start of every test so
 * charts begin at t=0. That t=0 zero is excluded here — including it would
 * inflate the sample variance and deflate consistency (≈44% instead of the
 * expected 85–98% for a steady typist).
 */
export function computeConsistency(samples: readonly PerSecondSample[]): number {
  const activeSamples = samples.filter((sample) => sample.second > 0);
  if (activeSamples.length < 2) return 100;
  const values = activeSamples.map((sample) => sample.rawWpm);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  if (mean <= 0) return 100;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  const stddev = Math.sqrt(variance);
  return clamp(100 * (1 - stddev / mean), 0, 100);
}

/** Full metric snapshot used by the result screen. */
export function computeMetrics(
  snapshot: TypingSnapshot,
  elapsedMs: number,
  mode: TestMode,
  samples: readonly PerSecondSample[] = [],
): Metrics {
  const counts = countChars(snapshot.chars);
  const typedEntries = counts.correct + counts.incorrect + counts.extra;
  const uncorrectedErrors = counts.incorrect + counts.extra;
  const accuracy = typedEntries === 0 ? 100 : clamp((counts.correct / typedEntries) * 100, 0, 100);

  return {
    correctChars: counts.correct,
    incorrectChars: counts.incorrect,
    extraChars: counts.extra,
    // Time mode: the timer — not the text — ends the test, so untyped buffer
    // chars are NOT missed. All other modes count the untyped tail as missed.
    missedChars: mode === 'time' ? 0 : counts.pending,
    elapsedMs,
    rawWpm: rawWpmAt(typedEntries, elapsedMs),
    netWpm: netWpmAt(typedEntries, uncorrectedErrors, elapsedMs),
    accuracy,
    consistency: computeConsistency(samples),
  };
}

/** Per-second sample at a given elapsed time. */
export function buildSample(
  snapshot: TypingSnapshot,
  elapsedMs: number,
  previousErrorsTotal = 0,
): PerSecondSample {
  const counts = countChars(snapshot.chars);
  const typedEntries = counts.correct + counts.incorrect + counts.extra;
  return {
    second: Math.floor(elapsedMs / 1000),
    wpm: netWpmAt(typedEntries, counts.incorrect + counts.extra, elapsedMs),
    rawWpm: rawWpmAt(typedEntries, elapsedMs),
    errors: snapshot.errorsTotal,
    // Delta since the previous second's cumulative total (clamped defensively;
    // backspace never decrements errorsTotal).
    errorsThisSecond: Math.max(0, snapshot.errorsTotal - previousErrorsTotal),
  };
}

/** Append or replace (same second, e.g. on interval drift) a sample. */
export function appendSample(
  samples: readonly PerSecondSample[],
  sample: PerSecondSample,
): PerSecondSample[] {
  const index = samples.findIndex((existing) => existing.second === sample.second);
  if (index < 0) return [...samples, sample];
  const next = samples.slice();
  next[index] = sample;
  return next;
}