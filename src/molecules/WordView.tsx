import { type RefObject } from 'react';
import type { CharState } from '../features/typing/types';
import { CharSpan } from './CharSpan';

export interface WordViewProps {
  /** Chars belonging to one word, including its trailing separator space. */
  word: readonly CharState[];
  /** Index within `word` that is the active (next-to-type) char, or -1. */
  activeCharIndex: number;
  /** Ref forwarded to the active char so the caret can be measured. */
  activeCharRef: RefObject<HTMLSpanElement | null>;
}

/**
 * Renders one word's characters as CharSpans. The span is an atomic inline
 * block that never breaks internally (`whitespace-nowrap`); line breaking
 * happens between words via the flex-wrap parent in `TypingArea`. The trailing
 * space is rendered (not skipped) so `activeCharRef` still attaches when the
 * active char is the inter-word space — spacing is the natural monospace space
 * width, matching the prior `whitespace-pre` output.
 */
export function WordView({ word, activeCharIndex, activeCharRef }: WordViewProps) {
  return (
    <span className="inline-block whitespace-nowrap">
      {word.map((char, index) => (
        <CharSpan
          key={index}
          char={char.char}
          status={char.status}
          ref={index === activeCharIndex ? activeCharRef : undefined}
        />
      ))}
    </span>
  );
}