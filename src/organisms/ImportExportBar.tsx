import { useCallback, useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { Button } from '../atoms/Button';
import { cn } from '../lib/cn';
import type { UseTestHistoryResult } from '../features/history/hooks/useTestHistory';

export interface ImportExportBarProps {
  history: UseTestHistoryResult;
}

interface Feedback {
  kind: 'info' | 'error';
  message: string;
}

/**
 * Export / import / clear controls for the saved history.
 * Import parses + validates + merges (dedupe by id) a `typeslate-history.json`.
 * Clear uses a two-step inline confirmation (destructive-action guard).
 */
export function ImportExportBar({ history }: ImportExportBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const handleExport = useCallback(() => {
    history.exportFile();
    setFeedback({ kind: 'info', message: 'Exported typeslate-history.json.' });
  }, [history]);

  const handleImport = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const added = history.importFile(raw);
        setFeedback(
          added > 0
            ? { kind: 'info', message: `Imported ${added} new record${added === 1 ? '' : 's'}.` }
            : { kind: 'info', message: 'No new records — everything was already in history.' },
        );
        setConfirmingClear(false);
      } catch (reason) {
        const message = reason instanceof Error ? reason.message : 'Import failed.';
        setFeedback({ kind: 'error', message });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [history],
  );

  const handleClear = useCallback(() => {
    if (!confirmingClear) {
      setConfirmingClear(true);
      setFeedback({ kind: 'info', message: 'Click again to confirm clearing all history.' });
      return;
    }
    history.clear();
    setConfirmingClear(false);
    setFeedback({ kind: 'info', message: 'History cleared.' });
  }, [confirmingClear, history]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Button variant="subtle" onClick={handleExport}>
          <Download aria-hidden="true" className="h-4 w-4" />
          Export JSON
        </Button>

        <label className="relative inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md bg-surface-2 px-4 py-2 text-sm font-medium text-text transition-colors duration-150 hover:bg-slate-700 focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-surface active:bg-slate-600">
          <Upload aria-hidden="true" className="h-4 w-4" />
          Import JSON
          <input
            ref={fileInputRef}
            name="history-import"
            type="file"
            accept="application/json,.json"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Import history from a JSON file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file);
            }}
          />
        </label>

        <Button
          variant="ghost"
          onClick={handleClear}
          className={cn(confirmingClear && 'text-incorrect hover:text-incorrect')}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
          {confirmingClear ? 'Confirm clear' : 'Clear history'}
        </Button>
      </div>

      {feedback && (
        <p
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'text-xs',
            feedback.kind === 'error' ? 'text-incorrect' : 'text-text-muted',
          )}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}