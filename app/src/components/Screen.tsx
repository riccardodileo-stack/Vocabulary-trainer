import { createContext, useMemo, useRef, type ComponentRef, type RefObject } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type FlatListProps, type ScrollViewProps } from 'react-native';

import { LayoutAnimationConfig } from 'react-native-reanimated';

import { useTabSwipe, type TabRoute } from '@/navigation/tabSwipe';
import { useOnboardingStore } from '@/store/onboardingStore';
import { spacing, useTheme } from '@/theme';

type TabSwipeProps = {
  /** Set on the root screen of a tab to switch tabs with a horizontal swipe. */
  tab?: TabRoute;
};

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
  contentContainerStyle,
  style,
  children,
  onLayout,
  onScroll,
  onContentSizeChange,
  scrollEventThrottle,
  ...rest
}: ScrollViewProps & TabSwipeProps & { trackViewport?: boolean }) {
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
  const notifyViewport = () => listeners.current.forEach((listener) => listener());

  const measureTopInset = () => measureTopInsetOf(() => scrollRef.current, topInset);

  const scrollView = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={[{ backgroundColor: colors.background }, style]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...rest}
      ref={scrollRef}
      scrollToOverflowEnabled={tourActive}
      scrollEventThrottle={scrollEventThrottle ?? (trackViewport ? 64 : undefined)}
      onScroll={trackViewport ? (event) => { onScroll?.(event); notifyViewport(); } : onScroll}
      onLayout={(event) => {
        onLayout?.(event);
        measureTopInset();
        if (trackViewport) notifyViewport();
      }}
      onContentSizeChange={trackViewport ? (width, height) => {
        onContentSizeChange?.(width, height);
        notifyViewport();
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

  if (!swipeHandlers) {
    return scrollView;
  }

  return (
    <View style={styles.container} {...swipeHandlers}>
      {scrollView}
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
        initialNumToRender={15}
        windowSize={7}
        style={[{ backgroundColor: colors.background }, style]}
        contentContainerStyle={[styles.listContent, contentContainerStyle]}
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
  separator: {
    height: spacing.md,
  },
});
