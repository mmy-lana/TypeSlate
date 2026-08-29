import { useEffect, useRef } from 'react';
import { useTypingStore } from '../store/typingStore';

/**
 * Window-level keyboard wiring for the typing engine.
 *
 * - Printable keys → `store.applyKey` (Space is preventDefaulted to stop page scroll).
 * - `Backspace` → engine backspace transition.
 * - `Esc` → reset the test and request a fresh text.
 * - `Tab` + `Enter` → same reset, Monkeytype-style. Tab is captured only while
 *   running so keyboard users can still navigate the chrome when idle/finished.
 *
 * `enabled` can be turned off while an overlay (e.g. stats modal) is open so
 * Esc/Tab don't fight the overlay's own keyboard handling.
 *
 * Returns `isActive` for distraction-free dimming (true while running).
 */
export function useTypingEngine(options: { enabled?: boolean } = {}): { isActive: boolean } {
  const { enabled = true } = options;
  const phase = useTypingStore((state) => state.snapshot.phase);
  const applyKey = useTypingStore((state) => state.applyKey);
  const reset = useTypingStore((state) => state.reset);
  const tabDownRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      const key = event.key;

      if (key === 'Tab') {
        tabDownRef.current = true;
        if (phase === 'running') event.preventDefault();
        return;
      }

      if (key === 'Escape') {
        event.preventDefault();
        reset();
        return;
      }

      if (key === 'Enter') {
        event.preventDefault();
        if (tabDownRef.current) reset();
        return;
      }

      // Combo keys and multi-character keys never reach the engine.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (phase === 'finished') return;
      if (key === 'Backspace' || key.length === 1) {
        if (key === ' ') event.preventDefault();
        applyKey(key);
      }
    };

    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') tabDownRef.current = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [phase, applyKey, reset, enabled]);

  return { isActive: phase === 'running' };
}