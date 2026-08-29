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
  const handleRestart = () => reset();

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
      </div>
      <div aria-hidden className="flex-1" />
      <p className="pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-text-dim">
        Press <kbd className="font-mono text-text-muted">Tab</kbd> then{' '}
        <kbd className="font-mono text-text-muted">Enter</kbd> to restart
      </p>
    </main>
  );
}
