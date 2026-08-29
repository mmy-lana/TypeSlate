import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TestConfig } from '../../config/types';
import { loadNumbersText, loadQuoteText, loadWikiParagraphText, loadWordsText } from '../sources';
import { useTypingStore } from '../store/typingStore';
import type { TextSourceResult } from '../types';

const IDLE: TextSourceResult = { text: '', status: 'loading', source: 'local' };

export interface TextSourceState extends TextSourceResult {
  reload: () => void;
}

/**
 * Orchestrates `sources.ts` for the active config. Reloads whenever the config
 * changes or the store's `textVersion` bumps (reset / fresh test). Never
 * throws — every loader degrades to a bundled fallback.
 *
 * The loading state is derived (`loadedKey === configKey`), so a config change
 * flips the UI to "loading" during render without any synchronous setState in
 * the effect (avoids cascading renders and stale-text flashes).
 */
export function useTextSource(config: TestConfig): TextSourceState {
  const textVersion = useTypingStore((state) => state.textVersion);
  const [result, setResult] = useState<TextSourceResult>(IDLE);
  const [loadedKey, setLoadedKey] = useState('');

  const { mode, time, words } = config;
  const configKey = `${mode}|${time ?? ''}|${words ?? ''}|${textVersion}`;

  const effectiveConfig = useMemo<TestConfig>(
    () => ({ mode, time: time as TestConfig['time'], words: words as TestConfig['words'] }),
    [mode, time, words],
  );

  const shown = loadedKey === configKey ? result : IDLE;

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      let next: TextSourceResult;
      switch (mode) {
        case 'time':
        case 'words':
          next = await loadWordsText(effectiveConfig);
          break;
        case 'quote':
          next = await loadQuoteText();
          break;
        case 'paragraph':
          next = await loadWikiParagraphText();
          break;
        case 'numbers':
          next = loadNumbersText(effectiveConfig);
          break;
      }
      if (!cancelled) {
        setResult(next);
        setLoadedKey(configKey);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, effectiveConfig, textVersion, configKey]);

  const reload = useCallback(() => {
    void useTypingStore.getState().requestNewText();
  }, []);

  return { ...shown, reload };
}