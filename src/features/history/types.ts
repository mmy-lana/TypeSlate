import type { TestMode } from '../config/types';
import type { PerSecondSample, TextSource } from '../typing/types';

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