// The guided tour: everything darker except the element it talks about, and Goricheco's bubble
// that explains it, with "Next", "Back", "Skip this part" and "Skip the tour".
//
// It goes from tab to tab by itself (each step says its screen, domain/onboarding.ts), waits
// for the element to be on screen (<TourTarget>, scrolled into view only when needed) and
// leaves a window in the dark layer around it. A step without element, or whose element isn't
// there (e.g. an empty list), shows the bubble alone in the middle. The tour sits in a
// transparent Modal, so it covers the tab bar too and nothing else can be touched while it is on.
//
// Kept light so it stays smooth on any phone:
// - the dark layer is four plain rectangles (above, below, left, right of the window) moved
//   only with transforms on the UI thread: no layout and no big rounded borders to redraw;
//   four small corner pieces round the window's corners (also moved with transforms);
// - between two steps nothing disappears: the window and the bubble glide to the next place,
//   only the bubble's words fade;
// - while the tour is on, the 3D mascot of Home is paused (app/(tabs)/index.tsx).

import { GorichecoPose } from '@/components/goricheco/GorichecoPose';
import { router, usePathname } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, PixelRatio, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { canSkipSection, nextSectionStep, tourSteps } from '@/domain/onboarding';
import { useT } from '@/i18n';
import { useOnboardingStore } from '@/store/onboardingStore';
import { radius, spacing, useTheme } from '@/theme';

import { locateTarget, setTourOrigin, type TourRect } from './registry';

/** Space around the highlighted element. */
const PAD = 8;
/** How dark the rest is. */
const DIM = 'rgba(0, 0, 0, 0.62)';
/** Edges on whole pixels of the screen: in between, a thin line showed where the dark pieces meet. */
const PIXELS = PixelRatio.get();
function onPixel(value: number) {
  'worklet';
  return Math.round(value * PIXELS) / PIXELS;
}
/** How long the window and the bubble take to move to the next step. */
const MOVE_MS = 320;
const MOVE_EASING = Easing.out(Easing.cubic);
/** Rounded corners of the window, like the bubble. */
const CORNER = radius.lg;
/**
 * A corner: a small square that darkens what is outside a quarter circle, so the window gets
 * rounded corners. Inside it a dark ring (thick enough to fill the square's corner) centred on
 * the corner of the quarter circle; the square clips it.
 */
const RING = CORNER;
function cornerRing(cx: number, cy: number) {
  return {
    position: 'absolute' as const,
    left: cx - (CORNER + RING),
    top: cy - (CORNER + RING),
    width: (CORNER + RING) * 2,
    height: (CORNER + RING) * 2,
    borderRadius: CORNER + RING,
    borderWidth: RING,
    borderColor: DIM,
  };
}
const CORNER_RINGS = {
  topLeft: cornerRing(CORNER, CORNER),
  topRight: cornerRing(0, CORNER),
  bottomLeft: cornerRing(CORNER, 0),
  bottomRight: cornerRing(0, 0),
};

/** Waits for the element of a step: it may need the tab to open and the screen to lay out. */
async function findTarget(id: string, screenHeight: number): Promise<TourRect | null> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const rect = await locateTarget(id, screenHeight);
    if (rect) return rect;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
}

export function TourOverlay() {
  const active = useOnboardingStore((state) => state.tourActive);
  const kind = useOnboardingStore((state) => state.tourKind);
  // Built anew for each tour: nothing of the one before stays on screen
  return active ? <Tour key={kind} /> : null;
}

function Tour() {
  const t = useT();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const pathname = usePathname();
  const kind = useOnboardingStore((state) => state.tourKind);
  const steps = tourSteps(kind);
  // The first launch and "Watch the tour again"; the others are about one section
  const general = kind === 'start' || kind === 'all';
  const index = useOnboardingStore((state) => state.tourStep);
  const goToStep = useOnboardingStore((state) => state.goToStep);
  const endTour = useOnboardingStore((state) => state.endTour);
  const skipTour = useOnboardingStore((state) => state.skipTour);
  // The window of the shown step: null for a step without element
  const [rect, setRect] = useState<TourRect | null>(null);
  // The step on screen: until the next one is found, the previous one stays (dimmed)
  const [shownStep, setShownStep] = useState(-1);
  const [bubbleHeight, setBubbleHeight] = useState(0);

  const moving = shownStep !== index;
  const shown = steps[Math.max(shownStep, 0)] ?? steps[0];
  const step = steps[index] ?? steps[0];
  const last = shownStep >= steps.length - 1;

  // The window (x, y, width, height) moves smoothly from one element to the next. Its start:
  // a point in the middle of the screen (all dark).
  const hx = useSharedValue(window.width / 2);
  const hy = useSharedValue(window.height / 2);
  const hw = useSharedValue(0);
  const hh = useSharedValue(0);
  const bubbleTop = useSharedValue(window.height);
  const bubbleOpacity = useSharedValue(0);
  const mascotScale = useSharedValue(1);

  const originRef = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    setTourOrigin(originRef);
    return () => setTourOrigin(null);
  }, []);

  const W = window.width;
  const H = window.height;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (pathname !== step.route) {
        router.navigate(step.route);
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const found = step.target ? await findTarget(step.target, H) : null;
      if (cancelled) return;
      const target = found
        ? { x: found.x - PAD, y: found.y - PAD, width: found.width + PAD * 2, height: found.height + PAD * 2 }
        : null;
      const duration = reduceMotion ? 0 : MOVE_MS;
      const move = (value: typeof hx, to: number) => value.set(withTiming(to, { duration, easing: MOVE_EASING }));
      // No element: the window closes into a point in the middle (all dark)
      move(hx, target ? target.x : W / 2);
      move(hy, target ? target.y : H / 2);
      move(hw, target ? target.width : 0);
      move(hh, target ? target.height : 0);
      setRect(target);
      setShownStep(index);
      // The page may still be settling (a list loading, a header growing): look again once
      if (found && step.target) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        if (cancelled) return;
        const again = await locateTarget(step.target, H);
        if (cancelled || !again) return;
        if (Math.abs(again.x - found.x) > 2 || Math.abs(again.y - found.y) > 2 || Math.abs(again.height - found.height) > 2) {
          const moved = { x: again.x - PAD, y: again.y - PAD, width: again.width + PAD * 2, height: again.height + PAD * 2 };
          move(hx, moved.x);
          move(hy, moved.y);
          move(hw, moved.width);
          move(hh, moved.height);
          setRect(moved);
        }
      }
      if (!reduceMotion) {
        mascotScale.set(withSequence(withTiming(1.12, { duration: 120 }), withSpring(1, { damping: 12, stiffness: 220 })));
      }
    })();
    return () => {
      cancelled = true;
    };
    // Looks for the element when the step changes (or the window turns)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, W, H]);

  // The bubble below the element when it fits, otherwise above it; in the middle without one
  const height = bubbleHeight || 220;
  const top = (() => {
    if (!rect) return Math.max(insets.top, (H - height) / 2);
    const below = rect.y + rect.height + spacing.md;
    if (below + height <= H - insets.bottom - spacing.md) return below;
    const above = rect.y - spacing.md - height;
    if (above >= insets.top + spacing.sm) return above;
    // A tall element (it fills the screen): the bubble at the bottom, over its lower part
    return H - insets.bottom - spacing.lg - height;
  })();

  useEffect(() => {
    if (shownStep < 0 || !bubbleHeight) return;
    const duration = reduceMotion ? 0 : MOVE_MS;
    // The first time it comes up from a bit lower; then it glides
    if (bubbleOpacity.get() === 0) bubbleTop.set(top + spacing.xl);
    bubbleTop.set(withTiming(top, { duration, easing: MOVE_EASING }));
  }, [top, shownStep, bubbleHeight, reduceMotion, bubbleTop, bubbleOpacity]);

  useEffect(() => {
    // Ready: fully visible; looking for the next element: a bit faded, buttons off
    const to = shownStep < 0 || !bubbleHeight ? 0 : moving ? 0.55 : 1;
    bubbleOpacity.set(withTiming(to, { duration: reduceMotion ? 0 : 160 }));
  }, [moving, shownStep, bubbleHeight, reduceMotion, bubbleOpacity]);

  // Four dark rectangles around the window, moved only with transforms
  const aboveStyle = useAnimatedStyle(() => ({ transform: [{ translateY: onPixel(hy.get()) - H }] }));
  const belowStyle = useAnimatedStyle(() => ({ transform: [{ translateY: onPixel(hy.get() + hh.get()) }] }));
  // Left and right: full-screen rectangles squeezed to the window's height and pushed beside it
  const leftStyle = useAnimatedStyle(() => {
    const y = onPixel(hy.get());
    const h = Math.max(0, onPixel(hy.get() + hh.get()) - y);
    return { transform: [{ translateX: onPixel(hx.get()) - W }, { translateY: y + h / 2 - H / 2 }, { scaleY: h / H }] };
  });
  const rightStyle = useAnimatedStyle(() => {
    const y = onPixel(hy.get());
    const h = Math.max(0, onPixel(hy.get() + hh.get()) - y);
    return { transform: [{ translateX: onPixel(hx.get() + hw.get()) }, { translateY: y + h / 2 - H / 2 }, { scaleY: h / H }] };
  });
  // The four corners follow the window's corners (hidden while it is a point)
  const cornerVisible = () => {
    'worklet';
    return hw.get() >= CORNER * 2 && hh.get() >= CORNER * 2 ? 1 : 0;
  };
  const topLeftStyle = useAnimatedStyle(() => ({
    opacity: cornerVisible(),
    transform: [{ translateX: onPixel(hx.get()) }, { translateY: onPixel(hy.get()) }],
  }));
  const topRightStyle = useAnimatedStyle(() => ({
    opacity: cornerVisible(),
    transform: [{ translateX: onPixel(hx.get() + hw.get()) - CORNER }, { translateY: onPixel(hy.get()) }],
  }));
  const bottomLeftStyle = useAnimatedStyle(() => ({
    opacity: cornerVisible(),
    transform: [{ translateX: onPixel(hx.get()) }, { translateY: onPixel(hy.get() + hh.get()) - CORNER }],
  }));
  const bottomRightStyle = useAnimatedStyle(() => ({
    opacity: cornerVisible(),
    transform: [{ translateX: onPixel(hx.get() + hw.get()) - CORNER }, { translateY: onPixel(hy.get() + hh.get()) - CORNER }],
  }));
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: bubbleOpacity.get(),
    transform: [{ translateY: bubbleTop.get() }],
  }));
  const mascotStyle = useAnimatedStyle(() => ({ transform: [{ scale: mascotScale.get() }] }));

  const next = () => (last ? endTour() : goToStep(shownStep + 1));
  const back = () => goToStep(Math.max(0, shownStep - 1));
  const skipSection = () => goToStep(nextSectionStep(steps, shownStep));
  // The whole tour doesn't promise the other sections for later
  const texts = kind === 'all' && shown.id === 'hello' ? t.tour.helloAll : t.tour.steps[shown.id as keyof typeof t.tour.steps];
  // Where to find what a step talks about, when it is not on screen ("Profile › Settings › …")
  const path =
    shown.id === 'settings'
      ? [t.tabs.profile, t.settings.title]
      : shown.id === 'feedback'
        ? [t.tabs.profile, t.settings.title, t.feedback.title]
        : null;
  const panel = { width: W, height: H, backgroundColor: DIM };

  return (
    <>
    {/* The corner of the screen, in the window of the pages (the tour is in one of its own) */}
    <View ref={originRef} collapsable={false} pointerEvents="none" style={styles.origin} />
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={skipTour}>
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        <Animated.View pointerEvents="none" style={[styles.panel, panel, aboveStyle]} />
        <Animated.View pointerEvents="none" style={[styles.panel, panel, belowStyle]} />
        <Animated.View pointerEvents="none" style={[styles.panel, panel, leftStyle]} />
        <Animated.View pointerEvents="none" style={[styles.panel, panel, rightStyle]} />
        <Animated.View pointerEvents="none" style={[styles.corner, topLeftStyle]}>
          <View style={CORNER_RINGS.topLeft} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.corner, topRightStyle]}>
          <View style={CORNER_RINGS.topRight} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.corner, bottomLeftStyle]}>
          <View style={CORNER_RINGS.bottomLeft} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.corner, bottomRightStyle]}>
          <View style={CORNER_RINGS.bottomRight} />
        </Animated.View>

        {shownStep >= 0 ? (
          <Animated.View
            pointerEvents={moving ? 'none' : 'auto'}
            onLayout={(event) => setBubbleHeight(event.nativeEvent.layout.height)}
            style={[styles.bubble, { backgroundColor: colors.card, borderColor: colors.border }, bubbleStyle]}
            accessibilityLiveRegion="polite">
            <View style={styles.header}>
              <Animated.View style={mascotStyle}>
                <GorichecoPose scene="saluto" style={styles.mascot} />
              </Animated.View>
              <Animated.View key={`title-${shown.id}`} entering={reduceMotion ? undefined : FadeIn.duration(200)} style={styles.texts}>
                {/* The title has a line of its own: next to the button long words were cut */}
                <View style={styles.counterRow}>
                  <AppText variant="caption" color="textMuted">
                    {t.tour.counter(shownStep + 1, steps.length)}
                  </AppText>
                  {!last ? (
                    <Pressable
                      onPress={skipTour}
                      accessibilityRole="button"
                      accessibilityLabel={general ? t.tour.skipAll : t.tour.skip}
                      hitSlop={spacing.sm}
                      style={({ pressed }) => [styles.close, { backgroundColor: colors.cardMuted }, pressed && styles.pressed]}>
                      <AppText fixed variant="small" color="textMuted">
                        {general ? t.tour.skipAll : t.tour.skip}
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
                <AppText variant="bodyBold" accessibilityRole="header">
                  {texts.title}
                </AppText>
              </Animated.View>
            </View>
            <Animated.View key={`body-${shown.id}`} entering={reduceMotion ? undefined : FadeIn.duration(200)} style={styles.body}>
              <AppText>{texts.body}</AppText>
              {path ? (
                <View style={styles.path} accessibilityLabel={path.join(', ')}>
                  {path.map((item, i) => (
                    <View key={item} style={styles.pathItem}>
                      {i > 0 ? (
                        <AppText variant="small" color="textMuted">
                          ›
                        </AppText>
                      ) : null}
                      <View
                        style={[
                          styles.pathChip,
                          { backgroundColor: i === path.length - 1 ? colors.primarySoft : colors.cardMuted },
                        ]}>
                        <AppText variant="small" color={i === path.length - 1 ? 'primaryStrong' : 'textMuted'}>
                          {item}
                        </AppText>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </Animated.View>
            <View style={styles.actions}>
              {shownStep > 0 && !last ? (
                <Button label={t.tour.back} tone="secondary" size="sm" onPress={back} disabled={moving} />
              ) : null}
              {kind === 'all' && canSkipSection(steps, shownStep) && shownStep > 0 ? (
                <Button label={t.tour.skipSection} tone="secondary" size="sm" onPress={skipSection} disabled={moving} />
              ) : null}
              <View style={styles.flex} />
              <Button
                label={last ? (general ? t.tour.finish : t.tour.understood) : general && shownStep === 0 ? t.tour.start : t.tour.next}
                size="sm"
                onPress={next}
                disabled={moving}
              />
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  origin: { position: 'absolute', top: 0, left: 0, width: 1, height: 1 },
  flex: { flex: 1 },
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  corner: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: CORNER,
    height: CORNER,
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  mascot: {
    width: 48,
    height: 48,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 28,
  },
  close: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  pressed: { opacity: 0.7 },
  body: { gap: spacing.sm },
  path: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  pathItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pathChip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
