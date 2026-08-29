import { useEffect, useRef } from 'react';
import { useTypingStore } from '../store/typingStore';

/**
 * Window-level keyboard wiring for the typing engine.
 *
 * Character input lives on the hidden `<input data-ts-input>` in `TypingArea`
 * (virtual keyboards only open for a focused input). This listener owns only
 * the reset shortcuts:
 *
 * - `Esc` → reset the test and request a fresh text.
 * - `Tab` + `Enter` → same reset, Monkeytype-style. Tab is captured only while
 *   the typing surface (`[data-ts-input]`) is focused, so keyboard users can
 *   still navigate the chrome after clicking a button.
 *
 * `enabled` can be turned off while an overlay (e.g. stats modal) is open so
 * Esc/Tab don't fight the overlay's own keyboard handling.
 *
 * Returns `isActive` for distraction-free dimming (true while running).
 */
export function useTypingEngine(options: { enabled?: boolean } = {}): { isActive: boolean } {
  const { enabled = true } = options;
  const phase = useTypingStore((state) => state.snapshot.phase);
  const reset = useTypingStore((state) => state.reset);
  const tabDownRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      const key = event.key;

      if (key === 'Tab') {
        tabDownRef.current = true;
        const typingFocused =
          document.activeElement instanceof HTMLElement &&
          document.activeElement.hasAttribute('data-ts-input');
        if (typingFocused) event.preventDefault();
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
  }, [reset, enabled]);

  return { isActive: phase === 'running' };
}