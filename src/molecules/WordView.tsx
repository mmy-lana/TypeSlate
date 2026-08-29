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
 * Renders one word's characters as CharSpans. The wrapper is an atomic
 * inline-block that never breaks internally (`whitespace-pre` ⇒ text-wrap
 * nowrap), so line breaking happens BETWEEN words via the flex-wrap parent in
 * `TypingArea`. `whitespace-pre` (not `nowrap`) PRESERVES the trailing
 * inter-word space at its natural monospace advance — `nowrap` collapses it to
 * 0px (collapse trims trailing white space inside the box) and was the
 * regression. The trailing space is rendered as a real CharSpan (not skipped)
 * so `activeCharRef` still attaches when the active char is the inter-word
 * space, keeping `offsetTop/offsetLeft/offsetHeight` valid through line wraps
 * and the caret from freezing between words.
 */
export function WordView({ word, activeCharIndex, activeCharRef }: WordViewProps) {
  return (
    <span className="inline-block whitespace-pre">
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