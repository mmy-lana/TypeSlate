import type { TestConfig, TestMode } from '../config/types';
import type { Metrics, PerSecondSample, TextSource, TextSourceResult, TypingSnapshot } from '../typing/types';

export interface TestRecord {
  id: string;
  completedAt: number;
  mode: TestMode;
  config: { time?: number; words?: number };
  source: TextSource;
  targetChars: number;
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  errorsTotal: number;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  perSecond: PerSecondSample[];
}

export interface HistoryStats {
  totalTests: number;
  bestWpm: number;
  avgAccuracy: number;
  avgWpm: number;
}

export interface HistoryFile {
  app: 'typeslate';
  version: 1;
  records: TestRecord[];
}

export function isTestRecord(value: unknown): value is TestRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.completedAt === 'number' &&
    typeof record.mode === 'string' &&
    typeof record.source === 'string' &&
    typeof record.targetChars === 'number' &&
    typeof record.correctChars === 'number' &&
    typeof record.incorrectChars === 'number' &&
    typeof record.extraChars === 'number' &&
    typeof record.missedChars === 'number' &&
    typeof record.errorsTotal === 'number' &&
    typeof record.durationSec === 'number' &&
    typeof record.wpm === 'number' &&
    typeof record.rawWpm === 'number' &&
    typeof record.accuracy === 'number' &&
    typeof record.consistency === 'number' &&
    Array.isArray(record.perSecond)
  );
}

/** Build a persisted record from a finished test's store state. */
export function buildTestRecord(
  snapshot: TypingSnapshot,
  perSecond: readonly PerSecondSample[],
  source: TextSourceResult,
  config: TestConfig,
  metrics: Metrics,
  elapsedMs: number,
): TestRecord {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `ts-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    completedAt: snapshot.finishedAt ?? Date.now(),
    mode: config.mode,
    config: { time: config.time, words: config.words },
    source: source.source,
    targetChars: snapshot.chars.length,
    correctChars: metrics.correctChars,
    incorrectChars: metrics.incorrectChars,
    extraChars: metrics.extraChars,
    missedChars: metrics.missedChars,
    errorsTotal: snapshot.errorsTotal,
    durationSec: elapsedMs / 1000,
    wpm: metrics.netWpm,
    rawWpm: metrics.rawWpm,
    accuracy: metrics.accuracy,
    consistency: metrics.consistency,
    perSecond: [...perSecond],
  };
}

export function isHistoryFile(value: unknown): value is HistoryFile {
  if (typeof value !== 'object' || value === null) return false;
  const file = value as Record<string, unknown>;
  return (
    file.app === 'typeslate' &&
    file.version === 1 &&
    Array.isArray(file.records) &&
    file.records.every(isTestRecord)
  );
}