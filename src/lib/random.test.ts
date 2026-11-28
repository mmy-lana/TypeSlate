/**
 * Seeded-PRNG suite (QA-001) — determinism of the word-stream shuffle that
 * feeds Words mode. Scoring tests live in `src/features/typing/scoring.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { mulberry32, seededShuffle } from './random';

describe('seeded random (lib/random)', () => {
  it('mulberry32 is deterministic and returns floats in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('seededShuffle is deterministic for the same seed', () => {
    const items = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
    expect(seededShuffle(items, 7)).toEqual(seededShuffle(items, 7));
  });

  it('seededShuffle returns a permutation without mutating the input', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const frozen = [...items];
    const shuffled = seededShuffle(items, 123);
    expect(items).toEqual(frozen);
    expect([...shuffled].sort((x, y) => x - y)).toEqual(frozen);
  });
});
