import type { HistoryFile, HistoryStats, TestRecord } from './types';
import { isHistoryFile } from './types';

export const EXPORT_FILENAME = 'typeslate-history.json';

/** Wrap records in the versioned export envelope. */
export function createHistoryFile(records: readonly TestRecord[]): HistoryFile {
  return { app: 'typeslate', version: 1, records: [...records] };
}

/** Trigger a browser download of the full history file. */
export function downloadHistoryFile(records: readonly TestRecord[]): void {
  const payload = JSON.stringify(createHistoryFile(records), null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = EXPORT_FILENAME;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Parse + merge an imported file. Records are de-duplicated by `id` (existing
 * wins), and the merged list is sorted newest-first. Returns the merged list
 * and how many records were newly added.
 */
export function parseAndMerge(
  existing: readonly TestRecord[],
  raw: string,
): { records: TestRecord[]; added: number } {
  const parsed: unknown = JSON.parse(raw);
  if (!isHistoryFile(parsed)) throw new Error('Not a valid TypeSlate history file');

  const byId = new Map<string, TestRecord>();
  for (const record of existing) byId.set(record.id, record);

  let added = 0;
  for (const record of parsed.records) {
    if (!byId.has(record.id)) {
      byId.set(record.id, record);
      added += 1;
    }
  }

  const records = [...byId.values()].sort((a, b) => b.completedAt - a.completedAt);
  return { records, added };
}

/** Aggregate stats across all saved records. */
export function computeHistoryStats(records: readonly TestRecord[]): HistoryStats {
  if (records.length === 0) {
    return { totalTests: 0, bestWpm: 0, avgAccuracy: 0, avgWpm: 0 };
  }
  const totalTests = records.length;
  const bestWpm = Math.max(...records.map((record) => record.wpm));
  const avgAccuracy = records.reduce((sum, record) => sum + record.accuracy, 0) / totalTests;
  const avgWpm = records.reduce((sum, record) => sum + record.wpm, 0) / totalTests;
  return { totalTests, bestWpm, avgAccuracy, avgWpm };
}