// Categories of one meaning, inside its card in the word form: the chosen ones as small
// labels; "Change" opens all the categories to tick. When none is sure, the likely one is
// proposed (halfway color) and counts only once tapped.

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TOPIC_IDS, type TopicId } from '@/domain/topics';
import { TopicBadge, TopicIcon } from './TopicBadge';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';
import { ChoiceChips } from './ChoiceChips';

type MeaningTopicsProps = {
  topics: TopicId[];
  /** With no topics: one that is likely but not sure, to confirm with a tap. */
  likely: TopicId | null;
  /** true = chosen by the user; false = suggested (by the network or by Wiktionary). */
  byUser: boolean;
  onChange: (topics: TopicId[]) => void;
  /** Back to the suggestions. */
  onReset: () => void;
};

export function MeaningTopics({ topics, likely, byUser, onChange, onReset }: MeaningTopicsProps) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={
          likely
            ? t.wordForm.likelyTopicAccessibility(t.topics[likely])
            : t.wordForm.meaningTopicsAccessibility(topics.map((topic) => t.topics[topic]).join(', '))
        }
        style={styles.row}>
        <AppText variant="small" color="textMuted">
          {t.wordForm.topicsTitle}:
        </AppText>
        <View style={styles.labels}>
          {likely ? (
            <TopicBadge topic={likely} label={t.wordForm.likelyTopic(t.topicsShort[likely])} suggested />
          ) : topics.length === 0 ? (
            <AppText variant="small" color="textMuted">
              {t.wordForm.noTopics}
            </AppText>
          ) : (
            topics.map((topic) => (
              <TopicBadge key={topic} topic={topic} label={t.topicsShort[topic]} />
            ))
          )}
        </View>
        <AppText variant="small" color="primary">
          {open ? t.wordForm.topicsClose : t.wordForm.topicsChange}
        </AppText>
      </Pressable>

      {open ? (
        <Appear from="down" style={styles.editor}>
          <ChoiceChips
            options={TOPIC_IDS.map((topic) => ({
              value: topic,
              label: t.topicsShort[topic],
              icon: <TopicIcon topic={topic} />,
            }))}
            value={topics}
            suggested={likely}
            onChange={onChange}
            accessibilityLabelFor={(option) =>
              option.value === likely ? t.wordForm.likelyTopic(t.topics[option.value]) : t.topics[option.value]
            }
          />
          <AppText variant="small" color="textMuted">
            {byUser
              ? t.wordForm.topicsHintUser
              : likely
                ? t.wordForm.topicsHintLikely
                : topics.length > 0
                  ? t.wordForm.topicsHintAuto
                  : t.wordForm.topicsHintNone}
          </AppText>
          {byUser ? <Button label={t.wordForm.topicsSuggest} tone="secondary" size="sm" onPress={onReset} /> : null}
        </Appear>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
  },
  labels: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  editor: {
    gap: spacing.sm,
  },
});
