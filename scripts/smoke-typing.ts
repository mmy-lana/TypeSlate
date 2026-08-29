/**
 * Pure-logic smoke test for the typing engine/metrics/sources fixes.
 *
 * Run: pnpm dlx tsx scripts/smoke-typing.ts
 * No DOM required; exits non-zero on the first failed assertion.
 */
import assert from 'node:assert/strict';
import { appendText, applyKey, initTest, isComplete } from '../src/features/typing/engine';
import { buildSample, computeConsistency, computeMetrics, countRemainingWords } from '../src/features/typing/metrics';
import { buildAppendBatch } from '../src/features/typing/sources';
import { useTypingStore } from '../src/features/typing/store/typingStore';
import type { TestRecord } from '../src/features/history/types';
import { isTestRecord } from '../src/features/history/types';
import { KEEP_FULL_PER_SECOND, pruneForStorage } from '../src/features/history/storage';
import type { TypingSnapshot } from '../src/features/typing/types';

function check(name: string, fn: () => void): void {
  fn();
  console.log(`ok - ${name}`);
}

// --- Bug 1.1: computeMetrics mode-aware missedChars -------------------------
check('Bug 1.1: time mode missedChars is zero; words mode reflects pending', () => {
  const snapshot = initTest('alpha beta gamma delta epsilon', { mode: 'time', time: 30 });
  let typed = applyKey(snapshot, 'a', 1000);
  typed = applyKey(typed, 'l', 1000);
  typed = applyKey(typed, 'p', 1000);

  const timeMetrics = computeMetrics(typed, 5000, 'time', []);
  assert.equal(timeMetrics.missedChars, 0, 'time mode missedChars should be 0');

  const wordsMetrics = computeMetrics(typed, 5000, 'words', []);
  const pending = typed.chars.filter((c) => c.status === 'pending').length;
  assert.equal(wordsMetrics.missedChars, pending, 'words mode missedChars should equal pending count');
});

// --- Bug 1.2: per-second error deltas --------------------------------------
check('Bug 1.2: errorsThisSecond is a delta; errors stays cumulative', () => {
  let snapshot = initTest('aaaa bbbb', { mode: 'words', words: 10 });
  snapshot = applyKey(snapshot, 'a', 2000); // correct
  snapshot = applyKey(snapshot, 'a', 2000); // correct
  snapshot = applyKey(snapshot, 'a', 2000); // correct
  snapshot = applyKey(snapshot, 'z', 2000); // incorrect -> errorsTotal 1

  const errorSample = buildSample(snapshot, 2000, 0);
  assert.equal(errorSample.errors, 1, 'cumulative errors as of the error second');
  assert.equal(errorSample.errorsThisSecond, 1, 'delta on the error second is 1');

  snapshot = applyKey(snapshot, ' ', 2500); // correct (space)
  snapshot = applyKey(snapshot, 'b', 3000); // correct
  snapshot = applyKey(snapshot, 'b', 3000); // correct
  const cleanSample = buildSample(snapshot, 3000, 1);
  assert.equal(cleanSample.errorsThisSecond, 0, 'delta is 0 on later clean seconds');
  assert.equal(cleanSample.errors, 1, 'cumulative errors stays monotonic');
});

// --- Bug 1.3: mode-aware completion ----------------------------------------
check('Bug 1.3: time mode never finishes on buffer exhaustion', () => {
  let timeSnap = initTest('abc', { mode: 'time', time: 15 });
  timeSnap = applyKey(timeSnap, 'a', 1000, 'time');
  timeSnap = applyKey(timeSnap, 'b', 1000, 'time');
  timeSnap = applyKey(timeSnap, 'c', 1000, 'time');
  assert.equal(timeSnap.phase, 'running', 'time mode must stay running at buffer end');

  const running: TypingSnapshot = { ...timeSnap, phase: 'running' };
  assert.equal(isComplete(running, { mode: 'time', time: 30 }, 1000), false, 'not complete within budget');
  assert.equal(isComplete(running, { mode: 'time', time: 30 }, 30000), true, 'complete at budget');
});

check('Bug 1.3: words mode still finishes on buffer exhaustion', () => {
  let wordsSnap = initTest('abc', { mode: 'words', words: 10 });
  wordsSnap = applyKey(wordsSnap, 'a', 1000, 'words');
  wordsSnap = applyKey(wordsSnap, 'b', 1000, 'words');
  wordsSnap = applyKey(wordsSnap, 'c', 1000, 'words');
  assert.equal(wordsSnap.phase, 'finished', 'words mode finishes at buffer end');
});

// --- Bug 1.3: appendText + buildAppendBatch --------------------------------
check('Bug 1.3: appendText appends pending chars without disturbing state', () => {
  const base = initTest('hello world', { mode: 'time', time: 30 });
  const extended = appendText(base, 'hello world');
  // 11 chars + 1 leading separator space (last base char is non-space)
  assert.equal(extended.chars.length, base.chars.length + 12);
  assert.equal(extended.currentIndex, base.currentIndex, 'currentIndex untouched');
  assert.equal(extended.phase, base.phase, 'phase untouched');
  assert.equal(extended.errorsTotal, base.errorsTotal, 'errors untouched');
  assert.ok(extended.chars.every((c) => c.status === 'pending'), 'all appended chars pending');

  const spacedBase = initTest('hello ', { mode: 'time', time: 30 });
  const extended2 = appendText(spacedBase, 'world');
  assert.equal(extended2.chars.length, 6 + 5, 'no separator when last base char is a space');

  const empty = appendText(base, '   ');
  assert.equal(empty, base, 'empty/whitespace-only append returns the same snapshot');
});

check('Bug 1.3: buildAppendBatch returns a non-empty, clean word batch', () => {
  const batch = buildAppendBatch({ mode: 'time', time: 30 });
  assert.ok(batch.length > 0, 'batch is non-empty');
  assert.equal(batch, batch.trim(), 'no leading/trailing whitespace');
  assert.equal(batch.split(' ').length, 80, 'default batch is 80 words');
});

// --- countRemainingWords ----------------------------------------------------
check('countRemainingWords counts whole words from an offset', () => {
  const snapshot = initTest('hello world foo', { mode: 'words', words: 10 });
  assert.equal(countRemainingWords(snapshot.chars, 0), 3);
  assert.equal(countRemainingWords(snapshot.chars, 5), 2); // from the space after "hello"
  assert.equal(countRemainingWords(snapshot.chars, 6), 2); // from "world"
});

// --- Phase 2: store wiring ---------------------------------------------------
check('Phase 2: store passes mode to the engine and appends in time mode', () => {
  const store = useTypingStore;
  store.getState().initTest(
    'a b',
    { text: 'a b', status: 'ready', source: 'local' },
    { mode: 'time', time: 30 },
  );
  store.getState().applyKey('a');
  store.getState().applyKey(' ');
  store.getState().applyKey('b');
  const state = store.getState();
  assert.equal(state.snapshot.phase, 'running', 'time mode stays running at buffer end');
  assert.ok(state.snapshot.chars.length > 3, 'buffer was appended before exhaustion');
  assert.ok(state.lastKeyAppliedAt > 0, 'lastKeyAppliedAt tracked');
});

check('Phase 2: store pushSecond feeds the previous error total', () => {
  const store = useTypingStore;
  store.getState().initTest(
    'aaa bbb',
    { text: 'aaa bbb', status: 'ready', source: 'local' },
    { mode: 'time', time: 30 },
  );
  store.getState().applyKey('a'); // correct
  store.getState().applyKey('z'); // incorrect -> errorsTotal 1
  store.getState().pushSecond(1, 1000);
  const s1 = store.getState().perSecond.find((s) => s.second === 1);
  assert.equal(s1?.errorsThisSecond, 1, 'error-second delta is 1');
  assert.equal(s1?.errors, 1, 'cumulative errors as of second 1');

  store.getState().applyKey('a'); // correct
  store.getState().applyKey(' '); // correct
  store.getState().pushSecond(2, 2000);
  const s2 = store.getState().perSecond.find((s) => s.second === 2);
  assert.equal(s2?.errorsThisSecond, 0, 'clean-second delta is 0');
  assert.equal(s2?.errors, 1, 'cumulative errors stays monotonic');
});

// --- Bug 4.1 / 4.2: history validation + pruning ----------------------------
const validRecord: TestRecord = {
  id: 'r1',
  completedAt: 1000,
  mode: 'time',
  config: { time: 30 },
  source: 'local',
  targetChars: 10,
  correctChars: 9,
  incorrectChars: 1,
  extraChars: 0,
  missedChars: 0,
  errorsTotal: 1,
  durationSec: 10,
  wpm: 50,
  rawWpm: 55,
  accuracy: 90,
  consistency: 100,
  perSecond: [
    { second: 0, wpm: 0, rawWpm: 0, errors: 0 },
    { second: 1, wpm: 50, rawWpm: 55, errors: 1, errorsThisSecond: 1 },
  ],
};

check('Bug 4.1: isTestRecord rejects unknown modes/sources/config and bad perSecond', () => {
  assert.equal(isTestRecord(validRecord), true, 'valid record accepted');
  assert.equal(isTestRecord({ ...validRecord, mode: 'weird' }), false, 'unknown mode rejected');
  assert.equal(isTestRecord({ ...validRecord, source: 'bogus' }), false, 'unknown source rejected');
  assert.equal(
    isTestRecord({ ...validRecord, config: { time: 45 } }),
    false,
    'config time outside TIME_OPTIONS rejected',
  );
  assert.equal(
    isTestRecord({ ...validRecord, perSecond: [{ second: 0, wpm: 'x', rawWpm: 0, errors: 0 }] }),
    false,
    'non-numeric perSecond wpm rejected',
  );
  const legacy = { ...validRecord, perSecond: [{ second: 0, wpm: 0, rawWpm: 0, errors: 0 }] };
  assert.equal(isTestRecord(legacy), true, 'legacy perSecond without errorsThisSecond accepted');
});

check('Bug 4.2: pruneForStorage keeps 20 full perSecond and strips older ones', () => {
  const records = Array.from({ length: 25 }, (_, index) => ({
    ...validRecord,
    id: `r${index}`,
    completedAt: index,
  }));
  const pruned = pruneForStorage(records, KEEP_FULL_PER_SECOND);
  assert.equal(pruned[0].perSecond.length, validRecord.perSecond.length, 'newest keeps full perSecond');
  assert.equal(pruned[19].perSecond.length, validRecord.perSecond.length, 'index 19 keeps full perSecond');
  assert.equal(pruned[20].perSecond.length, 0, 'index 20 stripped to []');
  assert.equal(pruned[24].perSecond.length, 0, 'oldest stripped to []');
  assert.equal(pruned[24].wpm, validRecord.wpm, 'scalars preserved on stripped records');
  assert.equal(pruned[24].mode, validRecord.mode, 'mode preserved on stripped records');
});

// --- Bug 3: consistency filters the t=0 baseline (rawWpm 0) sample ----------
check('Bug 3: computeConsistency ignores the second-0 baseline sample', () => {
  // useTimer pushes pushSecond(0,0) -> buildSample -> { second:0, rawWpm:0 }
  // at the start of every test. The old code included it, inflating variance
  // and deflating consistency to ~44%. The fix filters second > 0 first.
  const baseline = buildSample(initTest('a b c d', { mode: 'time', time: 30 }), 0, 0);
  assert.equal(baseline.second, 0, 'baseline is at second 0');
  assert.equal(baseline.rawWpm, 0, 'baseline rawWpm is 0');

  const withBaseline = [
    baseline,
    { second: 1, wpm: 58, rawWpm: 60, errors: 0 },
    { second: 2, wpm: 58, rawWpm: 60, errors: 0 },
    { second: 3, wpm: 58, rawWpm: 60, errors: 0 },
    { second: 4, wpm: 58, rawWpm: 60, errors: 0 },
    { second: 5, wpm: 58, rawWpm: 60, errors: 0 },
  ];
  // Five identical active samples -> coefficient of variation 0 -> 100.
  // (Old code including the t=0 zero would score far below 100.)
  assert.equal(
    computeConsistency(withBaseline),
    100,
    'steady active samples with a t=0 baseline should yield 100 consistency',
  );

  // Fewer than 2 active samples (only second 0 + second 1) -> 100 (insufficient data).
  assert.equal(
    computeConsistency([baseline, { second: 1, wpm: 50, rawWpm: 60, errors: 0 }]),
    100,
    'fewer than 2 active samples returns 100',
  );
});

console.log('\nAll smoke assertions passed.');