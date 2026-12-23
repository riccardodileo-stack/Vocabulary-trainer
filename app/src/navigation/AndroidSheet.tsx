// The sheets from the bottom on Android: the system one has neither the handle nor the round
// corners (the page was drawn over them). Given to every screen by the root layout, it only touches
// the ones presented as a sheet.
//
// The finger inside the page scrolls the page; pulling down when the page is already at the top (or
// from the handle) closes the sheet, as on iOS. By itself the system sheet takes every vertical
// movement: dragging down to go back up the page closed it. So:
// - the scroll view of every page in a sheet is a nested one (navigation/sheetScroll.ts): it hands to the
//   views above it the movements before using them itself;
// - around the page there are two scroll views that never scroll. The outer one is always nested: it is
//   the one the sheet looks at, and it leaves alone the touches inside it. The inner one is the
//   gate: nested only while the page is at the top, otherwise the movements stop there. It opens for the
//   next gesture: the one that brings the page back to the top doesn't close the sheet.
// - pulled down a little it comes back, a little more and it closes (`sheetHeights`).
// The page is only as tall as the part of the sheet on screen, or its end couldn't be reached.

import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Dimensions, Platform, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
import { radius, spacing, useTheme } from '@/theme';

import { SheetScroll } from './sheetScroll';

export const SHEET_RADIUS = 28;

/**
 * The tallest a sheet gets. On Android it stops just below the clock: at 1 it goes under it, and
 * the text of the page scrolls behind the hour.
 */
const FULL_SHEET =
  Platform.OS === 'android' ? 1 - ((StatusBar.currentHeight ?? 24) + spacing.xs) / Dimensions.get('screen').height : 1;

/** Height it goes to on its way out, in parts of the height it opens at. */
const EXIT = 0.66;

/**
 * Heights of a sheet that opens at `open` (parts of the screen) and can be pulled up to the full one;
 * without `open` it is tall from the start.
 * On Android there is one more, lower: the system closes a sheet only when it is pulled down by more
 * than half of itself, so it is given a step to fall to, and once there it closes (AndroidSheet).
 */
export function sheetHeights(open?: number) {
  if (Platform.OS !== 'android') return { sheetAllowedDetents: open ? [open, FULL_SHEET] : [FULL_SHEET] };
  const rest = open ?? 0.75;
  return { sheetAllowedDetents: [rest * EXIT, rest, FULL_SHEET], sheetInitialDetentIndex: open ? 1 : 2 };
}

/** Goes with it in the options of a sheet: behind the corners there is the page, not a color. */
export const sheetContent = Platform.OS === 'android' ? { contentStyle: { backgroundColor: 'transparent' } } : {};

/** Counts as the top: a page that fits whole can still move by a hair (`sheetPage`). */
const AT_TOP = 6;

type DetentChange = { data: { index: number; stable: boolean } };

type Props = {
  children: ReactElement;
  /** Of the screen: its heights come from `sheetHeights`. */
  options: { sheetAllowedDetents?: unknown; sheetInitialDetentIndex?: unknown };
  /** Of the screen: says when the sheet changes height. */
  navigation: unknown;
};

export function AndroidSheet({ children, options, navigation }: Props) {
  const { colors } = useTheme();
  const heights = Array.isArray(options.sheetAllowedDetents) ? (options.sheetAllowedDetents as number[]) : [1];
  const [height, setHeight] = useState(0);
  /** Which height it has now; null while it moves: the page is as tall as it can be. */
  const [detent, setDetent] = useState<number | null>(Number(options.sheetInitialDetentIndex ?? 0));

  const closing = useRef(false);
  useEffect(() => {
    const { addListener, goBack } = navigation as {
      addListener: (type: 'sheetDetentChange', listener: (event: DetentChange) => void) => () => void;
      goBack: () => void;
    };
    return addListener('sheetDetentChange', ({ data }) => {
      if (!data.stable) setDetent(null);
      else if (data.index > 0) setDetent(data.index);
      else if (!closing.current) {
        closing.current = true;
        goBack();
      }
    });
  }, [navigation]);

  const [atTop, setAtTop] = useState(true);
  const onPageScroll = useCallback((offset: number) => setAtTop(offset <= AT_TOP), []);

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
      <ScrollView {...STILL} nestedScrollEnabled>
        <ScrollView {...STILL} nestedScrollEnabled={atTop}>
          <View style={[styles.page, { marginBottom: hidden + system }]}>
            <SheetScroll.Provider value={onPageScroll}>
              <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0, bottom: 0 }}>{children}</SafeAreaInsetsContext.Provider>
            </SheetScroll.Provider>
          </View>
        </ScrollView>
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
  page: { flex: 1 },
  // Tall enough for a thumb
  handleRow: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.md },
  handle: { width: 36, height: 4, borderRadius: radius.pill },
});

/** A scroll view that never scrolls, as tall as its room. */
const STILL = { scrollEnabled: false, style: styles.page, contentContainerStyle: styles.page, keyboardShouldPersistTaps: 'handled' } as const;
