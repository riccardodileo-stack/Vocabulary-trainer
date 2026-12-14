import { createContext, useMemo, useRef, type ComponentRef, type RefObject } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type FlatListProps, type ScrollViewProps } from 'react-native';

import { LayoutAnimationConfig } from 'react-native-reanimated';

import { useTabSwipe, type TabRoute } from '@/navigation/tabSwipe';
import { spacing, useTheme } from '@/theme';

type TabSwipeProps = {
  /** Set on the root screen of a tab to switch tabs with a horizontal swipe. */
  tab?: TabRoute;
};

/** The scroll view of the screen (the guided tour scrolls to the element it highlights). */
export const ScreenScroll = createContext<RefObject<ComponentRef<typeof ScrollView> | null> | null>(null);

export const ScreenViewport = createContext<{
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  subscribe: (listener: () => void) => () => void;
} | null>(null);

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

  const scrollView = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={[{ backgroundColor: colors.background }, style]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...rest}
      ref={scrollRef}
      scrollEventThrottle={scrollEventThrottle ?? (trackViewport ? 64 : undefined)}
      onScroll={trackViewport ? (event) => { onScroll?.(event); notifyViewport(); } : onScroll}
      onLayout={trackViewport ? (event) => { onLayout?.(event); notifyViewport(); } : onLayout}
      onContentSizeChange={trackViewport ? (width, height) => {
        onContentSizeChange?.(width, height);
        notifyViewport();
      } : onContentSizeChange}
    >
      <ScreenScroll.Provider value={scrollRef}>
        <ScreenViewport.Provider value={trackViewport ? viewport : null}>
          <LayoutAnimationConfig skipEntering>{children}</LayoutAnimationConfig>
        </ScreenViewport.Provider>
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
  ...rest
}: FlatListProps<T> & TabSwipeProps) {
  const { colors } = useTheme();
  const swipeHandlers = useTabSwipe(tab);

  return (
    <View style={styles.container} {...swipeHandlers}>
      <FlatList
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
