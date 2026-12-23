// The card at the top of an end screen (training, challenge round, challenge match): its color,
// symbol and Goricheco change with how it went (domain/outcome.ts). The score goes inside.

import { SymbolView } from '@/components/SymbolView';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Scene } from '@/components/goricheco/collegamento';
import { AppText } from '@/components/AppText';
import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import type { Outcome } from '@/domain/outcome';
import { radius, spacing, useTheme, type ThemeColors } from '@/theme';

type Look = {
  color: keyof ThemeColors;
  soft: keyof ThemeColors;
  symbol: { ios: string; android: string; web: string };
  pose: Scene;
};

const LOOKS: Record<Outcome, Look> = {
  perfect: { color: 'outcomePerfect', soft: 'outcomePerfectSoft', symbol: { ios: 'star.fill', android: 'star', web: 'star' }, pose: 'vittoria-assoluta' },
  great: { color: 'outcomeGreat', soft: 'outcomeGreatSoft', symbol: { ios: 'hand.thumbsup.fill', android: 'thumb_up', web: 'thumb_up' }, pose: 'vittoria' },
  ok: { color: 'outcomeOk', soft: 'outcomeOkSoft', symbol: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }, pose: 'cosi-cosi' },
  review: { color: 'danger', soft: 'dangerSoft', symbol: { ios: 'arrow.counterclockwise.circle.fill', android: 'replay', web: 'replay' }, pose: 'sconfitta' },
  won: { color: 'gold', soft: 'goldSoft', symbol: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' }, pose: 'vittoria' },
  lost: { color: 'danger', soft: 'dangerSoft', symbol: { ios: 'flag.fill', android: 'flag', web: 'flag' }, pose: 'sconfitta' },
  tie: { color: 'textMuted', soft: 'cardMuted', symbol: { ios: 'equal.circle.fill', android: 'drag_handle', web: 'drag_handle' }, pose: 'cosi-cosi' },
  waiting: { color: 'primary', soft: 'primarySoft', symbol: { ios: 'hourglass', android: 'hourglass_empty', web: 'hourglass_empty' }, pose: 'aspetta' },
};

export function OutcomeCard({
  outcome,
  title,
  mascot = true,
  scene,
  children,
}: {
  outcome: Outcome;
  title?: string;
  mascot?: boolean;
  scene?: Scene;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const look = LOOKS[outcome];
  const tint = colors[look.color];
  return (
    <View style={[styles.card, { backgroundColor: colors[look.soft], borderColor: tint }]}>
      {mascot ? <GorichecoPose scene={scene ?? look.pose} style={styles.mascot} /> : null}
      <View style={styles.titleRow}>
        <SymbolView name={look.symbol as never} size={28} tintColor={tint} accessible={false} />
        {title ? (
          <AppText variant="title" style={{ color: outcome === 'ok' || outcome === 'won' ? colors.text : tint }}>
            {title}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  mascot: { width: 140, height: 140 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
