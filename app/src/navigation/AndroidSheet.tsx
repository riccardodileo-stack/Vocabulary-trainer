// The sheets from the bottom on Android: the system one has neither the handle nor the round
// corners (the page was drawn over them). Given to every screen by the root layout, it only touches
// the ones presented as a sheet.

import type { ReactElement } from 'react';
import { Dimensions, Platform, StatusBar, StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

export const SHEET_RADIUS = 28;

/**
 * The tallest a sheet gets. On Android it stops just below the clock: at 1 it goes under it, and
 * the text of the page scrolls behind the hour.
 */
export const FULL_SHEET =
  Platform.OS === 'android' ? 1 - ((StatusBar.currentHeight ?? 24) + spacing.xs) / Dimensions.get('screen').height : 1;

/** Goes with it in the options of a sheet: behind the corners there is the page, not a color. */
export const sheetContent = Platform.OS === 'android' ? { contentStyle: { backgroundColor: 'transparent' } } : {};

export function AndroidSheet({ children }: { children: ReactElement }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <View style={styles.handleRow}>
        <View style={[styles.handle, { backgroundColor: colors.track }]} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    overflow: 'hidden',
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
  },
  handleRow: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.xs },
  handle: { width: 36, height: 4, borderRadius: radius.pill },
});
