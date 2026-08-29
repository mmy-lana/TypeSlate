import { useCallback, useMemo, useState } from 'react';
import {
  computeHistoryStats,
  downloadHistoryFile,
  parseAndMerge,
} from '../exportImport';
import { loadHistory, saveHistory } from '../storage';
import type { HistoryStats, TestRecord } from '../types';

export interface UseTestHistoryResult {
  records: TestRecord[];
  add: (record: TestRecord) => void;
  clear: () => void;
  exportFile: () => void;
  importFile: (raw: string) => number;
  stats: HistoryStats;
}

/** History persisted to localStorage with import/export and derived stats. */
export function useTestHistory(): UseTestHistoryResult {
  const [records, setRecords] = useState<TestRecord[]>(() => loadHistory());

  const add = useCallback((record: TestRecord) => {
    setRecords((previous) => {
      const deduped = previous.filter((existing) => existing.id !== record.id);
      const next = [...deduped, record].sort((a, b) => b.completedAt - a.completedAt);
      saveHistory(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setRecords([]);
    saveHistory([]);
  }, []);

  const exportFile = useCallback(() => {
    downloadHistoryFile(records);
  }, [records]);

  const importFile = useCallback(
    (raw: string): number => {
      const { records: merged, added } = parseAndMerge(records, raw);
      setRecords(merged);
      saveHistory(merged);
      return added;
    },
    [records],
  );

  const stats = useMemo<HistoryStats>(() => computeHistoryStats(records), [records]);

  return { records, add, clear, exportFile, importFile, stats };
}