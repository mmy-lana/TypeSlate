import { isTestRecord, type TestRecord } from './types';

const STORAGE_KEY = 'typeslate.history.v1';

/** Safe localStorage read: corrupt/absent payloads degrade to an empty list. */
export function loadHistory(): TestRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const records = parsed.filter(isTestRecord);
    if (records.length !== parsed.length) {
      console.warn('[typeslate] dropped invalid history entries');
    }
    return records;
  } catch (reason) {
    console.warn('[typeslate] failed to load history', reason);
    return [];
  }
}

/** Keep full per-second data only for the newest records; older rows are pruned. */
export const KEEP_FULL_PER_SECOND = 20;

/**
 * Bound what gets persisted so long histories stay far below the localStorage
 * quota. Scalar stats are preserved for every record; only old `perSecond`
 * arrays are stripped (those rows render "not enough data" in the chart).
 * Records are newest-first by convention (useTestHistory sorts on add/merge).
 */
export function pruneForStorage(
  records: readonly TestRecord[],
  keepFull = KEEP_FULL_PER_SECOND,
): TestRecord[] {
  return records.map((record, index) => (index < keepFull ? record : { ...record, perSecond: [] }));
}

/** Safe localStorage write with quota guard; reports success/failure. */
export function saveHistory(records: readonly TestRecord[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruneForStorage(records)));
    return true;
  } catch (reason) {
    console.warn('[typeslate] failed to persist history', reason);
    return false;
  }
}