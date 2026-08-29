import { generateNumberDrill, pickRandom, seededShuffle } from '../../lib/random';
import type { TestConfig } from '../config/types';
import { FETCH_TIMEOUT_MS, WIKI_MAX_CHARS } from './constants';
import { normalizeText } from './engine';
import type { TextSourceResult } from './types';

/** Ultimate inline fallbacks — bundled, never fetched, always present. */
const INLINE_FALLBACK_WORDS: readonly string[] = [
  'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'a', 'lazy', 'dog',
  'pack', 'my', 'box', 'with', 'five', 'dozen', 'liquor', 'jugs',
  'typing', 'requires', 'focus', 'patience', 'and', 'deliberate', 'practice',
  'every', 'keystroke', 'counts', 'toward', 'a', 'steady', 'rhythm',
];

const INLINE_FALLBACK_QUOTES: readonly { id: number; quote: string; author: string }[] = [
  { id: 1, quote: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { id: 2, quote: 'Make it work, make it right, make it fast.', author: 'Kent Beck' },
  { id: 3, quote: 'The best code is no code at all.', author: 'Jeff Atwood' },
  { id: 4, quote: 'Talk is cheap. Show me the code.', author: 'Linus Torvalds' },
  { id: 5, quote: 'Programs must be written for people to read.', author: 'Harold Abelson' },
  { id: 6, quote: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
];

const INLINE_FALLBACK_PARAGRAPHS: readonly string[] = [
  'Typography is the art and technique of arranging type to make written language legible, readable and appealing when displayed.',
  'A keyboard is a peripheral device modeled after the typewriter, using an arrangement of buttons called keys to input characters into a computer.',
  'Practice is the act of rehearsing a behavior repeatedly to improve or master it, a cornerstone of skill acquisition.',
];

async function fetchWithTimeout(url: string, timeoutMs: number = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`${url} responded ${response.status}`);
  return (await response.json()) as unknown;
}

function isStringArray(payload: unknown): payload is string[] {
  return (
    Array.isArray(payload) &&
    payload.length > 0 &&
    payload.every((entry) => typeof entry === 'string' && entry.length > 0)
  );
}

/** Cached full /words.json list — reused by `buildAppendBatch` for time-mode
 *  buffer replenishment once the initial fetch resolves. */
let wordsCache: readonly string[] | null = null;

async function fetchWords(): Promise<string[]> {
  const payload = await fetchJson('/words.json');
  if (!isStringArray(payload)) throw new Error('words.json is not a non-empty string array');
  wordsCache = payload;
  return payload;
}

function buildWordsText(words: readonly string[], config: TestConfig): string {
  const seed = Date.now() % 2147483647;
  if (config.mode === 'time') {
    // Generous word budget so the timer — not the text — ends the test.
    const budget = Math.max(60, Math.ceil((config.time ?? 30) * 12));
    const pool: string[] = [];
    while (pool.length < budget) pool.push(...words);
    return seededShuffle(pool, seed).slice(0, budget).join(' ');
  }
  const count = config.words ?? 25;
  return seededShuffle(words, seed).slice(0, count).join(' ');
}

/**
 * Synchronous batch builder for time-mode buffer replenishment. 80 words ≈
 * 400 chars of headroom per append. Falls back to the inline word list if the
 * initial fetch failed or has not resolved yet — never throws, never empty.
 */
export function buildAppendBatch(_config: TestConfig, batchSize = 80): string {
  const seed = Date.now() % 2147483647;
  const words = wordsCache ?? INLINE_FALLBACK_WORDS;
  const pool: string[] = [];
  while (pool.length < batchSize) pool.push(...words);
  return seededShuffle(pool, seed).slice(0, batchSize).join(' ');
}

export async function loadWordsText(config: TestConfig): Promise<TextSourceResult> {
  try {
    const words = await fetchWords();
    return { text: buildWordsText(words, config), status: 'ready', source: 'local' };
  } catch (reason) {
    console.warn('[typeslate] source fallback', 'local', reason);
    return { text: buildWordsText(INLINE_FALLBACK_WORDS, config), status: 'ready', source: 'local' };
  }
}

interface QuotePayload {
  quote?: unknown;
  author?: unknown;
}

async function fetchRandomQuote(): Promise<string> {
  const payload = (await fetchJson('https://dummyjson.com/quotes/random')) as Partial<QuotePayload>;
  if (typeof payload.quote !== 'string' || payload.quote.trim().length === 0) {
    throw new Error('dummyjson returned an empty quote');
  }
  return payload.quote;
}

async function fetchFallbackQuote(): Promise<string> {
  try {
    const payload = await fetchJson('/fallback-quotes.json');
    if (
      Array.isArray(payload) &&
      payload.length > 0 &&
      payload.every((entry) => typeof entry.quote === 'string' && entry.quote.length > 0)
    ) {
      return (pickRandom(payload) as { quote: string }).quote;
    }
  } catch (reason) {
    console.warn('[typeslate] source fallback', 'fallback-quotes.json', reason);
  }
  return pickRandom(INLINE_FALLBACK_QUOTES).quote;
}

export async function loadQuoteText(): Promise<TextSourceResult> {
  try {
    const quote = await fetchRandomQuote();
    return { text: normalizeText(quote), status: 'ready', source: 'quotes' };
  } catch (reason) {
    console.warn('[typeslate] source fallback', 'quotes', reason);
    return { text: normalizeText(await fetchFallbackQuote()), status: 'ready', source: 'fallback' };
  }
}

interface WikiSummaryPayload {
  extract?: unknown;
  title?: unknown;
}

function truncateAtWordBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > maxChars * 0.6 ? slice.slice(0, lastSpace) : slice).trim();
}

async function fetchWikiParagraph(): Promise<string> {
  const payload = (await fetchJson(
    'https://en.wikipedia.org/api/rest_v1/page/random/summary',
  )) as Partial<WikiSummaryPayload>;
  if (typeof payload.extract !== 'string' || payload.extract.trim().length === 0) {
    throw new Error('wikipedia returned an empty extract');
  }
  return truncateAtWordBoundary(payload.extract, WIKI_MAX_CHARS);
}

async function fetchFallbackParagraph(): Promise<string> {
  try {
    const payload = await fetchJson('/fallback-paragraphs.json');
    if (isStringArray(payload)) return pickRandom(payload);
  } catch (reason) {
    console.warn('[typeslate] source fallback', 'fallback-paragraphs.json', reason);
  }
  return pickRandom(INLINE_FALLBACK_PARAGRAPHS);
}

export async function loadWikiParagraphText(): Promise<TextSourceResult> {
  try {
    const paragraph = await fetchWikiParagraph();
    return { text: normalizeText(paragraph), status: 'ready', source: 'wiki' };
  } catch (reason) {
    console.warn('[typeslate] source fallback', 'wiki', reason);
    return {
      text: normalizeText(await fetchFallbackParagraph()),
      status: 'ready',
      source: 'fallback',
    };
  }
}

/** Number drill — pure client-side, no network involved. */
export function loadNumbersText(config: TestConfig): TextSourceResult {
  const count = config.words ?? 25;
  return { text: generateNumberDrill(count), status: 'ready', source: 'numbers' };
}