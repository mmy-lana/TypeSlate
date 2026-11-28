/**
 * BATCH-01 scoring battery — hand-computed WPM/accuracy verification.
 *
 * Drives the scoring math with fixed input streams and asserts the EXACT
 * expected values, computed by hand from the documented convention:
 *
 * - CHARS_PER_WORD = 5; one minute = 60_000 ms.
 * - typedEntries = correct + incorrect + extra.
 * - uncorrectedErrors = incorrect + extra.
 * - raw WPM = typedEntries / 5 / minutes.
 * - net WPM = max(0, (typedEntries − uncorrectedErrors) / 5 / minutes).
 * - accuracy = correct / typedEntries × 100 (100 when nothing is typed).
 * - missedChars: 0 in time mode (the timer ends the test), the pending count
 *   in every other mode (the untyped tail is missed).
 * - restart (Esc / Tab+Enter → store.reset()) clears the run and starts a
 *   fresh clock and error counter; errorsTotal is never decremented.
 *
 * Run: pnpm dlx tsx scripts/scoring-battery.ts
 * No DOM required; exits non-zero on the first failed assertion.
 */
import assert from 'node:assert/strict';
import type { TestMode } from '../src/features/config/types';
import { applyKey, initTest, isComplete } from '../src/features/typing/engine';
import { computeMetrics, netWpmAt, rawWpmAt } from '../src/features/typing/metrics';
import { useTypingStore } from '../src/features/typing/store/typingStore';
import type { TypingSnapshot } from '../src/features/typing/types';

function check(name: string, fn: () => void): void {
  fn();
  console.log(`ok - ${name}`);
}

const ALL_MODES: readonly TestMode[] = ['time', 'words', 'quote', 'paragraph', 'numbers'];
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

// --- Battery 1: perfect stream ----------------------------------------------
check('Battery 1: perfect 25-entry stream in 60 s → raw 5.0 / net 5.0 / accuracy 100', () => {
  const text = 'abcde fghi jklm nopq rstu'; // 21 letters + 4 spaces = 25 chars
  const typed = typeKeys(text, text.split(''), 'words');
  // 25 correct entries · 0 errors · 60 000 ms = 1 min
  // raw = 25/5/1 = 5.0 · net = 25/5/1 = 5.0 · accuracy = 25/25×100 = 100
  const metrics = computeMetrics(typed, 60000, 'words');
  assert.equal(metrics.correctChars, 25);
  assert.equal(metrics.rawWpm, 5);
  assert.equal(metrics.netWpm, 5);
  assert.equal(metrics.accuracy, 100);
});

// --- Battery 2: uncorrected errors ------------------------------------------
check('Battery 2: 8 correct + 2 uncorrected in 30 s → raw 4.0 / net 3.2 / accuracy 80', () => {
  // Target "abcde fghi"; 'x','y' mistype 'd','e' and are never corrected.
  const typed = typeKeys('abcde fghi', ['a', 'b', 'c', 'x', 'y', ' ', 'f', 'g', 'h', 'i'], 'words');
  // correct 8 · incorrect 2 · entries 10 · 30 000 ms = 0.5 min
  // raw = 10/5/0.5 = 4.0 · net = (10−2)/5/0.5 = 3.2 · accuracy = 8/10×100 = 80
  const metrics = computeMetrics(typed, 30000, 'words');
  assert.equal(metrics.correctChars, 8);
  assert.equal(metrics.incorrectChars, 2);
  assert.equal(metrics.rawWpm, 4);
  assert.equal(metrics.netWpm, 3.2);
  assert.equal(metrics.accuracy, 80);
});

// --- Battery 3: extra chars past the buffer end ------------------------------
check('Battery 3: 5 correct + 5 extra in 60 s → raw 2.0 / net 1.0 / accuracy 50', () => {
  // Time mode keeps the run alive past the buffer end, so overflow keys land
  // as extra chars (each one also bumps errorsTotal).
  const typed = typeKeys('abcde', ['a', 'b', 'c', 'd', 'e', 'x', 'y', 'z', 'w', 'v'], 'time');
  // correct 5 · extra 5 · entries 10 · errorsTotal 5 · 60 000 ms = 1 min
  // raw = 10/5/1 = 2.0 · net = (10−5)/5/1 = 1.0 · accuracy = 5/10×100 = 50
  const metrics = computeMetrics(typed, 60000, 'time');
  assert.equal(metrics.correctChars, 5);
  assert.equal(metrics.extraChars, 5);
  assert.equal(metrics.rawWpm, 2);
  assert.equal(metrics.netWpm, 1);
  assert.equal(metrics.accuracy, 50);
  assert.equal(typed.errorsTotal, 5);
  assert.equal(metrics.missedChars, 0, 'time mode never counts missed chars');
});

// --- Battery 4: corrected error ---------------------------------------------
check('Battery 4: corrected mistake in 60 s → raw 1.0 / net 1.0 / accuracy 100', () => {
  // 'x' mistypes 'b', Backspace rewinds it to pending, then retyped correctly.
  const typed = typeKeys('abcde', ['a', 'x', 'Backspace', 'b', 'c', 'd', 'e'], 'words');
  // final states: correct 5 · incorrect 0 · entries 5 · 60 000 ms = 1 min
  // raw = 5/5/1 = 1.0 · net = 5/5/1 = 1.0 · accuracy = 5/5×100 = 100
  const metrics = computeMetrics(typed, 60000, 'words');
  assert.equal(metrics.correctChars, 5);
  assert.equal(metrics.incorrectChars, 0);
  assert.equal(metrics.rawWpm, 1);
  assert.equal(metrics.netWpm, 1);
  assert.equal(metrics.accuracy, 100);
  assert.equal(typed.errorsTotal, 1, 'errorsTotal is cumulative and never decremented');
});

// --- Battery 5: word-boundary extra + mode-specific counting -----------------
check('Battery 5: word-boundary extra in 60 s → raw 1.0 / net 0.8 / accuracy 80; missedChars per mode', () => {
  // Target "ab cd"; 'x' typed where a space separates words → extra inserted
  // before the space (errorsTotal 1), then ' ' and 'c' land correctly.
  const typed = typeKeys('ab cd', ['a', 'b', 'x', ' ', 'c'], 'words');
  // correct 4 ('a','b',' ','c') · extra 1 · entries 5 · pending 1 ('d')
  // raw = 5/5/1 = 1.0 · net = (5−1)/5/1 = 0.8 · accuracy = 4/5×100 = 80
  const words = computeMetrics(typed, 60000, 'words');
  assert.equal(words.correctChars, 4);
  assert.equal(words.extraChars, 1);
  assert.equal(words.rawWpm, 1);
  assert.equal(words.netWpm, 0.8);
  assert.equal(words.accuracy, 80);
  // Mode-specific counting: only time mode drops the untyped tail.
  assert.equal(computeMetrics(typed, 60000, 'time').missedChars, 0);
  for (const mode of NON_TIME_MODES) {
    assert.equal(computeMetrics(typed, 60000, mode).missedChars, 1, `${mode} counts the pending tail`);
  }
});

// --- Battery 6: net-WPM clamp and accuracy floor ----------------------------
check('Battery 6: single wrong key in 60 s → raw 0.2 / net 0 (clamped) / accuracy 0', () => {
  const typed = typeKeys('a', ['x'], 'words');
  // incorrect 1 · entries 1 · 60 000 ms = 1 min
  // raw = 1/5/1 = 0.2 · net = max(0, (1−1)/5/1) = 0 · accuracy = 0/1×100 = 0
  const metrics = computeMetrics(typed, 60000, 'words');
  assert.equal(metrics.rawWpm, 0.2);
  assert.equal(metrics.netWpm, 0);
  assert.equal(metrics.accuracy, 0);
});

// --- Battery 7: zero-entry edge + elapsed guard ------------------------------
check('Battery 7: untouched run → raw 0 / net 0 / accuracy 100; zero-elapsed guard', () => {
  const untouched = initTest('abcde', { mode: 'words' });
  const metrics = computeMetrics(untouched, 60000, 'words');
  assert.equal(metrics.rawWpm, 0);
  assert.equal(metrics.netWpm, 0);
  assert.equal(metrics.accuracy, 100, 'empty denominator defaults to 100');
  assert.equal(rawWpmAt(10, 0), 0, 'rawWpmAt guards elapsedMs ≤ 0');
  assert.equal(netWpmAt(10, 2, 0), 0, 'netWpmAt guards elapsedMs ≤ 0');
});

// --- Battery 8: mode-specific completion ------------------------------------
check('Battery 8: completion is mode-specific (timer vs buffer exhaustion)', () => {
  const exhausted = typeKeys('abc', ['a', 'b', 'c'], 'time');
  assert.equal(exhausted.phase, 'running', 'time mode never completes on buffer exhaustion');
  const running: TypingSnapshot = { ...exhausted, phase: 'running' };
  assert.equal(isComplete(running, { mode: 'time', time: 15 }, 14999), false, 'not done before the budget');
  assert.equal(isComplete(running, { mode: 'time', time: 15 }, 15000), true, 'done at the budget');

  for (const mode of NON_TIME_MODES) {
    const done = typeKeys('abc', ['a', 'b', 'c'], mode);
    assert.equal(done.phase, 'finished', `${mode} finishes when the buffer is consumed`);
    assert.equal(isComplete(done, { mode }, 1000), true);
  }
});

// --- Battery 9: restart semantics (Esc / Tab+Enter → reset) ------------------
check('Battery 9: restart clears the run and a new run scores independently', () => {
  const store = useTypingStore;
  store.getState().initTest(
    'aaa bbb',
    { text: 'aaa bbb', status: 'ready', source: 'local' },
    { mode: 'words', words: 10 },
  );
  store.getState().applyKey('a');
  store.getState().applyKey('z'); // incorrect → errorsTotal 1
  store.getState().pushSecond(1, 1000);
  assert.equal(store.getState().snapshot.errorsTotal, 1);

  const versionBefore = store.getState().textVersion;
  store.getState().reset(); // both Esc and Tab+Enter land here (useTypingEngine)
  const after = store.getState();
  assert.equal(after.snapshot.phase, 'idle');
  assert.equal(after.snapshot.chars.length, 0);
  assert.equal(after.snapshot.currentIndex, 0);
  assert.equal(after.snapshot.errorsTotal, 0);
  assert.equal(after.snapshot.startedAt, null);
  assert.equal(after.perSecond.length, 0, 'per-second samples cleared');
  assert.equal(after.source, null);
  assert.equal(after.textVersion, versionBefore + 1, 'a fresh text is requested');

  // The restarted run must score independently of the aborted one.
  store.getState().initTest(
    'bbb ccc',
    { text: 'bbb ccc', status: 'ready', source: 'local' },
    { mode: 'words', words: 10 },
  );
  store.getState().applyKey('b');
  const fresh = store.getState();
  assert.equal(fresh.snapshot.errorsTotal, 0, 'error counter starts over');
  assert.notEqual(fresh.snapshot.startedAt, null, 'clock restarts on the first key');
});

console.log(`\nAll scoring battery values green (${ALL_MODES.length} modes covered).`);
