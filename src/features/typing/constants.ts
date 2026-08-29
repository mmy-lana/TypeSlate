import type { TextSource } from './types';

/** Standard typing metric: one word = five characters. */
export const CHARS_PER_WORD = 5;

/** Whitespace collapsed to a single space during normalization. */
export const SPACE_CHAR = ' ';

/** Network fetches never wait longer than this before falling back. */
export const FETCH_TIMEOUT_MS = 3000;

/** Wikipedia summaries are truncated to this many chars for a sensible test. */
export const WIKI_MAX_CHARS = 700;

/** Runtime mirror of the `TextSource` union — used by the history validator. */
export const TEXT_SOURCES: readonly TextSource[] = ['local', 'quotes', 'wiki', 'numbers', 'fallback'];

/** Time-mode buffer replenish threshold (chars remaining before append). */
export const APPEND_THRESHOLD_CHARS = 40;