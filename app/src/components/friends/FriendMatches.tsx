// The challenges between the user and a friend, in the friend's profile (app/friend/[id].tsx):
// played, won, lost and the last 5 matches.

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { ChallengeSymbol } from '@/components/ChallengeParts';
import { Section } from '@/components/Section';
import type { FriendProfile } from '@/domain/friendProfile';
import { useT, useUiLanguage } from '@/i18n';
import { spacing, useTheme } from '@/theme';

/** The challenges between the user and this friend: totals and the last 5 matches. */
export function FriendMatches({ profile }: { profile: FriendProfile }) {
  const t = useT();
  const language = useUiLanguage();
  const { colors } = useTheme();
  const { record, history } = profile;
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' });
  const totals = [
    { label: t.friendProfile.played, value: record.played, color: 'text' as const },
    { label: t.friendProfile.won, value: record.won, color: 'primaryStrong' as const },
    { label: t.friendProfile.lost, value: record.lost, color: 'danger' as const },
  ];

  return (
    <Section title={t.friendProfile.matchesTitle}>
      <View style={styles.totals}>
        {totals.map((total) => (
          <Card key={total.label} style={styles.total} accessible accessibilityLabel={`${total.value} ${total.label}`}>
            <AppText variant="title" color={total.color}>
              {total.value}
            </AppText>
            <AppText variant="small" color="textMuted">
              {total.label}
            </AppText>
          </Card>
        ))}
      </View>
      {history.length === 0 ? (
        <AppText color="textMuted">{t.friendProfile.noMatches}</AppText>
      ) : (
        <Card style={styles.list}>
          {history.map((match, index) => {
            const result =
              match.winner === 'me' ? t.friendProfile.matchWon : match.winner === 'them' ? t.friendProfile.matchLost : t.friendProfile.matchDraw;
            return (
              <View
                key={match.id}
                accessible
                style={[styles.row, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
                <ChallengeSymbol
                  name={match.winner === 'me' ? 'trophy' : match.winner === 'them' ? 'wrong' : 'duel'}
                  size={20}
                  color={match.winner === 'me' ? 'primary' : match.winner === 'them' ? 'danger' : 'textMuted'}
                />
                <View style={styles.flex}>
                  <AppText variant="bodyBold">
                    {result} {match.myRounds}–{match.theirRounds}
                  </AppText>
                  {match.expired ? (
                    <AppText variant="small" color="textMuted">
                      {t.friendProfile.matchExpired}
                    </AppText>
                  ) : null}
                </View>
                {match.finishedAt ? (
                  <AppText variant="small" color="textMuted">
                    {date.format(new Date(match.finishedAt))}
                  </AppText>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  totals: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  total: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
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
  flex: {
    flex: 1,
  },
});
