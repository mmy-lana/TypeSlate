import { create } from 'zustand';
import type { TestConfig } from '../../config/types';
import { applyKey as engineApplyKey, initTest as engineInitTest } from '../engine';
import { appendSample, buildSample } from '../metrics';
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

  initTest: (text, source, config) => {
    set({ snapshot: engineInitTest(text, config), perSecond: [], source, config, nowMs: 0 });
  },

  applyKey: (key) => {
    const { snapshot, perSecond } = get();
    if (snapshot.phase === 'finished') return;
    const now = performance.now();
    const next = engineApplyKey(snapshot, key, now);
    const patches: Partial<TypingStore> = { snapshot: next, nowMs: now };
    if (next.phase === 'finished' && next.startedAt !== null) {
      const elapsedMs = Math.max(0, (next.finishedAt ?? now) - next.startedAt);
      patches.perSecond = appendSample(perSecond, buildSample(next, elapsedMs));
    }
    set(patches);
  },

  pushSecond: (second, elapsedMs) => {
    const { snapshot, perSecond } = get();
    if (snapshot.phase !== 'running') return;
    const sample = buildSample(snapshot, elapsedMs);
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
    set({
      snapshot: finished,
      perSecond: appendSample(perSecond, buildSample(finished, Math.max(0, elapsedMs))),
      nowMs: now,
    });
  },

  reset: () => {
    set({ snapshot: emptySnapshot(), perSecond: [], source: null, nowMs: 0 });
    get().requestNewText();
  },

  requestNewText: () => {
    set((state) => ({ textVersion: state.textVersion + 1 }));
  },
}));