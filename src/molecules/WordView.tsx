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
 * Renders one word's characters as CharSpans, preserving the separating space
 * (parent container uses `whitespace-pre` so spaces render at monospace width).
 */
export function WordView({ word, activeCharIndex, activeCharRef }: WordViewProps) {
  return (
    <span className="whitespace-pre">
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