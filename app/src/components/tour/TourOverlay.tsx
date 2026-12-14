// The guided tour: everything darker except the element it talks about, and Goricheco's bubble
// that explains it, with "Next", "Back", "Skip this part" and "Skip the tour".
//
// It goes from tab to tab by itself (each step says its screen, domain/onboarding.ts), waits
// for the element to be on screen (<TourTarget>, scrolled into view) and cuts a hole in the
// dark layer around it. A step without element, or whose element isn't there (e.g. an empty
// list), shows the bubble alone in the middle. The tour sits in a transparent Modal, so it
// covers the tab bar too and nothing else can be touched while it is on.

import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { canSkipSection, nextSectionStep, TOUR_STEPS } from '@/domain/onboarding';
import { useT } from '@/i18n';
import { useOnboardingStore } from '@/store/onboardingStore';
import { motion, radius, spacing, useTheme } from '@/theme';

import { locateTarget, type TourRect } from './registry';

/** Space around the highlighted element. */
const PAD = 8;
/** How dark the rest is. */
const DIM = 'rgba(0, 0, 0, 0.62)';
const MASCOT = require('@/components/goricheco/goricheco-statico.png');

/** Waits for the element of a step: it may need the tab to open and the screen to lay out. */
async function findTarget(id: string): Promise<TourRect | null> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const rect = await locateTarget(id);
    if (rect) return rect;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return null;
}

export function TourOverlay() {
  const t = useT();
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const pathname = usePathname();
  const active = useOnboardingStore((state) => state.tourActive);
  const index = useOnboardingStore((state) => state.tourStep);
  const goToStep = useOnboardingStore((state) => state.goToStep);
  const endTour = useOnboardingStore((state) => state.endTour);
  // The hole: null while looking for the element, or for a step without one
  const [rect, setRect] = useState<TourRect | null>(null);
  // The step whose element has been found: until then (moving to the next element) only the
  // dark layer is shown
  const [placedStep, setPlacedStep] = useState(-1);
  const placed = placedStep === index;
  const [bubbleHeight, setBubbleHeight] = useState(220);

  const step = TOUR_STEPS[index] ?? TOUR_STEPS[0];
  const last = index >= TOUR_STEPS.length - 1;

  // The hole moves smoothly from one element to the next
  const hole = { x: useSharedValue(0), y: useSharedValue(0), w: useSharedValue(0), h: useSharedValue(0) };

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      if (pathname !== step.route) {
        router.navigate(step.route);
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
      const found = step.target ? await findTarget(step.target) : null;
      if (cancelled) return;
      if (found) {
        const target = {
          x: found.x - PAD,
          y: found.y - PAD,
          width: found.width + PAD * 2,
          height: found.height + PAD * 2,
        };
        const duration = reduceMotion ? 0 : motion.normal;
        hole.x.set(withTiming(target.x, { duration }));
        hole.y.set(withTiming(target.y, { duration }));
        hole.w.set(withTiming(target.width, { duration }));
        hole.h.set(withTiming(target.height, { duration }));
        setRect(target);
      } else {
        setRect(null);
      }
      setPlacedStep(index);
    })();
    return () => {
      cancelled = true;
    };
    // Looks for the element when the step changes (or the window turns)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, index, window.width, window.height]);

  // A huge rounded border around the hole: the dark layer with a rounded window in it
  const edge = Math.max(window.width, window.height) * 2;
  const holeStyle = useAnimatedStyle(() => ({
    left: hole.x.get() - edge,
    top: hole.y.get() - edge,
    width: hole.w.get() + edge * 2,
    height: hole.h.get() + edge * 2,
  }));

  if (!active) {
    return null;
  }

  const next = () => (last ? endTour() : goToStep(index + 1));
  const back = () => goToStep(Math.max(0, index - 1));
  const skipSection = () => goToStep(nextSectionStep(TOUR_STEPS, index));
  const texts = t.tour.steps[step.id as keyof typeof t.tour.steps];

  // The bubble below the element when it fits, otherwise above it; in the middle without one
  const top = (() => {
    if (!rect) return Math.max(insets.top, (window.height - bubbleHeight) / 2);
    const below = rect.y + rect.height + spacing.md;
    if (below + bubbleHeight <= window.height - insets.bottom - spacing.md) return below;
    const above = rect.y - spacing.md - bubbleHeight;
    if (above >= insets.top + spacing.sm) return above;
    // A tall element (it fills the screen): the bubble at the bottom, over its lower part
    return window.height - insets.bottom - spacing.lg - bubbleHeight;
  })();

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={endTour}>
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        {placed && rect ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.hole,
              holeStyle,
              { borderWidth: edge, borderRadius: radius.lg + edge, borderColor: DIM },
            ]}
          />
        ) : (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} />
        )}

        {placed ? (
          <Animated.View
            key={step.id}
            entering={reduceMotion ? undefined : FadeIn.duration(motion.normal)}
            onLayout={(event) => setBubbleHeight(event.nativeEvent.layout.height)}
            style={[styles.bubble, { top, backgroundColor: colors.card, borderColor: colors.border }]}
            accessibilityLiveRegion="polite">
            <View style={styles.header}>
              <Image source={MASCOT} style={styles.mascot} contentFit="contain" accessible={false} />
              <View style={styles.texts}>
                <AppText variant="caption" color="textMuted">
                  {t.tour.counter(index + 1, TOUR_STEPS.length)}
                </AppText>
                <AppText variant="bodyBold" accessibilityRole="header">
                  {texts.title}
                </AppText>
              </View>
              {!last ? (
                <Pressable
                  onPress={endTour}
                  accessibilityRole="button"
                  accessibilityLabel={t.tour.skipAll}
                  hitSlop={spacing.sm}
                  style={({ pressed }) => [styles.close, { backgroundColor: colors.cardMuted }, pressed && styles.pressed]}>
                  <AppText variant="small" color="textMuted">
                    {t.tour.skipAll}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
            <AppText>{texts.body}</AppText>
            <View style={styles.actions}>
              {index > 0 && !last ? (
                <Button label={t.tour.back} tone="secondary" size="sm" onPress={back} />
              ) : null}
              {canSkipSection(TOUR_STEPS, index) && index > 0 ? (
                <Button label={t.tour.skipSection} tone="secondary" size="sm" onPress={skipSection} />
              ) : null}
              <View style={styles.flex} />
              <Button label={last ? t.tour.finish : index === 0 ? t.tour.start : t.tour.next} size="sm" onPress={next} />
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hole: {
    position: 'absolute',
  },
  bubble: {
    position: 'absolute',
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
  close: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  pressed: { opacity: 0.7 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
