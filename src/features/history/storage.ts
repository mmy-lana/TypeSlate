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

/** Safe localStorage write with quota guard; reports success/failure. */
export function saveHistory(records: readonly TestRecord[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    return true;
  } catch (reason) {
    console.warn('[typeslate] failed to persist history', reason);
    return false;
  }
}