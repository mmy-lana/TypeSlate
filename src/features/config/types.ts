/**
 * Test mode includes Paragraph (Wikipedia summary) as a first-class option,
 * per PLAN.md §9 note #3 — all five modes are reachable from the config bar.
 */
export type TestMode = 'time' | 'words' | 'quote' | 'paragraph' | 'numbers';

export interface TestConfig {
  mode: TestMode;
  time?: 15 | 30 | 60;
  words?: 10 | 25 | 50 | 100;
}