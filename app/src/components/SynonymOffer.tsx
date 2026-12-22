// Under "Wrong" in the written quiz: the answer is another right translation for the
// dictionaries (services/synonyms.ts). The user decides, because they can be wrong too.

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';
import { Card } from './Card';

import { useT } from '@/i18n';

export function SynonymOffer({ text, onAccept }: { text: string; onAccept: () => void }) {
  const t = useT();
  return (
    <Appear from="down" exit={false}>
      <Card accessibilityLiveRegion="polite">
        <AppText>{t.quiz.synonymOffer(text)}</AppText>
        <Button label={t.quiz.synonymAccept} size="sm" onPress={onAccept} />
      </Card>
    </Appear>
  );
}
