// Tab bar of Android and the web: a pill floating over the page, like the system one of iOS, in the
// colors of the app and without blur (old phones). It hides while the keyboard is open.

import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { iconSize, motion, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { SymbolView, type SymbolViewProps } from './SymbolView';

const HEIGHT = 64;
const INNER = spacing.xs + 1;
const LABEL_SIZE = 11;
/** Average width of a letter, compared with the text size. */
const LETTER_WIDTH = 0.58;

const ICONS: Record<string, SymbolViewProps['name']> = {
  index: { ios: 'house.fill', android: 'home', web: 'home' },
  words: { ios: 'book.fill', android: 'menu_book', web: 'menu_book' },
  train: { ios: 'target', android: 'target', web: 'target' },
  challenges: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  profile: { ios: 'person.fill', android: 'person', web: 'person' },
};

const bottomGap = (inset: number) => Math.max(inset, spacing.sm) + spacing.xs;

/** What the bar covers at the bottom of the pages. */
export function floatingTabBarSpace(inset: number): number {
  return HEIGHT + bottomGap(inset);
}

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const [width, setWidth] = useState(0);
  const tabWidth = width / state.routes.length;

  // The highlight slides to the chosen tab
  const position = useSharedValue(state.index);
  useEffect(() => {
    position.set(withSpring(state.index, motion.spring));
  }, [state.index, position]);
  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() * tabWidth }] }));

  if (keyboardOpen) return null;

  const labels = state.routes.map((route) => descriptors[route.key].options.title ?? route.name);
  const longest = Math.max(...labels.map((label) => label.length));
  const labelSize = tabWidth > 0 ? Math.min(LABEL_SIZE, (tabWidth - 2) / (longest * LETTER_WIDTH)) : LABEL_SIZE;

  return (
    <View
      style={[
        styles.bar,
        { bottom: bottomGap(insets.bottom), backgroundColor: colors.card, borderColor: colors.border, shadowColor: colors.shadow },
      ]}>
      <View accessibilityRole="tablist" style={styles.row} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.highlight, { width: tabWidth, backgroundColor: colors.primarySoft }, highlight]}
          />
        ) : null}
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const badge = descriptors[route.key].options.tabBarBadge;
          const color = selected ? 'primary' : 'textMuted';

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={badge ? `${labels[index]}, ${badge}` : labels[index]}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
              <View>
                <SymbolView name={ICONS[route.name]} size={iconSize.lg - 2} tintColor={colors[color]} accessible={false} />
                {badge ? (
                  <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.card }]}>
                    <AppText fixed variant="caption" style={styles.badgeText}>
                      {badge}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText fixed variant="caption" color={color} numberOfLines={1} style={[styles.label, { fontSize: labelSize }]}>
                {labels[index]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    height: HEIGHT,
    padding: INNER,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 8,
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  row: { flex: 1, flexDirection: 'row' },
  highlight: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  pressed: { opacity: 0.6 },
  label: { letterSpacing: 0 },
  badge: {
    position: 'absolute',
    top: -5,
    left: 13,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#ffffff', fontSize: 10, lineHeight: 13, letterSpacing: 0 },
});
