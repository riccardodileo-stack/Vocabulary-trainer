import { SymbolView } from '@/components/SymbolView';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { MEDAL_TIERS, type Achievement } from '@/domain/achievements';
import { useUiLanguage } from '@/i18n';
import { fontSize, fontWeight, radius, spacing, useTextScale, useTheme } from '@/theme';

import { AppText } from './AppText';
import { MedalEmblem, MEDAL_MARKS } from './MedalVisuals';

const COLUMNS = 3;
/** Average width of a bold letter, compared with the text size. */
const LETTER_WIDTH = 0.6;

type MedalBadgeProps = {
  achievement: Achievement;
  title: string;
  tierLabel: string | null;
  accessibilityLabel: string;
  onPress?: () => void;
};

export function MedalBadge({ achievement, title, tierLabel, accessibilityLabel, onPress }: MedalBadgeProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const scale = useTextScale();
  const format = new Intl.NumberFormat(useUiLanguage());
  const { id, tier, next, value, progress, targets } = achievement;
  const reached = tier ? MEDAL_TIERS.indexOf(tier) + 1 : 0;
  const reference = next?.target ?? targets[targets.length - 1];
  // Always three in a row: on a narrow phone the longest word of the title decides its size
  const tileWidth = (width - spacing.lg * 2) / COLUMNS - spacing.xs * 2 - spacing.sm * 2;
  const longestWord = Math.max(...title.split(' ').map((word) => word.length));
  const titleSize = Math.min(fontSize.small * scale, tileWidth / (longestWord * LETTER_WIDTH));
  const columnStyle = styles.column;

  const tile = (
    <View style={[styles.tile, { backgroundColor: colors.card, borderColor: tier ? colors[tier] + '55' : colors.border }]}>
      <MedalEmblem id={id} tier={tier} />
      <AppText fixed variant="small" style={[styles.title, { fontSize: titleSize }]}>{title}</AppText>

      <View style={[styles.tier, { backgroundColor: tier ? colors[`${tier}Soft`] : colors.cardMuted }]}>
        {tierLabel ? (
          <AppText fixed variant="caption" style={styles.center}>{tierLabel}</AppText>
        ) : (
          <SymbolView name={MEDAL_MARKS.lock} size={13} tintColor={colors.textMuted} accessible={false} />
        )}
      </View>

      <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {MEDAL_TIERS.map((level, index) => {
          const fill = index < reached ? 1 : index === reached ? progress : 0;
          return (
            <View key={level} style={[styles.segment, { backgroundColor: colors.track }]}>
              <View style={[styles.segmentFill, { width: `${fill * 100}%`, backgroundColor: colors[level] }]} />
            </View>
          );
        })}
      </View>
      <AppText fixed variant="caption" color="textMuted" numberOfLines={1} style={styles.center}>
        {format.format(value)}/{format.format(reference)}
      </AppText>
    </View>
  );

  return onPress ? (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [columnStyle, pressed && styles.pressed]}>
      {tile}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={accessibilityLabel} style={columnStyle}>
      {tile}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: `${100 / COLUMNS}%`, padding: spacing.xs },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.78 },
  title: { flexGrow: 1, textAlign: 'center', fontWeight: fontWeight.bold },
  center: { textAlign: 'center' },
  tier: {
    minHeight: 22,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  segments: { flexDirection: 'row', alignSelf: 'stretch', gap: 3, marginTop: spacing.xs },
  segment: { flex: 1, height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  segmentFill: { height: '100%', borderRadius: radius.pill },
});
