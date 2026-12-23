import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, TextInput, View, type FlatListProps, type ScrollViewProps } from 'react-native';

import { useRoute } from 'expo-router';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardSpace, useWritingRoom } from '@/hooks/useKeyboardSpace';
import { setHeaderScrolled } from '@/navigation/AndroidHeader';
import { sheetPage, useSheetScroll } from '@/navigation/sheetScroll';
import { TabBarSpace } from '@/navigation/tabBarSpace';
import { useTabSwipe, type TabRoute } from '@/navigation/tabSwipe';
import { useOnboardingStore } from '@/store/onboardingStore';
import { spacing, useTheme } from '@/theme';

type TabSwipeProps = {
  /** Set on the root screen of a tab to switch tabs with a horizontal swipe. */
  tab?: TabRoute;
};

const ANDROID = Platform.OS === 'android';

/**
 * Android draws under the system bars and does not move the content by itself, as iOS does: the
 * space at the bottom (tab bar or system buttons) and, without a header, at the top (clock).
 */
function useAndroidInsets(noHeader = false) {
  const insets = useSafeAreaInsets();
  const tabBar = useContext(TabBarSpace);
  return {
    top: ANDROID && noHeader ? insets.top : 0,
    bottom: tabBar || (ANDROID ? insets.bottom : 0),
  };
}

/** Android: tells the header when the page leaves the top (one message, not one per movement). */
function useHeaderScroll() {
  const { key } = useRoute();
  const past = useRef(false);
  return (y: number) => {
    const now = y > HEADER_CHANGES_AT;
    if (now === past.current) return;
    past.current = now;
    setHeaderScrolled(key, now);
  };
}

const HEADER_CHANGES_AT = 14;

/** The scroll view of the screen (the guided tour scrolls to the element it highlights). */
export const ScreenScroll = createContext<RefObject<ComponentRef<typeof ScrollView> | null> | null>(null);

/**
 * Space that iOS leaves above the content when the page is at the top (header, large title,
 * status bar): measured once at the first layout. The tour uses it to scroll an element up
 * to the top of the page without leaving it under the header.
 */
export const ScreenTopInset = createContext<RefObject<number | null> | null>(null);

export const ScreenViewport = createContext<{
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  subscribe: (listener: () => void) => () => void;
} | null>(null);

type ScrollLike = { measureInWindow: ComponentRef<typeof View>['measureInWindow']; getInnerViewRef?: () => ComponentRef<typeof View> | null };

/**
 * At the first layouts the page is at the top: where the content starts = the space above it
 * (header, large title, status bar). iOS may add it a moment later: measured again shortly
 * after, the largest value counts.
 */
function measureTopInsetOf(getScroll: () => unknown, topInset: RefObject<number | null>) {
  if (ANDROID) return;
  const measure = () => {
    const scroll = getScroll() as ScrollLike | null;
    const inner = scroll?.getInnerViewRef?.();
    if (!scroll || !inner) return;
    scroll.measureInWindow((_x, scrollY) => {
      inner.measureInWindow((_ix, innerY) => {
        const inset = innerY - scrollY;
        if (inset >= 0 && inset > (topInset.current ?? -1)) topInset.current = inset;
      });
    });
  };
  requestAnimationFrame(measure);
  setTimeout(measure, 600);
}

/**
 * Scrollable page with the app background.
 * contentInsetAdjustmentBehavior keeps content clear of the header and tab bar on iOS.
 *
 * The ScrollView is the first view of the screen whenever possible: iOS computes the
 * space under the header from it, and a wrapper can leave content hidden behind the
 * header. Only tab roots need the wrapper, to catch the swipe between tabs.
 */
export function Screen({
  tab,
  trackViewport = false,
  noHeader = false,
  sheet = false,
  keyboardReveal,
  keepVisible,
  contentContainerStyle,
  style,
  children,
  onLayout,
  onScroll,
  onContentSizeChange,
  scrollEventThrottle,
  ...rest
}: ScrollViewProps & TabSwipeProps & {
  trackViewport?: boolean;
  /** The page has no header: on Android the content starts under the clock and slides behind a strip. */
  noHeader?: boolean;
  /** Inside a sheet: on Android the sheet makes room for the keyboard (navigation/AndroidSheet.tsx). */
  sheet?: boolean;
  /** Android: what must stay visible under the field being written (a button, the answer). */
  keyboardReveal?: number;
  /** Android: what must not go out at the top meanwhile (the word asked). It wins over `keyboardReveal`. */
  keepVisible?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const { colors } = useTheme();
  const swipeHandlers = useTabSwipe(tab);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const topInset = useRef<number | null>(null);
  // During the tour the page may scroll above 0 (the top, under the header): see ScreenTopInset
  const tourActive = useOnboardingStore((state) => state.tourActive);
  const listeners = useRef(new Set<() => void>());
  const viewport = useMemo(() => ({
    scrollRef,
    subscribe(listener: () => void) {
      const currentListeners = listeners.current;
      currentListeners.add(listener);
      return () => { currentListeners.delete(listener); };
    },
  }), []);
  const space = useAndroidInsets(noHeader);
  const insets = useSafeAreaInsets();
  const { space: keyboard, onPageLayout } = useKeyboardSpace(!sheet, insets.bottom);

  // In a sheet the room for the keyboard is made by the sheet, but the field must come into view too
  const writing = useWritingRoom();

  const sheetScroll = useSheetScroll();
  const tellHeader = useHeaderScroll();

  // Android: with the keyboard open the page is shorter; the field being written is brought into view
  const offset = useRef(0);
  const reveal = () => {
    const input = TextInput.State.currentlyFocusedInput();
    const page = scrollRef.current;
    if (!input || !page) return;
    input.measureInWindow((_x, top, _w, height) => {
      (page as unknown as ScrollLike).measureInWindow((_px, pageTop, _pw, pageHeight) => {
        const under = top + height - (pageTop + pageHeight);
        const scroll = (firstTop: number) => {
          // The field and what follows it, without pushing out at the top what must be read (or the
          // field itself); the field comes before everything
          const wanted = Math.min(under + (keyboardReveal ?? spacing.lg), firstTop - pageTop - spacing.sm);
          const move = Math.max(wanted, under + spacing.xs);
          // A quiz (keyboardReveal) goes back too, to show as much of the question as possible
          if (move > 1 || (keyboardReveal !== undefined && move < -1)) page.scrollTo({ y: Math.max(0, offset.current + move) });
        };
        const first = keepVisible?.current;
        if (first) first.measureInWindow((_fx, firstTop) => scroll(firstTop));
        else scroll(top);
      });
    });
  };
  const revealRef = useRef(reveal);
  useEffect(() => {
    revealRef.current = reveal;
  });
  const [contentHeight, setContentHeight] = useState(0);
  useEffect(() => {
    if (keyboard === 0 && !(sheet && writing)) return;
    // Again when the page has settled (the next word slides in)
    const timers = [80, 380].map((wait) => setTimeout(() => revealRef.current(), wait));
    return () => timers.forEach(clearTimeout);
  }, [keyboard, sheet, writing, contentHeight, keyboardReveal]);
  const notifyViewport = () => listeners.current.forEach((listener) => listener());

  const measureTopInset = () => measureTopInsetOf(() => scrollRef.current, topInset);

  const scrollView = (
    <ScrollView
      // In a sheet the finger scrolls the page (navigation/sheetScroll.ts)
      {...(sheet ? sheetScroll : null)}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={[{ backgroundColor: colors.background }, style]}
      contentContainerStyle={[
        styles.content,
        contentContainerStyle,
        sheet && sheetPage,
        space.top > 0 && { paddingTop: space.top + spacing.lg },
        space.bottom > 0 && { paddingBottom: (keyboard > 0 ? 0 : space.bottom) + spacing.lg },
      ]}
      {...rest}
      ref={scrollRef}
      scrollToOverflowEnabled={tourActive}
      scrollEventThrottle={scrollEventThrottle ?? (ANDROID ? 32 : trackViewport ? 64 : undefined)}
      onScroll={ANDROID || trackViewport ? (event) => {
        offset.current = event.nativeEvent.contentOffset.y;
        if (ANDROID) tellHeader(offset.current);
        if (sheet) sheetScroll.onScroll?.(event);
        onScroll?.(event);
        if (trackViewport) notifyViewport();
      } : onScroll}
      onLayout={(event) => {
        onLayout?.(event);
        measureTopInset();
        if (trackViewport) notifyViewport();
      }}
      onContentSizeChange={ANDROID || trackViewport ? (width, height) => {
        onContentSizeChange?.(width, height);
        if (ANDROID) setContentHeight(height);
        if (trackViewport) notifyViewport();
      } : onContentSizeChange}
    >
      <ScreenScroll.Provider value={scrollRef}>
        <ScreenTopInset.Provider value={topInset}>
          <ScreenViewport.Provider value={trackViewport ? viewport : null}>
            <LayoutAnimationConfig skipEntering>{children}</LayoutAnimationConfig>
          </ScreenViewport.Provider>
        </ScreenTopInset.Provider>
      </ScreenScroll.Provider>
    </ScrollView>
  );

  if (!swipeHandlers && !ANDROID) {
    return scrollView;
  }

  return (
    <View style={[styles.container, { paddingBottom: keyboard, backgroundColor: colors.background }]} onLayout={onPageLayout} {...swipeHandlers}>
      {scrollView}
      {space.top > 0 ? (
        <View pointerEvents="none" style={[styles.statusStrip, { height: space.top, backgroundColor: colors.background }]} />
      ) : null}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

/** Like Screen, with virtualization for long lists. */
export function ListScreen<T>({
  tab,
  contentContainerStyle,
  style,
  onLayout,
  ...rest
}: FlatListProps<T> & TabSwipeProps) {
  const { colors } = useTheme();
  const swipeHandlers = useTabSwipe(tab);
  const space = useAndroidInsets();
  const tellHeader = useHeaderScroll();
  const listRef = useRef<FlatList<T>>(null);
  const topInset = useRef<number | null>(null);
  const tourActive = useOnboardingStore((state) => state.tourActive);
  // The list's scroll view, for the guided tour (like Screen's)
  const scrollRef = useMemo(
    () =>
      ({
        get current() {
          return listRef.current?.getNativeScrollRef() ?? null;
        },
      }) as unknown as RefObject<ComponentRef<typeof ScrollView> | null>,
    []
  );

  return (
    <View style={styles.container} {...swipeHandlers}>
      <ScreenScroll.Provider value={scrollRef}>
      <ScreenTopInset.Provider value={topInset}>
      <FlatList
        ref={listRef}
        scrollToOverflowEnabled={tourActive}
        onLayout={(event) => {
          onLayout?.(event);
          measureTopInsetOf(() => scrollRef.current, topInset);
        }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        ItemSeparatorComponent={Separator}
        // Android: fewer rows at a time, the oldest phones draw them slowly
        initialNumToRender={ANDROID ? 9 : 15}
        maxToRenderPerBatch={ANDROID ? 6 : 10}
        windowSize={ANDROID ? 5 : 7}
        onScroll={ANDROID ? (event) => tellHeader(event.nativeEvent.contentOffset.y) : undefined}
        scrollEventThrottle={ANDROID ? 32 : undefined}
        style={[{ backgroundColor: colors.background }, style]}
        contentContainerStyle={[styles.listContent, contentContainerStyle, space.bottom > 0 && { paddingBottom: space.bottom + spacing.lg }]}
        {...rest}
      />
      </ScreenTopInset.Provider>
      </ScreenScroll.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  listContent: {
    padding: spacing.lg,
  },
  statusStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  separator: {
    height: spacing.md,
  },
});
