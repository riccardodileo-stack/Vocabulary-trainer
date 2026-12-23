// The sheets from the bottom on Android: the system one has neither the handle nor the round
// corners (the page was drawn over them). Given to every screen by the root layout, it only touches
// the ones presented as a sheet.
//
// The finger inside the page scrolls the page; only from the handle it moves or closes the sheet.
// By itself the system sheet takes every vertical movement: dragging down to go back up the page
// closed it. Two things together avoid that:
// - the scroll view of every page in a sheet has `nestedScrollEnabled`: the sheet then leaves the
//   touches inside it alone;
// - around the page there is a scroll view that never scrolls (`still`). A nested scroll view tells its
//   parent what it can't use (dragging down with the page already at the top), and the sheet would
//   close with that: it stops here.
// The page is only as tall as the part of the sheet on screen, or its end couldn't be reached.

import { useEffect, useState, type ReactElement } from 'react';
import { Dimensions, Platform, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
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

type DetentChange = { data: { index: number; stable: boolean } };

type Props = {
  children: ReactElement;
  /** `sheetAllowedDetents` of the screen: its heights, from the lowest. */
  detents: unknown;
  /** Of the screen: says when the sheet changes height. */
  navigation: unknown;
};

export function AndroidSheet({ children, detents, navigation }: Props) {
  const { colors } = useTheme();
  const heights = Array.isArray(detents) ? (detents as number[]) : [1];
  const [height, setHeight] = useState(0);
  /** Which height it has now; null while it moves: the page is as tall as it can be. */
  const [detent, setDetent] = useState<number | null>(0);

  useEffect(() => {
    const { addListener } = navigation as { addListener: (type: 'sheetDetentChange', listener: (event: DetentChange) => void) => () => void };
    return addListener('sheetDetentChange', ({ data }) => setDetent(data.stable ? data.index : null));
  }, [navigation]);

  // The page ends above the buttons of the system (over them only the background), so the last button
  // is never under them; with the keyboard open, above the keyboard
  const insets = useSafeAreaInsets();
  const { space: keyboard, onPageLayout } = useKeyboardSpace(true, insets.bottom);
  const system = keyboard > 0 ? keyboard : insets.bottom;
  const hidden = detent === null || detent < 0 || detent >= heights.length ? 0 : height * (1 - heights[detent] / heights[heights.length - 1]);
  return (
    <View
      style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}
      onLayout={(event) => {
        setHeight(event.nativeEvent.layout.height);
        onPageLayout(event);
      }}>
      <View style={styles.handleRow}>
        <View style={[styles.handle, { backgroundColor: colors.track }]} />
      </View>
      <ScrollView scrollEnabled={false} nestedScrollEnabled={false} style={styles.still} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={[styles.page, { marginBottom: hidden + system }]}>
          <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0, bottom: 0 }}>{children}</SafeAreaInsetsContext.Provider>
        </View>
      </ScrollView>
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
  still: { flex: 1 },
  page: { flex: 1 },
  // Tall enough for a thumb: it is the only place that moves the sheet
  handleRow: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.md },
  handle: { width: 36, height: 4, borderRadius: radius.pill },
});
