import { useMemo } from 'react';
import { BarChart3, RotateCcw } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';
import { Tooltip } from '../atoms/Tooltip';
import { ResultSummary } from '../organisms/ResultSummary';
import { WpmChart } from '../organisms/WpmChart';
import { useTypingStore } from '../features/typing/store/typingStore';
import { computeMetrics } from '../features/typing/metrics';
import { formatNumber } from '../lib/format';
import type { TextSource } from '../features/typing/types';

export interface ResultTemplateProps {
  onRestart: () => void;
  onOpenStats?: () => void;
}

const KBD_CLASS =
  'inline-flex items-center rounded border border-surface-2 bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] leading-none text-text';

const RESTART_TOOLTIP = (
  <span className="inline-flex items-center gap-1">
    <span>Restart test</span>
    <span>(</span>
    <kbd className={KBD_CLASS}>Esc</kbd>
    <span>or</span>
    <kbd className={KBD_CLASS}>Tab</kbd>
    <span>+</span>
    <kbd className={KBD_CLASS}>Enter</kbd>
    <span>)</span>
  </span>
);

const SOURCE_LABELS: Record<TextSource, string> = {
  local: 'Local word list',
  quotes: 'dummyjson quote',
  wiki: 'Wikipedia summary',
  numbers: 'Number drill',
  fallback: 'Offline fallback list',
};

/**
 * Post-test screen: metric cards, WPM-over-time chart, and source/mode meta.
 * Metrics and per-second samples are read straight from the store snapshot.
 */
export function ResultTemplate({ onRestart, onOpenStats }: ResultTemplateProps) {
  const snapshot = useTypingStore((state) => state.snapshot);
  const perSecond = useTypingStore((state) => state.perSecond);
  const source = useTypingStore((state) => state.source);
  const config = useTypingStore((state) => state.config);

  const metrics = useMemo(() => {
    if (snapshot.startedAt === null || snapshot.finishedAt === null || config === null) return null;
    const elapsedMs = Math.max(0, snapshot.finishedAt - snapshot.startedAt);
    return computeMetrics(snapshot, elapsedMs, config.mode, perSecond);
  }, [snapshot, config, perSecond]);

  if (metrics === null || source === null || config === null) return null;

  // Time mode: the configured budget (15/30/60) is the true duration —
  // Math.round(elapsedMs/1000) would reflect setInterval drift (e.g. a 30s
  // test ending at ~30.5s → "31s"). All other modes vary by text length, so
  // they keep the rounded elapsed time.
  const durationSec =
    config.mode === 'time' && config.time !== undefined
      ? config.time
      : Math.round(metrics.elapsedMs / 1000);

  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col gap-6 bg-bg px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))]"
    >
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
        <p className="text-xl font-bold tracking-tight text-text">
          Type<span className="text-accent">Slate</span>
        </p>
        <div className="flex items-center gap-1">
          {onOpenStats && (
            <IconButton aria-label="Open test statistics" size="sm" onClick={onOpenStats}>
              <BarChart3 aria-hidden="true" className="h-5 w-5" />
            </IconButton>
          )}
          <Tooltip side="bottom" align="end" content={RESTART_TOOLTIP}>
            <IconButton aria-label="Restart test" size="sm" onClick={onRestart}>
              <RotateCcw aria-hidden="true" className="h-5 w-5" />
            </IconButton>
          </Tooltip>
        </div>
      </header>

      <h1 className="mx-auto w-full max-w-4xl text-balance text-center text-sm font-medium uppercase tracking-widest text-text-dim">
        Test complete
      </h1>

      <ResultSummary metrics={metrics} />
      <WpmChart samples={perSecond} />

      <p className="mx-auto w-full max-w-4xl text-balance text-center text-xs text-text-dim">
        Mode <span className="text-text-muted">{config.mode}</span>
        {config.mode !== 'quote' && config.mode !== 'paragraph' ? (
          <>
            {' '}
            ·{' '}
            <span className="text-text-muted">
              {config.mode === 'time' ? `${formatNumber(config.time ?? 30)}s` : `${formatNumber(config.words ?? 0)} words`}
            </span>
          </>
        ) : null}
        {' '}· Source <span className="text-text-muted">{SOURCE_LABELS[source.source]}</span>
        {' '}· Duration <span className="text-text-muted">{formatNumber(durationSec)}s</span>
      </p>

      <footer className="mx-auto w-full max-w-4xl text-center">
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 py-2 text-sm font-medium text-slate-950 transition-colors duration-150 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          Try again
        </button>
      </footer>
    </main>
  );
}