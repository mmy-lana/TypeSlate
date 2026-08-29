import { MODES, TIME_OPTIONS, WORD_OPTIONS } from '../config/constants';
import type { TestConfig, TestMode } from '../config/types';
import { TEXT_SOURCES } from '../typing/constants';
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

const MODE_SET = new Set<string>(MODES);
const SOURCE_SET = new Set<string>(TEXT_SOURCES);

/** Per-second sample guard: all metrics numeric, `errorsThisSecond` optional. */
function isPerSecondSample(value: unknown): value is PerSecondSample {
  if (typeof value !== 'object' || value === null) return false;
  const sample = value as Record<string, unknown>;
  return (
    typeof sample.second === 'number' &&
    typeof sample.wpm === 'number' &&
    typeof sample.rawWpm === 'number' &&
    typeof sample.errors === 'number' &&
    (sample.errorsThisSecond === undefined || typeof sample.errorsThisSecond === 'number')
  );
}

/** Config guard: `time`/`words` numbers-or-undefined and, when present, valid options. */
function isRecordConfig(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const config = value as Record<string, unknown>;
  if (config.time !== undefined) {
    if (typeof config.time !== 'number' || !TIME_OPTIONS.includes(config.time)) return false;
  }
  if (config.words !== undefined) {
    if (typeof config.words !== 'number' || !WORD_OPTIONS.includes(config.words)) return false;
  }
  return true;
}

export function isTestRecord(value: unknown): value is TestRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.completedAt === 'number' &&
    typeof record.mode === 'string' &&
    MODE_SET.has(record.mode) &&
    typeof record.source === 'string' &&
    SOURCE_SET.has(record.source) &&
    isRecordConfig(record.config) &&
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
    Array.isArray(record.perSecond) &&
    record.perSecond.every(isPerSecondSample)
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