import { lazy, Suspense } from 'react';
import { useTypingEngine } from '../features/typing/hooks/useTypingEngine';
import { useTypingStore } from '../features/typing/store/typingStore';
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
 * "/" route. Owns the global keydown listener, switches between the typing
 * and result templates on `phase`, and announces phase changes via `aria-live`.
 */
export function TestRoute() {
  const phase = useTypingStore((state) => state.snapshot.phase);
  const reset = useTypingStore((state) => state.reset);
  const { isActive } = useTypingEngine();
  const isFinished = phase === 'finished';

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
        {isFinished ? <ResultTemplate onRestart={reset} /> : <TypingTemplate isActive={isActive} />}
      </Suspense>
    </>
  );
}