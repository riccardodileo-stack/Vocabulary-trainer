// The header of the pages on Android, drawn by us like the one of iOS, so it is the same on every
// phone: title in the middle, round back button, action on the right in a pill. The first page of a
// tab has the big title on the left, which leaves its place to the small one when the page scrolls.
// iOS keeps the system header.

import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Stack } from 'expo-router';
import Animated, { interpolate, makeMutable, useAnimatedStyle, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { SymbolView } from '@/components/SymbolView';
import { useT } from '@/i18n';
import { motion, radius, spacing, useTheme } from '@/theme';

const HEIGHT = 54;
const BUTTON = 40;
/** The title is this big, unless it doesn't fit between the buttons. */
const TITLE_SIZE = 17;
const MIN_TITLE_SIZE = 13;
/** Average width of a bold letter, as a part of its size. */
const LETTER_WIDTH = 0.56;
const BACK = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } as const;

// 0 = the page is at the top, 1 = it has scrolled. Written by the page (components/Screen.tsx), read by
// its header, which is drawn outside of it: they meet here, by the key of the route.
const scrolled = new Map<string, SharedValue<number>>();

function scrolledOf(routeKey: string): SharedValue<number> {
  let value = scrolled.get(routeKey);
  if (!value) {
    value = makeMutable(0);
    scrolled.set(routeKey, value);
  }
  return value;
}

/** The page tells its header when it leaves the top or goes back to it (not at every movement). */
export function setHeaderScrolled(routeKey: string, value: boolean) {
  scrolled.get(routeKey)?.set(withTiming(value ? 1 : 0, { duration: motion.fast }));
}

type HeaderProps = {
  route: { key: string; name: string };
  /** The page behind this one (also in the stack that holds this one), if there is one. */
  back?: object;
  navigation: { goBack: () => void; getState: () => { routes: { key: string }[] } };
  options: {
    title?: string;
    headerLargeTitle?: boolean;
    headerBackVisible?: boolean;
    presentation?: string;
    headerRight?: (props: { canGoBack: boolean }) => ReactNode;
  };
};

function AndroidHeader({ route, back, navigation, options }: HeaderProps) {
  const t = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const progress = scrolledOf(route.key);
  const title = options.title ?? '';
  const large = options.headerLargeTitle === true;
  const right = options.headerRight?.({ canGoBack: false });
  // `back` and not the index in the state: while a page opens the state is still the one before it,
  // and the first page opened in a stack had no back button.
  const inStack = back != null && navigation.getState().routes[0]?.key !== route.key;
  // A window with its own "Done" is closed by it, as on iOS
  const closedByAction = !!right && options.presentation === 'modal';
  const canGoBack =
    options.headerBackVisible !== false && ((inStack && !closedByAction) || (back != null && !right && !large));

  useEffect(() => () => void scrolled.delete(route.key), [route.key]);

  const line = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const small = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [8, 0]) }],
  }));
  const big = useAnimatedStyle(() => ({
    opacity: 1 - progress.get(),
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [0, -14]) }],
  }));

  // In the middle of the screen, with the same room on both sides
  const sides = right ? SIDE_WITH_ACTION : SIDE;
  const size = Math.max(MIN_TITLE_SIZE, Math.min(TITLE_SIZE, (width - sides * 2) / (Math.max(title.length, 1) * LETTER_WIDTH)));
  const smallTitle = (
    <AppText fixed variant="bodyBold" numberOfLines={1} accessibilityRole={large ? undefined : 'header'} style={{ fontSize: size, textAlign: 'center' }}>
      {title}
    </AppText>
  );

  return (
    <View style={[styles.header, { paddingTop: insets.top, height: insets.top + HEIGHT, backgroundColor: colors.background }]}>
      <View pointerEvents="none" style={[styles.middle, { top: insets.top, left: sides, right: sides }]}>
        {large ? <Animated.View style={small}>{smallTitle}</Animated.View> : smallTitle}
      </View>
      {canGoBack ? (
        <Pressable
          onPress={navigation.goBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t.tour.back}
          style={({ pressed }) => [styles.back, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}>
          <SymbolView name={BACK} size={28} tintColor={colors.text} accessible={false} />
        </Pressable>
      ) : null}
      {large ? (
        <Animated.View style={[styles.large, big]}>
          <AppText fixed variant="hero" numberOfLines={1} accessibilityRole="header">
            {title}
          </AppText>
        </Animated.View>
      ) : (
        <View style={styles.fill} />
      )}
      {right}
      <Animated.View pointerEvents="none" style={[styles.line, { backgroundColor: colors.border }, line]} />
    </View>
  );
}

type StackOptions = Exclude<NonNullable<ComponentProps<typeof Stack>['screenOptions']>, (...args: never[]) => unknown>;

/** Goes in the `screenOptions` of every stack that has a header. */
export const headerOptions: StackOptions =
  Platform.OS === 'android' ? { header: (props) => <AndroidHeader {...(props as unknown as HeaderProps)} /> } : {};

const SIDE = spacing.md + BUTTON + spacing.sm;
const SIDE_WITH_ACTION = spacing.md + 78 + spacing.xs;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  middle: { position: 'absolute', height: HEIGHT, justifyContent: 'center' },
  back: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 2,
  },
  large: { flex: 1, paddingLeft: spacing.xs },
  fill: { flex: 1 },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.6 },
});
