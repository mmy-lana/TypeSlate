import { parseAsNumberLiteral, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { DEFAULT_TIME, DEFAULT_WORDS, MODES, TIME_OPTIONS, WORD_OPTIONS } from './constants';
import type { TestMode } from './types';

export interface TestConfigState {
  mode: TestMode;
  time: number;
  words: number;
  setMode: (mode: TestMode) => void;
  setTime: (time: number) => void;
  setWords: (words: number) => void;
}

/**
 * Test config bound to the URL query string (`mode`, `time`, `words`) so any
 * configuration is deep-linkable and shareable. Values are restricted to the
 * literal option sets via `parseAsStringLiteral` / `parseAsNumberLiteral`.
 */
export function useTestConfig(): TestConfigState {
  const [params, setParams] = useQueryStates({
    mode: parseAsStringLiteral(MODES).withDefault('time'),
    time: parseAsNumberLiteral(TIME_OPTIONS).withDefault(DEFAULT_TIME),
    words: parseAsNumberLiteral(WORD_OPTIONS).withDefault(DEFAULT_WORDS),
  });

  const setMode = (mode: TestMode) => void setParams({ mode });
  const setTime = (time: number) => void setParams({ time });
  const setWords = (words: number) => void setParams({ words });

  return { mode: params.mode, time: params.time, words: params.words, setMode, setTime, setWords };
}