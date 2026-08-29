import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTypingEngine } from '../features/typing/hooks/useTypingEngine';
import { useTestHistory } from '../features/history/hooks/useTestHistory';
import { useTypingStore } from '../features/typing/store/typingStore';
import { computeMetrics } from '../features/typing/metrics';
import { buildTestRecord } from '../features/history/types';
import { StatsModal } from '../organisms/StatsModal';
import { TypingTemplate } from '../templates/TypingTemplate';

/**
 * Code-split the result screen: Recharts only loads when a test finishes,
 * keeping the initial bundle lean.
 */
const ResultTemplate = lazy(async () => {
  const { ResultTemplate: Component } = await import('../templates/ResultTemplate');
  return { default: Component };
});

/**
 * "/" route. Owns the global keydown listener, the stats modal (shared state),
 * and history persistence — exactly one record per finished test, keyed by
 * `snapshot.finishedAt`. Announces phase changes via `aria-live`.
 */
export function TestRoute() {
  const phase = useTypingStore((state) => state.snapshot.phase);
  const snapshot = useTypingStore((state) => state.snapshot);
  const perSecond = useTypingStore((state) => state.perSecond);
  const source = useTypingStore((state) => state.source);
  const config = useTypingStore((state) => state.config);
  const reset = useTypingStore((state) => state.reset);

  const history = useTestHistory();
  const [statsOpen, setStatsOpen] = useState(false);
  const openStats = useCallback(() => setStatsOpen(true), []);
  const closeStats = useCallback(() => setStatsOpen(false), []);
  const savedKeyRef = useRef<number | null>(null);

  const { isActive } = useTypingEngine({ enabled: !statsOpen });
  const isFinished = phase === 'finished';

  // Persist one record per finished test.
  useEffect(() => {
    if (phase !== 'finished' || source === null || config === null) return;
    const key = snapshot.finishedAt;
    if (key === null || savedKeyRef.current === key) return;
    savedKeyRef.current = key;

    const elapsedMs = Math.max(0, key - (snapshot.startedAt ?? key));
    const metrics = computeMetrics(snapshot, elapsedMs, config.mode, perSecond);
    history.add(buildTestRecord(snapshot, perSecond, source, config, metrics, elapsedMs));
  }, [phase, snapshot, perSecond, source, config, history]);

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {isFinished ? 'Test finished. See your results.' : phase === 'running' ? 'Test started.' : ''}
      </div>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-bg">
            <p className="text-sm text-text-dim">Loading…</p>
          </div>
        }
      >
        {isFinished ? (
          <ResultTemplate onRestart={reset} onOpenStats={openStats} />
        ) : (
          <TypingTemplate isActive={isActive} onOpenStats={openStats} />
        )}
      </Suspense>
      <StatsModal open={statsOpen} onClose={closeStats} history={history} />
    </>
  );
}