// Before a round with a random topic: the wheel "draws" the topic (components/TopicWheel.tsx),
// then "Start" starts the round and the clock (app/challenge/play.tsx).

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Appear } from '@/components/Appear';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TopicBadge } from '@/components/TopicBadge';
import { TopicWheel } from '@/components/TopicWheel';
import type { TopicId } from '@/domain/topics';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

type Props = {
  topics: TopicId[];
  topic: TopicId;
  drawn: boolean;
  onLanded: () => void;
  onStart: () => void;
};

export function RoundWheel({ topics, topic, drawn, onLanded, onStart }: Props) {
  const t = useT();
  return (
    // The wheel page doesn't scroll: everything stays still while it spins
    <Screen scrollEnabled={false} bounces={false}>
      <AppText variant="title" style={styles.centered} accessibilityRole="header">
        {t.challenges.drawTitle}
      </AppText>
      <TopicWheel topics={topics} topic={topic} onLanded={onLanded} />
      <View style={styles.drawResult} accessibilityLiveRegion="polite">
        {drawn ? (
          <Appear from="down" style={styles.drawResult}>
            <AppText color="textMuted">{t.challenges.drawResult}</AppText>
            <TopicBadge topic={topic} label={t.topicsShort[topic]} centered />
          </Appear>
        ) : (
          <AppText color="textMuted">{t.challenges.drawSpinning}</AppText>
        )}
      </View>
      {drawn ? (
        <Appear>
          <Button label={t.challenges.drawStart} onPress={onStart} />
        </Appear>
      ) : null}
      <AppText variant="small" color="textMuted" style={styles.centered}>
        {t.challenges.drawHint}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  drawResult: { alignItems: 'center', gap: spacing.sm, minHeight: 72 },
});
