import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';
import { ImportExportBar } from './ImportExportBar';
import { formatDateTime, formatNumber, formatPercent, formatWpm } from '../lib/format';
import type { TestMode } from '../features/config/types';
import type { UseTestHistoryResult } from '../features/history/hooks/useTestHistory';

export interface StatsModalProps {
  open: boolean;
  onClose: () => void;
  history: UseTestHistoryResult;
}

const MODE_LABELS: Record<TestMode, string> = {
  time: 'Time',
  words: 'Words',
  quote: 'Quote',
  paragraph: 'Paragraph',
  numbers: 'Numbers',
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapFocus(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.offsetParent !== null,
  );
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement as HTMLElement | null;

  if (event.shiftKey && (active === first || !container.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !container.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * History/stats dialog. Mobile: full-screen bottom sheet with card list.
 * Desktop: centered `max-w-3xl` dialog with a real table. Esc and backdrop
 * clicks close it; focus is trapped while open; body scroll is locked.
 */
export function StatsModal({ open, onClose, history }: StatsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (dialog) trapFocus(event, dialog);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    const focusTarget = dialog?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    focusTarget?.focus();

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const { records, stats } = history;
  const summary = [
    { label: 'Total tests', value: formatNumber(stats.totalTests) },
    { label: 'Best WPM', value: formatWpm(stats.bestWpm) },
    { label: 'Avg accuracy', value: `${formatPercent(stats.avgAccuracy)}%` },
    { label: 'Avg WPM', value: formatWpm(stats.avgWpm) },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-bg/70 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-modal-title"
        className="flex max-h-[100dvh] w-full flex-col overflow-y-auto overscroll-contain border-t border-surface bg-surface shadow-2xl sm:max-h-[85dvh] sm:max-w-3xl sm:rounded-2xl sm:border"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-surface-2 bg-surface/95 px-4 py-3 backdrop-blur sm:px-6">
          <h2 id="stats-modal-title" className="text-base font-semibold text-text">
            Test history
          </h2>
          <IconButton aria-label="Close statistics" size="sm" onClick={onClose}>
            <X aria-hidden="true" className="h-5 w-5" />
          </IconButton>
        </header>

        <div className="flex flex-col gap-5 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
          {history.saveError && (
            <p
              role="alert"
              className="rounded-lg border border-incorrect/40 bg-incorrect/10 px-3 py-2 text-xs text-incorrect"
            >
              History could not be saved — browser storage is full. Export and clear older records.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {summary.map((item) => (
              <div key={item.label} className="flex flex-col gap-0.5 rounded-lg border border-surface-2 bg-bg/40 px-3 py-2">
                <span className="text-xs text-text-dim">{item.label}</span>
                <span className="tnum font-mono text-xl text-text">{item.value}</span>
              </div>
            ))}
          </div>

          <ImportExportBar history={history} />

          {records.length === 0 ? (
            <div className="flex flex-col items-center gap-1 py-8 text-center">
              <p className="text-sm text-text-muted">No completed tests yet.</p>
              <p className="text-xs text-text-dim">Finish a test and it will be saved here.</p>
            </div>
          ) : (
            <>
              {/* Mobile: card list */}
              <ul className="flex flex-col gap-2 sm:hidden">
                {records.map((record) => (
                  <li key={record.id} className="rounded-lg border border-surface-2 bg-bg/40 px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="tnum font-mono text-lg text-accent">
                        {formatWpm(record.wpm)} WPM
                      </span>
                      <span className="text-xs text-text-dim">{formatDateTime(record.completedAt)}</span>
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      {MODE_LABELS[record.mode] ?? record.mode} · {formatNumber(record.durationSec, { maximumFractionDigits: 0 })}s ·{' '}
                      {formatPercent(record.accuracy)}% accuracy
                    </p>
                  </li>
                ))}
              </ul>

              {/* Desktop: real table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full text-sm">
                  <caption className="sr-only">Saved typing test records</caption>
                  <thead>
                    <tr className="border-b border-surface-2 text-left text-xs uppercase tracking-wider text-text-dim">
                      <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                      <th scope="col" className="py-2 pr-3 font-medium">Mode</th>
                      <th scope="col" className="py-2 pr-3 font-medium">Duration</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">WPM</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Raw</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Accuracy</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Consistency</th>
                      <th scope="col" className="py-2 text-right font-medium">Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id} className="scroll-mt-2 border-b border-surface">
                        <td className="py-2 pr-3 whitespace-nowrap text-text-muted">
                          {formatDateTime(record.completedAt)}
                        </td>
                        <td className="py-2 pr-3 text-text">{MODE_LABELS[record.mode] ?? record.mode}</td>
                        <td className="tnum py-2 pr-3 text-text-muted">
                          {formatNumber(record.durationSec, { maximumFractionDigits: 0 })}s
                        </td>
                        <td className="tnum py-2 pr-3 text-right text-accent">{formatWpm(record.wpm)}</td>
                        <td className="tnum py-2 pr-3 text-right text-text">{formatWpm(record.rawWpm)}</td>
                        <td className="tnum py-2 pr-3 text-right text-text">
                          {formatPercent(record.accuracy)}%
                        </td>
                        <td className="tnum py-2 pr-3 text-right text-text">
                          {formatPercent(record.consistency)}%
                        </td>
                        <td className="tnum py-2 text-right text-text">{formatNumber(record.errorsTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}