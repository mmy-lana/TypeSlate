import type { TestConfig, TestMode } from '../config/types';
import { SPACE_CHAR } from './constants';
import type { CharState, TypingSnapshot } from './types';

/**
 * Collapse every whitespace run to a single space and trim edges, so typing
 * only ever deals with plain characters and single space separators.
 */
export function normalizeText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function initTest(text: string, _config: TestConfig): TypingSnapshot {
  const normalized = normalizeText(text);
  const chars: CharState[] = [];
  for (const char of normalized) {
    chars.push({ char, status: 'pending' });
  }
  return {
    chars,
    currentIndex: 0,
    errorsTotal: 0,
    errorsBySecond: {},
    phase: 'idle',
    startedAt: null,
    finishedAt: null,
  };
}

function maybeComplete(snapshot: TypingSnapshot, now: number, mode?: TestMode): TypingSnapshot {
  if (snapshot.phase === 'finished') return snapshot;
  if (snapshot.currentIndex < snapshot.chars.length) return snapshot;
  if (mode === 'time') return snapshot; // timer drives completion, not the buffer
  return { ...snapshot, phase: 'finished', finishedAt: now };
}

function applyBackspace(snapshot: TypingSnapshot): TypingSnapshot {
  const { currentIndex, chars } = snapshot;
  if (currentIndex <= 0) return snapshot;

  const nextIndex = currentIndex - 1;
  const char = chars[nextIndex];
  const nextChars = chars.slice();

  if (char.status === 'extra') {
    nextChars.splice(nextIndex, 1);
    return { ...snapshot, chars: nextChars, currentIndex: nextIndex };
  }

  if (char.status === 'incorrect') {
    nextChars[nextIndex] = { ...char, status: 'pending', typed: undefined };
    return { ...snapshot, chars: nextChars, currentIndex: nextIndex };
  }

  if (char.status === 'correct') {
    nextChars[nextIndex] = { ...char, status: 'pending' };
    return { ...snapshot, chars: nextChars, currentIndex: nextIndex };
  }

  return snapshot;
}

/**
 * Pure single-keystroke transition.
 *
 * - Printable chars are validated against the target char:
 *   match → `correct`, mismatch on a letter → `incorrect`,
 *   mismatch on a space (word-boundary overflow) → `extra` inserted before it.
 * - `Backspace` reverts the last typed char (and removes `extra` chars).
 * - The first valid keystroke starts the clock (idle → running).
 * - Reaching the end of the text completes the test (finished), EXCEPT in
 *   `time` mode where the timer drives completion and the buffer is
 *   replenished by the store via `appendText`.
 */
export function applyKey(
  snapshot: TypingSnapshot,
  key: string,
  now: number,
  mode?: TestMode,
): TypingSnapshot {
  if (snapshot.phase === 'finished') return snapshot;

  const startedAt = snapshot.startedAt ?? now;
  const phase = snapshot.phase === 'idle' ? 'running' : snapshot.phase;
  const base: TypingSnapshot = { ...snapshot, phase, startedAt };

  if (key === 'Backspace') return applyBackspace(base);
  if (key.length !== 1) return base;

  const chars = base.chars.slice();
  const currentIndex = base.currentIndex;

  // Text fully consumed — the keystroke is an extra character.
  if (currentIndex >= chars.length) {
    chars.push({ char: key, status: 'extra', typed: key });
    return maybeComplete(
      { ...base, chars, currentIndex: currentIndex + 1, errorsTotal: base.errorsTotal + 1 },
      now,
      mode,
    );
  }

  const target = chars[currentIndex];

  if (key === target.char) {
    chars[currentIndex] = { ...target, status: 'correct' };
    return maybeComplete({ ...base, chars, currentIndex: currentIndex + 1 }, now, mode);
  }

  // Word-boundary overflow: a letter typed where a space separates words.
  if (target.char === SPACE_CHAR) {
    chars.splice(currentIndex, 0, { char: key, status: 'extra', typed: key });
    return maybeComplete(
      { ...base, chars, currentIndex: currentIndex + 1, errorsTotal: base.errorsTotal + 1 },
      now,
      mode,
    );
  }

  chars[currentIndex] = { ...target, status: 'incorrect', typed: key };
  return maybeComplete(
    { ...base, chars, currentIndex: currentIndex + 1, errorsTotal: base.errorsTotal + 1 },
    now,
    mode,
  );
}

/**
 * Completion conditions: all text consumed (non-time modes), or the time
 * budget elapsed (time mode only, driven by the timer).
 */
export function isComplete(snapshot: TypingSnapshot, config: TestConfig, elapsedMs: number): boolean {
  if (snapshot.phase === 'finished') return true;
  if (config.mode === 'time') {
    return config.time !== undefined && elapsedMs >= config.time * 1000;
  }
  return snapshot.currentIndex >= snapshot.chars.length;
}

/**
 * Continue a running test with fresh text. Appended chars are `pending`
 * (muted, visually continuous), and `phase`/`currentIndex`/`errors` are
 * untouched — used by time mode to replenish the buffer before exhaustion.
 */
export function appendText(snapshot: TypingSnapshot, extra: string): TypingSnapshot {
  const normalized = normalizeText(extra);
  if (normalized.length === 0) return snapshot;
  const chars = snapshot.chars.slice();
  const last = chars[chars.length - 1];
  if (last !== undefined && last.char !== SPACE_CHAR) {
    chars.push({ char: SPACE_CHAR, status: 'pending' }); // separator if cut mid-word
  }
  for (const ch of normalized) chars.push({ char: ch, status: 'pending' });
  return { ...snapshot, chars };
}