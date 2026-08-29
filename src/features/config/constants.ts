import type { TestMode } from './types';

export const MODES: readonly TestMode[] = ['time', 'words', 'quote', 'paragraph', 'numbers'];

export const TIME_OPTIONS: readonly number[] = [15, 30, 60];

export const WORD_OPTIONS: readonly number[] = [10, 25, 50, 100];

export const DEFAULT_TIME = 30 as const;

export const DEFAULT_WORDS = 25 as const;