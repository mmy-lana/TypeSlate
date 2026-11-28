/**
 * Scoring test suite (QA-001) — the runner-driven mirror of the hand-computed
 * scoring battery (`scripts/scoring-battery.ts`, batteries 1–9). Scoring math
 * comes first; engine semantics (completion, restart) follow.
 *
 * Conventions under test (see README "Scoring conventions"):
 * - CHARS_PER_WORD = 5; one minute = 60_000 ms.
 * - typedEntries = correct + incorrect + extra; uncorrectedErrors = incorrect + extra.
 * - raw WPM = typedEntries / 5 / minutes.
 * - net WPM = max(0, (typedEntries − uncorrectedErrors) / 5 / minutes).
 * - accuracy = correct / typedEntries × 100 (100 when nothing is typed).
 * - missedChars: 0 in time mode, the pending count in every other mode.
 * - restart (Esc / Tab+Enter → store.reset()) clears the run; errorsTotal is
 *   never decremented.
 */
import { describe, expect, it } from 'vitest';
import type { TestMode } from '../config/types';
import { applyKey, initTest, isComplete } from './engine';
import { computeMetrics, netWpmAt, rawWpmAt } from './metrics';
import { useTypingStore } from './store/typingStore';
import type { TypingSnapshot } from './types';

const NON_TIME_MODES: readonly TestMode[] = ['words', 'quote', 'paragraph', 'numbers'];

function typeKeys(
  text: string,
  keys: readonly string[],
  mode: TestMode,
  now = 1000,
): TypingSnapshot {
  let snapshot = initTest(text, { mode });
  for (const key of keys) {
    snapshot = applyKey(snapshot, key, now, mode);
  }
  return snapshot;
}

describe('scoring math (battery 1–7)', () => {
  it('battery 1: perfect 25-entry stream in 60 s → raw 5.0 / net 5.0 / accuracy 100', () => {
    const text = 'abcde fghi jklm nopq rstu'; // 21 letters + 4 spaces = 25 chars
    const typed = typeKeys(text, text.split(''), 'words');
    // 25 correct entries · 0 errors · 60 000 ms = 1 min
    // raw = 25/5/1 = 5.0 · net = 25/5/1 = 5.0 · accuracy = 25/25×100 = 100
    const metrics = computeMetrics(typed, 60000, 'words');
    expect(metrics.correctChars).toBe(25);
    expect(metrics.rawWpm).toBe(5);
    expect(metrics.netWpm).toBe(5);
    expect(metrics.accuracy).toBe(100);
  });

  it('battery 2: 8 correct + 2 uncorrected in 30 s → raw 4.0 / net 3.2 / accuracy 80', () => {
    // Target "abcde fghi"; 'x','y' mistype 'd','e' and are never corrected.
    const typed = typeKeys('abcde fghi', ['a', 'b', 'c', 'x', 'y', ' ', 'f', 'g', 'h', 'i'], 'words');
    // correct 8 · incorrect 2 · entries 10 · 30 000 ms = 0.5 min
    // raw = 10/5/0.5 = 4.0 · net = (10−2)/5/0.5 = 3.2 · accuracy = 8/10×100 = 80
    const metrics = computeMetrics(typed, 30000, 'words');
    expect(metrics.correctChars).toBe(8);
    expect(metrics.incorrectChars).toBe(2);
    expect(metrics.rawWpm).toBe(4);
    expect(metrics.netWpm).toBe(3.2);
    expect(metrics.accuracy).toBe(80);
  });

  it('battery 3: 5 correct + 5 extra in 60 s → raw 2.0 / net 1.0 / accuracy 50', () => {
    // Time mode keeps the run alive past the buffer end, so overflow keys land
    // as extra chars (each one also bumps errorsTotal).
    const typed = typeKeys('abcde', ['a', 'b', 'c', 'd', 'e', 'x', 'y', 'z', 'w', 'v'], 'time');
    // correct 5 · extra 5 · entries 10 · errorsTotal 5 · 60 000 ms = 1 min
    // raw = 10/5/1 = 2.0 · net = (10−5)/5/1 = 1.0 · accuracy = 5/10×100 = 50
    const metrics = computeMetrics(typed, 60000, 'time');
    expect(metrics.correctChars).toBe(5);
    expect(metrics.extraChars).toBe(5);
    expect(metrics.rawWpm).toBe(2);
    expect(metrics.netWpm).toBe(1);
    expect(metrics.accuracy).toBe(50);
    expect(typed.errorsTotal).toBe(5);
    expect(metrics.missedChars, 'time mode never counts missed chars').toBe(0);
  });

  it('battery 4: corrected mistake in 60 s → raw 1.0 / net 1.0 / accuracy 100', () => {
    // 'x' mistypes 'b', Backspace rewinds it to pending, then retyped correctly.
    const typed = typeKeys('abcde', ['a', 'x', 'Backspace', 'b', 'c', 'd', 'e'], 'words');
    // final states: correct 5 · incorrect 0 · entries 5 · 60 000 ms = 1 min
    // raw = 5/5/1 = 1.0 · net = 5/5/1 = 1.0 · accuracy = 5/5×100 = 100
    const metrics = computeMetrics(typed, 60000, 'words');
    expect(metrics.correctChars).toBe(5);
    expect(metrics.incorrectChars).toBe(0);
    expect(metrics.rawWpm).toBe(1);
    expect(metrics.netWpm).toBe(1);
    expect(metrics.accuracy).toBe(100);
    expect(typed.errorsTotal, 'errorsTotal is cumulative and never decremented').toBe(1);
  });

  it('battery 5: word-boundary extra in 60 s → raw 1.0 / net 0.8 / accuracy 80; missedChars per mode', () => {
    // Target "ab cd"; 'x' typed where a space separates words → extra inserted
    // before the space (errorsTotal 1), then ' ' and 'c' land correctly.
    const typed = typeKeys('ab cd', ['a', 'b', 'x', ' ', 'c'], 'words');
    // correct 4 ('a','b',' ','c') · extra 1 · entries 5 · pending 1 ('d')
    // raw = 5/5/1 = 1.0 · net = (5−1)/5/1 = 0.8 · accuracy = 4/5×100 = 80
    const words = computeMetrics(typed, 60000, 'words');
    expect(words.correctChars).toBe(4);
    expect(words.extraChars).toBe(1);
    expect(words.rawWpm).toBe(1);
    expect(words.netWpm).toBe(0.8);
    expect(words.accuracy).toBe(80);
    // Mode-specific counting: only time mode drops the untyped tail.
    expect(computeMetrics(typed, 60000, 'time').missedChars).toBe(0);
    for (const mode of NON_TIME_MODES) {
      expect(computeMetrics(typed, 60000, mode).missedChars, `${mode} counts the pending tail`).toBe(1);
    }
  });

  it('battery 6: single wrong key in 60 s → raw 0.2 / net 0 (clamped) / accuracy 0', () => {
    const typed = typeKeys('a', ['x'], 'words');
    // incorrect 1 · entries 1 · 60 000 ms = 1 min
    // raw = 1/5/1 = 0.2 · net = max(0, (1−1)/5/1) = 0 · accuracy = 0/1×100 = 0
    const metrics = computeMetrics(typed, 60000, 'words');
    expect(metrics.rawWpm).toBe(0.2);
    expect(metrics.netWpm).toBe(0);
    expect(metrics.accuracy).toBe(0);
  });

  it('battery 7: untouched run → raw 0 / net 0 / accuracy 100; zero-elapsed guard', () => {
    const untouched = initTest('abcde', { mode: 'words' });
    const metrics = computeMetrics(untouched, 60000, 'words');
    expect(metrics.rawWpm).toBe(0);
    expect(metrics.netWpm).toBe(0);
    expect(metrics.accuracy, 'empty denominator defaults to 100').toBe(100);
    expect(rawWpmAt(10, 0), 'rawWpmAt guards elapsedMs ≤ 0').toBe(0);
    expect(netWpmAt(10, 2, 0), 'netWpmAt guards elapsedMs ≤ 0').toBe(0);
  });
});

describe('engine semantics (battery 8–9)', () => {
  it('battery 8: completion is mode-specific (timer vs buffer exhaustion)', () => {
    const exhausted = typeKeys('abc', ['a', 'b', 'c'], 'time');
    expect(exhausted.phase, 'time mode never completes on buffer exhaustion').toBe('running');
    const running: TypingSnapshot = { ...exhausted, phase: 'running' };
    expect(isComplete(running, { mode: 'time', time: 15 }, 14999), 'not done before the budget').toBe(false);
    expect(isComplete(running, { mode: 'time', time: 15 }, 15000), 'done at the budget').toBe(true);

    for (const mode of NON_TIME_MODES) {
      const done = typeKeys('abc', ['a', 'b', 'c'], mode);
      expect(done.phase, `${mode} finishes when the buffer is consumed`).toBe('finished');
      expect(isComplete(done, { mode }, 1000)).toBe(true);
    }
  });

  it('battery 9: restart clears the run and a new run scores independently', () => {
    const store = useTypingStore;
    store.getState().initTest(
      'aaa bbb',
      { text: 'aaa bbb', status: 'ready', source: 'local' },
      { mode: 'words', words: 10 },
    );
    store.getState().applyKey('a');
    store.getState().applyKey('z'); // incorrect → errorsTotal 1
    store.getState().pushSecond(1, 1000);
    expect(store.getState().snapshot.errorsTotal).toBe(1);

    const versionBefore = store.getState().textVersion;
    store.getState().reset(); // both Esc and Tab+Enter land here (useTypingEngine)
    const after = store.getState();
    expect(after.snapshot.phase).toBe('idle');
    expect(after.snapshot.chars.length).toBe(0);
    expect(after.snapshot.currentIndex).toBe(0);
    expect(after.snapshot.errorsTotal).toBe(0);
    expect(after.snapshot.startedAt).toBe(null);
    expect(after.perSecond.length, 'per-second samples cleared').toBe(0);
    expect(after.source).toBe(null);
    expect(after.textVersion, 'a fresh text is requested').toBe(versionBefore + 1);

    // The restarted run must score independently of the aborted one.
    store.getState().initTest(
      'bbb ccc',
      { text: 'bbb ccc', status: 'ready', source: 'local' },
      { mode: 'words', words: 10 },
    );
    store.getState().applyKey('b');
    const fresh = store.getState();
    expect(fresh.snapshot.errorsTotal, 'error counter starts over').toBe(0);
    expect(fresh.snapshot.startedAt, 'clock restarts on the first key').not.toBe(null);
  });
});
