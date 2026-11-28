import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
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
 * The target text display with the animated caret, automatic line-scroll, and
 * a hidden off-screen `<input data-ts-input>` that owns the character channel
 * so virtual keyboards open on touch devices.
 *
 * Measurement (read) and caret/scroll writes happen together in a single
 * `useLayoutEffect` — no layout reads in render, no interleaved reads/writes.
 * The active line is anchored to the first visible line on mobile and the
 * second on desktop (per PLAN.md §4). The same measurement runs again on
 * `resize`/`orientationchange` so the caret never floats.
 */
export function TypingArea({ status, source }: TypingAreaProps) {
  const chars = useTypingStore((state) => state.snapshot.chars);
  const currentIndex = useTypingStore((state) => state.snapshot.currentIndex);
  const phase = useTypingStore((state) => state.snapshot.phase);
  const applyKey = useTypingStore((state) => state.applyKey);

  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const flexRef = useRef<HTMLDivElement>(null);      // ← NEW: flex-wrap rows, for rowGap
  const activeCharRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState<CaretPosition>({ x: 0, y: 0, height: 24, visible: false });

  const words = useMemo(() => splitIntoWords(chars), [chars]);
  const active = useMemo(() => findActivePosition(words, currentIndex), [words, currentIndex]);

  // Measure the active char and align the caret + auto line-scroll. Reads the
  // store's phase via getState so the callback is stable (no deps) and can be
  // shared by the layout effect and the resize/orientationchange listeners.
  const measureAndScroll = useCallback((): void => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const flexEl = flexRef.current;
    const activeChar = activeCharRef.current;
    if (!viewport || !content || !activeChar) return;

    const lineHeight = activeChar.offsetHeight || 36;
    const paddingTop = parseFloat(window.getComputedStyle(content).paddingTop) || 0;
    // flex-wrap row gap (gap-y-2 ⇒ 8px) extends the true line pitch beyond
    // lineHeight. Fall back to 0 when flexEl is absent (loading placeholder
    // unmounts the flex container) so the math degrades to the legacy pitch.
    const rowGap = flexEl ? parseFloat(window.getComputedStyle(flexEl).rowGap) || 0 : 0;
    const linePitch = lineHeight + rowGap;
    const x = activeChar.offsetLeft;
    const y = activeChar.offsetTop;

    // One-line auto-scroll: keep the active line as the SECOND visible line
    // once the typist advances past line 1; line 1 stays pinned to the top
    // while it is active. scrollTop is auto-clamped by the browser, so no
    // explicit maxScroll clamp is required. floor (not round) maps the active
    // char's offsetTop to its true 0-indexed line using the row-gap-aware
    // pitch; both the floor and the scroll offset use the SAME pitch so they
    // cannot drift apart.
    const lineIndex = Math.max(0, Math.floor((y - paddingTop) / linePitch));
    viewport.scrollTop = lineIndex >= 1 ? (lineIndex - 1) * linePitch : 0;

    const visible = useTypingStore.getState().snapshot.phase !== 'finished';
    setCaret({ x, y, height: lineHeight, visible });
  }, []);

  useLayoutEffect(() => {
    measureAndScroll();
  }, [currentIndex, chars, phase, measureAndScroll]);

  // Re-measure on viewport changes so the caret snaps to the active char
  // without a keystroke.
  useEffect(() => {
    const onViewportChange = (): void => measureAndScroll();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
    };
  }, [measureAndScroll]);

  // The hidden input is the character channel: focus it on mount so desktop
  // keys and mobile virtual keyboards both land here.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Refocus the input on blur unless the user moved focus to an overlay
  // (role="dialog") or to interactive chrome (button/link/etc.) — those keep
  // focus so Tab still navigates the page normally. Deferred via rAF so a
  // just-opened modal/button receives its click/activation first.
  const refocusUnlessModalOpen = useCallback((): void => {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLElement)) return;
      if (active.closest('[role="dialog"]') !== null) return;
      const interactive =
        active.matches('button, a, select, textarea, input, [contenteditable], [role="button"]');
      if (interactive) return;
      inputRef.current?.focus();
    });
  }, []);

  // Single-application rules: every printable char is applied here with
  // preventDefault (suppressing native insertion); Enter/Tab/Escape bubble to
  // the window handler. The 50ms lastKeyAppliedAt guard in the native
  // beforeinput listener dedupes the matching insertText that some
  // browsers/mobile keyboards still emit after an already-handled keydown.
  // This is a resilience deviation from PLAN.md §2.7 (same goal, not dependent
  // on React dispatching onBeforeInput).
  const onInputKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key;
      if (key === 'Backspace') {
        event.preventDefault();
        applyKey('Backspace');
        return;
      }
      // Enter/Tab/Escape are handled by the window listener in useTypingEngine.
      if (key === 'Enter' || key === 'Tab' || key === 'Escape') return;
      if (key.length === 1) {
        event.preventDefault();
        applyKey(key);
      }
    },
    [applyKey],
  );

  // React 19 does not dispatch its synthetic `onBeforeInput` from native
  // `beforeinput` events (it derives it from keypress/textInput instead), so
  // virtual keyboards — which only fire `beforeinput` — must be handled through
  // a native listener. The 50ms lastKeyAppliedAt guard keeps this from
  // double-applying when a physical keydown already handled the char.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const handleNativeBeforeInput = (event: InputEvent): void => {
      switch (event.inputType) {
        case 'insertText': {
          event.preventDefault();
          const now = performance.now();
          const last = useTypingStore.getState().lastKeyAppliedAt;
          if (now - last < 50) return; // keydown already applied it
          const data = event.data ?? '';
          for (const char of data) applyKey(char);
          break;
        }
        case 'deleteContentBackward': {
          event.preventDefault();
          const now = performance.now();
          const last = useTypingStore.getState().lastKeyAppliedAt;
          if (now - last < 50) return; // keydown already applied it
          applyKey('Backspace');
          break;
        }
        default:
          // insertCompositionText / insertReplacementText: no IME here.
          event.preventDefault();
      }
    };
    input.addEventListener('beforeinput', handleNativeBeforeInput);
    return () => input.removeEventListener('beforeinput', handleNativeBeforeInput);
  }, [applyKey]);

  // Defense-in-depth: the uncontrolled input never accumulates text — every
  // real insertion was already preventDefaulted in beforeinput.
  const onInput = useCallback((event: FormEvent<HTMLInputElement>): void => {
    event.currentTarget.value = '';
  }, []);

  const isLoading = status === 'loading' || chars.length === 0;
  const activeCharIndex = active.wordIndex === -1 ? -1 : active.charIndex;

  return (
    <section
      aria-label="Target text"
      className="mx-auto w-full max-w-4xl px-4 sm:px-6"
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        data-ts-input
        aria-label="Typing input"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        inputMode="text"
        className="absolute opacity-0 pointer-events-none -z-10 h-6 w-6"
        style={{ left: 0, top: 0 }}
        defaultValue=""
        onKeyDown={onInputKeyDown}
        onInput={onInput}
        onBlur={refocusUnlessModalOpen}
      />
      <div
        ref={viewportRef}
        className={cn(
          'overflow-hidden select-none',
          'h-[7.5rem] sm:h-[8.5rem] lg:h-[9.5rem]',
        )}
      >
        <div
          ref={contentRef}
          className="relative px-2 py-1 font-mono text-xl leading-relaxed text-text-muted sm:text-2xl sm:leading-relaxed lg:text-3xl lg:leading-relaxed"
        >
          <Caret x={caret.x} y={caret.y} height={caret.height} visible={caret.visible} />
          {isLoading ? (
            <LoadingPlaceholder />
          ) : (
            <div ref={flexRef} className="flex flex-wrap items-baseline gap-y-2">
              {words.map((word, wordIndex) => (
                <WordView
                  key={wordIndex}
                  word={word}
                  activeCharIndex={wordIndex === active.wordIndex ? activeCharIndex : -1}
                  activeCharRef={activeCharRef}
                />
              ))}
            </div>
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