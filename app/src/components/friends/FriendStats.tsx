// What a friend shares about their study, in their profile (app/friend/[id].tsx): languages
// with words and learned words, medals, favourite topics.

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { MedalBadge } from '@/components/MedalBadge';
import { Section } from '@/components/Section';
import { TopicBadge } from '@/components/TopicBadge';
import type { Achievement } from '@/domain/achievements';
import { friendAchievements, type FriendProfile } from '@/domain/friendProfile';
import { LANGUAGES } from '@/domain/languages';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';

export function FriendStats({ stats }: { stats: NonNullable<FriendProfile['stats']> }) {
  const t = useT();
  const { colors } = useTheme();
  const medalLabel = (achievement: Achievement) => {
    const title = t.achievements[achievement.id].title;
    return `${title}, ${achievement.tier ? t.medalTiers[achievement.tier] : t.profile.medalLocked}`;
  };

  return (
    <View style={styles.sections}>
      {stats.languages.length > 0 || stats.nativeLanguage ? (
        <Section
          title={t.friendProfile.languages}
          hint={
            stats.nativeLanguage
              ? t.friendProfile.native(
                  `${LANGUAGES[stats.nativeLanguage].flag} ${LANGUAGES[stats.nativeLanguage].nativeName}`
                )
              : undefined
          }>
          {stats.languages.length > 0 ? (
            <Card style={styles.list}>
              {stats.languages.map((language, index) => (
                <View
                  key={language.code}
                  style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <AppText style={styles.flag}>{LANGUAGES[language.code].flag}</AppText>
                  <AppText variant="bodyBold">
                    {LANGUAGES[language.code].nativeName}
                  </AppText>
                  <AppText variant="small" color="textMuted" style={[styles.flex, styles.right]}>
                    {t.friendProfile.languageWords(language.words, language.learned)}
                  </AppText>
                </View>
              ))}
            </Card>
          ) : null}
        </Section>
      ) : null}

      <Section title={t.friendProfile.medals}>
        <View style={styles.medals}>
          {friendAchievements(stats.medals).map((achievement) => (
            <MedalBadge
              key={achievement.id}
              achievement={achievement}
              title={t.achievements[achievement.id].title}
              tierLabel={achievement.tier ? t.medalTiers[achievement.tier] : null}
              accessibilityLabel={medalLabel(achievement)}
            />
          ))}
        </View>
      </Section>

      {stats.topics.length > 0 ? (
        <Section title={t.friendProfile.topics}>
          <View style={styles.chips}>
            {stats.topics.map((topic) => (
              <TopicBadge
                key={topic.id}
                topic={topic.id}
                label={`${t.topicsShort[topic.id]} · ${t.friendProfile.topicWords(topic.words)}`}
              />
            ))}
          </View>
        </Section>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.lg,
  },
  list: {
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
  },
  flag: {
    fontSize: 22,
  },
  flex: {
    flex: 1,
  },
  right: {
    textAlign: 'right',
  },
  medals: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
});
