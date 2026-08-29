import { useEffect, useMemo, useRef } from 'react';
import { ConfigBar } from '../organisms/ConfigBar';
import { HeaderBar } from '../organisms/HeaderBar';
import { LiveStats } from '../organisms/LiveStats';
import { TypingArea } from '../organisms/TypingArea';
import { useTestConfig } from '../features/config/useTestConfig';
import type { TestConfig, TestMode } from '../features/config/types';
import { useTextSource } from '../features/typing/hooks/useTextSource';
import { useTimer } from '../features/typing/hooks/useTimer';
import { useTypingStore } from '../features/typing/store/typingStore';

const KBD_CLASS =
  'inline-flex items-center rounded border border-surface-2 bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] leading-none text-text';

export interface TypingTemplateProps {
  isActive: boolean;
  onOpenStats?: () => void;
}

/**
 * Assembles the pre-result test screen: HeaderBar + ConfigBar + LiveStats +
 * TypingArea. The engine listener and history save live in `TestRoute`; this
 * template owns text adoption (store init when a text source becomes ready).
 */
export function TypingTemplate({ isActive, onOpenStats }: TypingTemplateProps) {
  const { mode, time, words, setMode, setTime, setWords } = useTestConfig();
  const config = useMemo<TestConfig>(
    () => ({ mode, time: time as TestConfig['time'], words: words as TestConfig['words'] }),
    [mode, time, words],
  );
  const { text, status, source } = useTextSource(config);
  useTimer(config);

  const phase = useTypingStore((state) => state.snapshot.phase);
  const initTest = useTypingStore((state) => state.initTest);
  const reset = useTypingStore((state) => state.reset);
  const adoptedTextRef = useRef('');

  // Adopt freshly-loaded text once the store is not mid-test.
  useEffect(() => {
    if (status !== 'ready' || phase === 'running') return;
    if (adoptedTextRef.current === text) return;
    adoptedTextRef.current = text;
    initTest(text, { text, status, source }, config);
  }, [status, text, source, config, phase, initTest]);

  const handleModeChange = (nextMode: TestMode) => {
    setMode(nextMode);
    reset();
  };
  const handleTimeChange = (nextTime: number) => {
    setTime(nextTime);
    reset();
  };
  const handleWordsChange = (nextWords: number) => {
    setWords(nextWords);
    reset();
  };
  // Restart: reset() bumps textVersion → useTextSource reloads fresh text →
  // the adoption effect above re-inits the snapshot with new chars, so any
  // restart (Esc / Tab+Enter / header button / badge) regenerates words. Then
  // refocus the hidden typing input so the user can keep typing immediately.
  // `refocusUnlessModalOpen` in TypingArea deliberately skips refocus when a
  // button is clicked (so Tab still navigates chrome); restart is the explicit
  // exception — clicking it signals "resume typing", so we focus
  // [data-ts-input] directly. The rAF guard in TypingArea then sees the input
  // as activeElement and no-ops (no focus fight).
  const handleRestart = () => {
    reset();
    document.querySelector<HTMLElement>('[data-ts-input]')?.focus();
  };

  return (
    <main id="main" className="flex min-h-dvh flex-col bg-bg">
      <HeaderBar
        mode={mode}
        onModeChange={handleModeChange}
        onRestart={handleRestart}
        onOpenStats={onOpenStats}
        dimmed={isActive}
      />
      <ConfigBar
        mode={mode}
        time={time}
        words={words}
        onTimeChange={handleTimeChange}
        onWordsChange={handleWordsChange}
        dimmed={isActive}
      />
      <div aria-hidden className="flex-1" />
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-4 px-4 sm:gap-6">
        <LiveStats />
        <TypingArea status={status} source={source} />
        <button
          type="button"
          onClick={handleRestart}
          className="inline-flex min-h-11 max-w-full flex-wrap items-center justify-center gap-1 rounded-md border border-surface-2 bg-surface/40 px-3 text-xs text-text-dim transition-colors duration-150 touch-manipulation select-none hover:bg-surface hover:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <kbd className={KBD_CLASS}>Tab</kbd>
          <span>+</span>
          <kbd className={KBD_CLASS}>Enter</kbd>
          <span>or</span>
          <kbd className={KBD_CLASS}>Esc</kbd>
          <span>to restart with new words</span>
        </button>
      </div>
      <div aria-hidden className="flex-1" />
    </main>
  );
}