// How words and translations are shown everywhere (Settings > Words): initial uppercase or
// lowercase. Only the look changes: the saved words, the answers and their check stay the same.

import { useCallback } from 'react';

import type { LanguageCode } from '@/domain/languages';
import { displayCase } from '@/domain/text';
import { useSettingsStore } from '@/store/settingsStore';

/** `show(text, language)`: the text with the chosen initial (German keeps its capitals). */
export function useDisplayCase(): (text: string, language?: LanguageCode) => string {
  const letterCase = useSettingsStore((state) => state.letterCase);
  return useCallback((text: string, language?: LanguageCode) => displayCase(text, letterCase, language), [letterCase]);
}
