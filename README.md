# TypeSlate

A minimal, keyboard-centric typing test built with React, TypeScript, Vite, and Tailwind CSS 4.
Pick a mode, type the stream, and get WPM/accuracy metrics with a per-second chart and a
local history of past runs.

## Quick start

```bash
pnpm install
pnpm dev        # dev server
pnpm build      # typecheck (tsc -b) + production build
pnpm preview    # serve the production build
pnpm typecheck  # tsc --noEmit
pnpm lint       # eslint .
```

Package manager: **pnpm** only.

## Scoring conventions

All metrics are computed from the typed character stream (see
`src/features/typing/metrics.ts`). These are the exact conventions the scoring battery
(`scripts/scoring-battery.ts`) is hand-computed against:

- **CHARS_PER_WORD = 5**; one minute = 60 000 ms.
- **typedEntries** = correct + incorrect + extra characters.
- **uncorrectedErrors** = incorrect + extra characters (mistakes left standing at the end;
  backspace never decrements the run's error counter).
- **raw WPM** = `typedEntries / 5 / minutes`.
- **net WPM** = `max(0, (typedEntries − uncorrectedErrors) / 5 / minutes)` — clamped at 0.
- **accuracy** = `correct / typedEntries × 100` — the denominator is **typed entries**
  (correct + incorrect + extra), not the source text. Untouched runs report 100
  (empty denominator defaults to 100).
- **missedChars** = 0 in *time* mode (the timer ends the test, so an untyped tail is not
  "missed"); the pending (untyped) count in every other mode.
- **consistency** = `100 × (1 − coefficient of variation)` over per-second raw-WPM samples
  (sample standard deviation). The t=0 baseline sample is excluded; fewer than two active
  samples yields 100.
- **restart** (Esc, or Tab + Enter on the restart control) clears the run and starts a fresh
  clock and error counter. `errorsTotal` is never decremented within a run.

### Worked examples (from the scoring battery)

| Input | raw WPM | net WPM | accuracy |
|---|---|---|---|
| 25 correct entries in 60 s | 5.0 | 5.0 | 100 % |
| 8 correct + 2 uncorrected in 30 s | 4.0 | 3.2 | 80 % |
| 5 correct + 5 extra in 60 s | 2.0 | 1.0 | 50 % |
| 5 correct, 1 mistake later corrected, in 60 s | 1.0 | 1.0 | 100 % |
| 1 wrong key in 60 s (net clamped) | 0.2 | 0 | 0 % |
| untouched run (zero-elapsed guard) | 0 | 0 | 100 % |

## The five modes

All five are reachable from the mode selector in the header bar (`src/features/config/types.ts`,
`src/organisms/HeaderBar.tsx`); the config bar below it carries the length controls.

| Mode | Length control | Text source | Test ends when |
|---|---|---|---|
| **Time** | 15 / 30 / 60 s | word stream from `public/words.json`, buffer auto-replenished so the text never runs out | the time budget elapses |
| **Words** | 10 / 25 / 50 / 100 words | seeded shuffle of `public/words.json` | the buffer is consumed |
| **Quote** | full quote | random quote (dummyjson quotes API), falling back to `public/fallback-quotes.json`, then built-in quotes | the quote is consumed |
| **Paragraph** | full paragraph | random Wikipedia summary extract, falling back to `public/fallback-paragraphs.json` | the paragraph is consumed |
| **Numbers** | 10 / 25 / 50 / 100 integers | client-side random integer drill (1–9999, space-separated) — no network | the drill is consumed |

Notes:

- In **Time** mode the word-count selector is unused and the word budget is generous
  (the buffer is replenished mid-test), so the timer — not the text — always ends the run.
- In **Numbers** mode the word-count selector sets the number of integers.
- Every network source degrades gracefully: a failed fetch falls back to local or inline
  fixtures so the test always starts.

## Verified claims

Verification evidence for everything this README asserts:

| # | Claim | Evidence | Result |
|---|---|---|---|
| 1 | raw WPM = typedEntries / 5 / minutes | `scripts/scoring-battery.ts` batteries 1–7, 9 (9/9 green) | Verified |
| 2 | net WPM subtracts uncorrected errors and clamps at 0 | battery 2, 3, 6 | Verified |
| 3 | accuracy denominator is typed entries (correct + incorrect + extra); 100 when nothing typed | battery 2, 3, 6, 7 | Verified |
| 4 | corrected mistakes cost no accuracy/net-WPM penalty | battery 4 | Verified |
| 5 | missedChars = 0 in time mode; pending count in other modes | battery 5 | Verified |
| 6 | completion is mode-specific: timer (time) vs buffer exhaustion (all others) | battery 8 | Verified |
| 7 | restart (Esc / Tab+Enter) clears the run; errorsTotal is never decremented | battery 9 | Verified |
| 8 | all five modes are reachable from the header bar's mode selector | `src/features/config/types.ts`, `src/organisms/HeaderBar.tsx`, `src/molecules/ModeSelector.tsx`, UI smoke | Verified |
| 9 | every text source has a local/inline fallback | `src/features/typing/sources.ts`, `public/*.json` fixtures | Verified |
| 10 | run history persists to localStorage (bounded, quota-guarded) | `src/features/history/storage.ts` | Verified |
| 11 | performance (60 FPS / 120 FPS) | — | Not claimed / not measured |

## Verification commands

```bash
pnpm typecheck                          # tsc --noEmit
pnpm lint                               # eslint .
pnpm build                              # tsc -b && vite build
pnpm test                               # vitest suite (scoring + random)
pnpm dlx tsx scripts/scoring-battery.ts # 9 hand-computed scoring assertions
pnpm dlx tsx scripts/smoke-typing.ts    # typing-engine smoke assertions
```

The scoring battery drives the real engine and metrics with fixed input streams and
asserts exact hand-computed values — no DOM required. It exits non-zero on the first
failed assertion.

## Project structure

```
src/
  atoms/        design-system primitives (Pill, etc.)
  molecules/    CharSpan, Caret, ModeSelector, DurationSelector, StatPill, WordView
  organisms/    TypingArea, ConfigBar, HeaderBar, LiveStats, ResultSummary,
                WpmChart, StatsModal, ImportExportBar
  templates/    TypingTemplate, ResultTemplate
  pages/        TestRoute, NotFoundRoute
  features/
    config/     TestMode / TestConfig types
    typing/     engine (keystroke state machine), metrics, sources, store
    history/    localStorage persistence, import/export
  lib/          cn, format, random (seeded shuffle, number drill)
scripts/        scoring-battery.ts, smoke-typing.ts
public/         words.json, fallback-quotes.json, fallback-paragraphs.json, favicon.svg
```

State is URL-addressable via `nuqs` (mode/duration/word-count in the query string).

## License

MIT © 2026 Muhammad Maulana Yusuf — see [LICENSE](LICENSE).
