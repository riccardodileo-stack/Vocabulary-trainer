// Example sentences with the studied word in bold and, for the sentences of Tatoeba, who wrote them
// (its licence asks for it: domain/exampleCredit.ts). A sentence and its translation share one line
// of credits (ExampleCredits).

import * as WebBrowser from 'expo-web-browser';

import { creditUrl, splitCredit, type SentenceCredit } from '@/domain/exampleCredit';
import type { LanguageCode } from '@/domain/languages';
import { useT } from '@/i18n';

import { AppText, type AppTextProps } from './AppText';
import { HighlightedText } from './HighlightedText';

type ExampleSentenceProps = Omit<AppTextProps, 'children'> & {
  /** The sentence, with its credit inside if it has one. */
  text: string;
  terms: string[];
  language?: LanguageCode;
  /** Shows its credit under it; false when the parent shows them together (ExampleCredits). */
  credit?: boolean;
};

export function ExampleSentence({ text, terms, language, credit = true, ...rest }: ExampleSentenceProps) {
  const sentence = splitCredit(text).text;
  return (
    <>
      <HighlightedText text={sentence} terms={terms} language={language} {...rest} />
      {credit ? <ExampleCredits texts={[text]} /> : null}
    </>
  );
}

/**
 * One small line with the credits of these sentences ("From Tatoeba.org: no. 554216 by CK, no. 381451
 * by Pharamp (CC BY 2.0 FR)"); nothing when none needs one. `link`: each number opens its page (not
 * during a question: the page shows the translations).
 */
export function ExampleCredits({ texts, link = false }: { texts: (string | undefined)[]; link?: boolean }) {
  const t = useT();
  const credits = texts.map((text) => (text ? splitCredit(text).credit : undefined)).filter((item): item is SentenceCredit => !!item);
  if (credits.length === 0) return null;
  const licenses = [...new Set(credits.map((item) => (item.cc0 ? 'CC0' : 'CC BY 2.0 FR')))].join(' / ');
  const open = (item: SentenceCredit) => () => WebBrowser.openBrowserAsync(creditUrl(item)).catch(() => undefined);
  return (
    <AppText variant="small" color="textMuted">
      {t.examples.creditLead}
      {credits.map((item, index) => (
        <AppText key={item.id} variant="small" color={link ? 'primary' : 'textMuted'} onPress={link ? open(item) : undefined} accessibilityRole={link ? 'link' : undefined}>
          {index > 0 ? ', ' : ''}
          {t.examples.creditItem(item.id, item.author)}
        </AppText>
      ))}
      {` (${licenses})`}
    </AppText>
  );
}
