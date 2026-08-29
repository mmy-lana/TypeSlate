import { formatNumber, formatPercent, formatWpm } from '../lib/format';
import type { Metrics } from '../features/typing/types';
import { cn } from '../lib/cn';

export interface ResultSummaryProps {
  metrics: Metrics;
}

function MetricCard({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-lg border border-surface bg-surface/40 px-3 py-4">
      <span className="text-xs font-medium uppercase tracking-wider text-text-dim">{label}</span>
      <span
        className={cn(
          'tnum truncate font-mono text-3xl leading-9',
          accent ? 'text-accent' : 'text-text',
        )}
      >
        {value}
      </span>
    </div>
  );
}

function BreakdownCard({ metrics }: { metrics: Metrics }) {
  const rows = [
    { label: 'Correct', value: metrics.correctChars },
    { label: 'Incorrect', value: metrics.incorrectChars },
    { label: 'Extra', value: metrics.extraChars },
    { label: 'Missed', value: metrics.missedChars },
    { label: 'Total', value: metrics.correctChars + metrics.incorrectChars + metrics.extraChars + metrics.missedChars },
  ];

  return (
    <div className="col-span-2 rounded-lg border border-surface bg-surface/40 px-4 py-4 lg:col-span-3 xl:col-span-4">
      <h2 className="text-xs font-medium uppercase tracking-wider text-text-dim">
        Character breakdown
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
        {rows.map((row) => (
          <div key={row.label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="truncate text-xs text-text-muted">{row.label}</dt>
            <dd className="tnum font-mono text-xl leading-7 text-text">{formatNumber(row.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Post-test metric cards: WPM / Raw WPM / Accuracy / Consistency plus the
 * character breakdown. Mobile: 2×2 cards (breakdown full-width). Desktop:
 * four columns (xl), three columns at lg per PLAN.md §4.
 */
export function ResultSummary({ metrics }: ResultSummaryProps) {
  return (
    <section
      aria-label="Test results"
      className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4"
    >
      <MetricCard label="WPM" value={formatWpm(metrics.netWpm)} accent />
      <MetricCard label="Raw WPM" value={formatWpm(metrics.rawWpm)} />
      <MetricCard label="Accuracy" value={`${formatPercent(metrics.accuracy)}%`} />
      <MetricCard label="Consistency" value={`${formatPercent(metrics.consistency)}%`} />
      <BreakdownCard metrics={metrics} />
    </section>
  );
}