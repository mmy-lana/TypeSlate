import { useEffect } from 'react';
import type { TestConfig } from '../../config/types';
import { useTypingStore } from '../store/typingStore';

/**
 * Per-second sampling clock. Starts when the snapshot transitions to
 * `running`, pushes a `PerSecondSample` every 1000 ms, and finishes the test
 * when the time budget elapses (time mode only). Words/quote/paragraph/numbers
 * modes complete in the store as soon as the text is typed through.
 */
export function useTimer(config: TestConfig): void {
  const phase = useTypingStore((state) => state.snapshot.phase);
  const startedAt = useTypingStore((state) => state.snapshot.startedAt);
  const { mode, time } = config;

  useEffect(() => {
    if (phase !== 'running' || startedAt === null) return;

    const tick = (): void => {
      const state = useTypingStore.getState();
      const currentStartedAt = state.snapshot.startedAt ?? performance.now();
      const elapsedMs = Math.max(0, performance.now() - currentStartedAt);
      const second = Math.floor(elapsedMs / 1000);
      state.pushSecond(second, elapsedMs);
      if (mode === 'time' && time !== undefined && elapsedMs >= time * 1000) {
        state.finish(elapsedMs);
      }
    };

    // Baseline sample at second zero so charts always start at t=0.
    useTypingStore.getState().pushSecond(0, 0);

    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [phase, startedAt, mode, time]);
}