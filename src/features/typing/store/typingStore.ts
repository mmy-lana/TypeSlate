import { create } from 'zustand';
import type { TestConfig } from '../../config/types';
import { APPEND_THRESHOLD_CHARS } from '../constants';
import { appendText, applyKey as engineApplyKey, initTest as engineInitTest } from '../engine';
import { appendSample, buildSample } from '../metrics';
import { buildAppendBatch } from '../sources';
import type { PerSecondSample, TextSourceResult, TypingSnapshot } from '../types';

export interface TypingStore {
  snapshot: TypingSnapshot;
  perSecond: PerSecondSample[];
  source: TextSourceResult | null;
  config: TestConfig | null;
  /** Bumped whenever a fresh text source is wanted (config change / reset). */
  textVersion: number;
  /** Latest clock sample (absolute `performance.now()`) for pure live stats. */
  nowMs: number;
  /** Timestamp of the last applied key — mobile input dedupe guard (§2.7). */
  lastKeyAppliedAt: number;
  initTest: (text: string, source: TextSourceResult, config: TestConfig) => void;
  applyKey: (key: string) => void;
  pushSecond: (second: number, elapsedMs: number) => void;
  finish: (elapsedMs: number) => void;
  reset: () => void;
  requestNewText: () => void;
}

function emptySnapshot(): TypingSnapshot {
  return {
    chars: [],
    currentIndex: 0,
    errorsTotal: 0,
    errorsBySecond: {},
    phase: 'idle',
    startedAt: null,
    finishedAt: null,
  };
}

/**
 * Thin Zustand store over the pure engine in `../engine`. Only this store is
 * allowed to transition state; components subscribe to slices to re-render on
 * exactly the data they read (caret, live stats, chart, …).
 */
export const useTypingStore = create<TypingStore>((set, get) => ({
  snapshot: emptySnapshot(),
  perSecond: [],
  source: null,
  config: null,
  textVersion: 0,
  nowMs: 0,
  lastKeyAppliedAt: 0,

  initTest: (text, source, config) => {
    set({
      snapshot: engineInitTest(text, config),
      perSecond: [],
      source,
      config,
      nowMs: 0,
      lastKeyAppliedAt: 0,
    });
  },

  applyKey: (key) => {
    const { snapshot, perSecond, config } = get();
    if (snapshot.phase === 'finished') return;
    const now = performance.now();
    const mode = config?.mode;
    let next = engineApplyKey(snapshot, key, now, mode);
    const patches: Partial<TypingStore> = { snapshot: next, nowMs: now, lastKeyAppliedAt: now };
    if (next.phase === 'finished' && next.startedAt !== null) {
      const elapsedMs = Math.max(0, (next.finishedAt ?? now) - next.startedAt);
      const prev = next.errorsBySecond[Math.floor(elapsedMs / 1000) - 1] ?? 0;
      patches.perSecond = appendSample(perSecond, buildSample(next, elapsedMs, prev));
    }
    // Time mode: replenish the buffer before the typist reaches the end.
    if (mode === 'time' && next.phase !== 'finished') {
      const remaining = next.chars.length - next.currentIndex;
      if (remaining < APPEND_THRESHOLD_CHARS) {
        next = appendText(next, buildAppendBatch(config!));
        patches.snapshot = next;
      }
    }
    set(patches);
  },

  pushSecond: (second, elapsedMs) => {
    const { snapshot, perSecond } = get();
    if (snapshot.phase !== 'running') return;
    const prev = snapshot.errorsBySecond[second - 1] ?? 0;
    const sample = buildSample(snapshot, elapsedMs, prev);
    set({
      snapshot: { ...snapshot, errorsBySecond: { ...snapshot.errorsBySecond, [second]: snapshot.errorsTotal } },
      perSecond: appendSample(perSecond, sample),
      nowMs: performance.now(),
    });
  },

  finish: (elapsedMs) => {
    const { snapshot, perSecond } = get();
    if (snapshot.phase !== 'running') return;
    const now = performance.now();
    const finished: TypingSnapshot = { ...snapshot, phase: 'finished', finishedAt: now };
    const second = Math.floor(Math.max(0, elapsedMs) / 1000);
    const prev = snapshot.errorsBySecond[second - 1] ?? 0;
    set({
      snapshot: finished,
      perSecond: appendSample(perSecond, buildSample(finished, Math.max(0, elapsedMs), prev)),
      nowMs: now,
    });
  },

  reset: () => {
    set({ snapshot: emptySnapshot(), perSecond: [], source: null, nowMs: 0, lastKeyAppliedAt: 0 });
    get().requestNewText();
  },

  requestNewText: () => {
    set((state) => ({ textVersion: state.textVersion + 1 }));
  },
}));