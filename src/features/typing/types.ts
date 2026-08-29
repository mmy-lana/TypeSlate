export type CharStatus = 'pending' | 'correct' | 'incorrect' | 'extra';

export interface CharState {
  char: string;
  status: CharStatus;
  /** The keystroke that produced an incorrect/extra char (for rendering). */
  typed?: string;
}

export type TestPhase = 'idle' | 'running' | 'finished';

export interface TypingSnapshot {
  chars: CharState[];
  currentIndex: number;
  /** Cumulative incorrect + extra keystrokes (never decremented by backspace). */
  errorsTotal: number;
  /** Cumulative errors as of each elapsed second. */
  errorsBySecond: Record<number, number>;
  phase: TestPhase;
  startedAt: number | null;
  /** Set when the test transitions to `finished`. */
  finishedAt: number | null;
}

export interface PerSecondSample {
  second: number;
  wpm: number;
  rawWpm: number;
  /** Cumulative errors as of this second (kept for backward-compat reads). */
  errors: number;
  /** Errors that occurred during THIS second (delta). Optional so legacy
   *  persisted samples without it remain valid. */
  errorsThisSecond?: number;
}

export interface Metrics {
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  elapsedMs: number;
  rawWpm: number;
  netWpm: number;
  accuracy: number;
  consistency: number;
}

export type TextSource = 'local' | 'quotes' | 'wiki' | 'numbers' | 'fallback';

export interface TextSourceResult {
  text: string;
  status: 'loading' | 'ready';
  source: TextSource;
}