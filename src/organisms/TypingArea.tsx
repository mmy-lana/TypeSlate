import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Caret } from '../molecules/Caret';
import { WordView } from '../molecules/WordView';
import { cn } from '../lib/cn';
import { useTypingStore } from '../features/typing/store/typingStore';
import type { CharState, TextSource } from '../features/typing/types';

export interface TypingAreaProps {
  status: 'loading' | 'ready';
  source: TextSource;
}

interface CaretPosition {
  x: number;
  y: number;
  height: number;
  visible: boolean;
}

/** Group chars into words; each space terminates its word. */
function splitIntoWords(chars: readonly CharState[]): readonly (readonly CharState[])[] {
  const words: CharState[][] = [];
  let current: CharState[] = [];
  for (const char of chars) {
    current.push(char);
    if (char.char === ' ') {
      words.push(current);
      current = [];
    }
  }
  if (current.length > 0) words.push(current);
  return words;
}

interface ActivePosition {
  wordIndex: number;
  charIndex: number;
}

function findActivePosition(
  words: readonly (readonly CharState[])[],
  currentIndex: number,
): ActivePosition {
  let position = 0;
  for (let wordIndex = 0; wordIndex < words.length; wordIndex += 1) {
    const word = words[wordIndex];
    for (let charIndex = 0; charIndex < word.length; charIndex += 1) {
      if (position === currentIndex) return { wordIndex, charIndex };
      position += 1;
    }
  }
  return { wordIndex: -1, charIndex: -1 };
}

/**
 * The target text display with the animated caret and automatic line-scroll.
 *
 * Measurement (read) and caret/scroll writes happen together in a single
 * `useLayoutEffect` — no layout reads in render, no interleaved reads/writes.
 * The active line is anchored to the first visible line on mobile and the
 * second on desktop (per PLAN.md §4).
 */
export function TypingArea({ status, source }: TypingAreaProps) {
  const chars = useTypingStore((state) => state.snapshot.chars);
  const currentIndex = useTypingStore((state) => state.snapshot.currentIndex);
  const phase = useTypingStore((state) => state.snapshot.phase);

  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const [caret, setCaret] = useState<CaretPosition>({ x: 0, y: 0, height: 24, visible: false });

  const words = useMemo(() => splitIntoWords(chars), [chars]);
  const active = useMemo(() => findActivePosition(words, currentIndex), [words, currentIndex]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const activeChar = activeCharRef.current;
    if (!viewport || !content || !activeChar) return;

    const lineHeight = activeChar.offsetHeight;
    const paddingTop = parseFloat(window.getComputedStyle(content).paddingTop) || 0;
    const x = activeChar.offsetLeft;
    const y = activeChar.offsetTop;

    // Auto line-scroll: keep the active line anchored near the top.
    const lineIndex = Math.max(0, Math.round((y - paddingTop) / lineHeight));
    const anchorOffset = window.innerWidth >= 1024 ? lineHeight : 0;
    const maxScroll = Math.max(0, content.scrollHeight - viewport.clientHeight);
    const targetScroll = Math.min(Math.max(0, lineIndex * lineHeight - anchorOffset), maxScroll);
    viewport.scrollTop = targetScroll;

    setCaret({ x, y, height: lineHeight, visible: phase !== 'finished' });
  }, [currentIndex, chars, phase]);

  const isLoading = status === 'loading' || chars.length === 0;
  const activeCharIndex = active.wordIndex === -1 ? -1 : active.charIndex;

  return (
    <section aria-label="Target text" className="mx-auto w-full max-w-4xl px-4 sm:px-6">
      <div
        ref={viewportRef}
        className={cn(
          'overflow-hidden rounded-lg border border-surface bg-surface/40',
          'h-[4.5rem] sm:h-[5.25rem] lg:h-24',
        )}
      >
        <div ref={contentRef} className="relative whitespace-pre px-4 py-1 font-mono">
          <Caret x={caret.x} y={caret.y} height={caret.height} visible={caret.visible} />
          {isLoading ? (
            <LoadingPlaceholder />
          ) : (
            <span className={cn('text-base leading-6 sm:text-xl sm:leading-7 lg:text-2xl lg:leading-8')}>
              {words.map((word, wordIndex) => (
                <WordView
                  key={wordIndex}
                  word={word}
                  activeCharIndex={wordIndex === active.wordIndex ? activeCharIndex : -1}
                  activeCharRef={activeCharRef}
                />
              ))}
            </span>
          )}
        </div>
      </div>
      <SourceNote source={source} status={status} />
    </section>
  );
}

function LoadingPlaceholder() {
  return (
    <div className="flex flex-col gap-2 py-1" aria-hidden="true">
      <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-surface-2/70" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-surface-2/50" />
    </div>
  );
}

function SourceNote({ source, status }: { source: TextSource; status: 'loading' | 'ready' }) {
  const sourceLabel: Record<TextSource, string> = {
    local: 'Local word list',
    quotes: 'Random quote (dummyjson)',
    wiki: 'Wikipedia summary',
    numbers: 'Number drill',
    fallback: 'Offline fallback list',
  };
  if (status === 'loading') return null;
  return (
    <p className="mt-2 text-center text-xs text-text-dim">
      Source: <span className="text-text-muted">{sourceLabel[source]}</span>
    </p>
  );
}