import { useTypingEngine } from '../features/typing/hooks/useTypingEngine';
import { TypingTemplate } from '../templates/TypingTemplate';

/**
 * "/" route. Owns the global keydown listener and renders the typing template.
 * The finished-state swap (ResultTemplate), history persistence, and stats
 * modal are layered in during later phases.
 */
export function TestRoute() {
  const { isActive } = useTypingEngine();

  return <TypingTemplate isActive={isActive} />;
}