import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { radius, spacing, useTheme } from '@/theme';

import type { Mode, SceneEvent } from './collegamento';
import { GorichecoPicture } from './GorichecoPicture';
import { claimHomeIntro, wasHomeIntroClaimed } from './sessione';
import Superficie from './Superficie';
import { useLater } from './useLater';
import { useGorichecoStage } from './useGorichecoStage';

type Props = {
  greeting: string;
  bubbleColor: string;
  languageSelector: ReactNode;
  compact?: boolean;
  visible?: boolean;
};

const surfaceStyle = { width: '100%', height: '100%', backgroundColor: 'transparent' } as const;

export function GorichecoHome({
  greeting,
  bubbleColor,
  languageSelector,
  compact = false,
  visible = true,
}: Props) {
  const navigation = useNavigation();
  const { scheme } = useTheme();
  const { active, onLayout, reducedMotion, ref } = useGorichecoStage();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(LIGHT_GRAPHICS);
  const started = useLater();
  const [mode, setMode] = useState<Mode>(() => wasHomeIntroClaimed() ? 'idle' : 'hold');
  const [showGreeting, setShowGreeting] = useState(() => wasHomeIntroClaimed());
  const [opacity] = useState(() => new Animated.Value(wasHomeIntroClaimed() ? 1 : 0));
  const showStage = active && visible;
  const greetingVisible = showGreeting || failed || reducedMotion === true;

  useEffect(() => {
    if (mode !== 'intro') return;
    if (reducedMotion === true) {
      const frame = requestAnimationFrame(() => {
        setMode('idle');
        setShowGreeting(true);
        opacity.setValue(1);
      });
      return () => cancelAnimationFrame(frame);
    }
    return navigation.addListener('blur', () => {
      setMode('idle');
      setShowGreeting(true);
      opacity.setValue(1);
    });
  }, [mode, navigation, opacity, reducedMotion]);

  useEffect(() => {
    if (!showStage || mode !== 'hold') return;
    if (!failed && reducedMotion !== true && (!ready || reducedMotion === null)) return;

    const request = requestAnimationFrame(() => {
      const first = claimHomeIntro();
      if (first && !reducedMotion && !failed) setMode('intro');
      else {
        setMode('idle');
        setShowGreeting(true);
      }
    });

    return () => cancelAnimationFrame(request);
  }, [failed, mode, ready, reducedMotion, showStage]);

  useEffect(() => {
    if (!showStage || !started || failed || reducedMotion === true) return;

    const waitingForRenderer = !ready || reducedMotion === null;
    const duringIntro = mode === 'intro' && !showGreeting;
    const limit = waitingForRenderer ? (__DEV__ ? 10000 : 5000) : duringIntro ? 6500 : 0;
    if (!limit) return;

    const timer = setTimeout(() => {
      claimHomeIntro();
      setFailed(true);
      setMode('idle');
      setShowGreeting(true);
    }, limit);

    return () => clearTimeout(timer);
  }, [failed, mode, ready, reducedMotion, showGreeting, showStage, started]);

  const onSceneEvent = useCallback(async (event: SceneEvent) => {
    if (event === 'ready') setReady(true);
    else if (event === 'greet') setShowGreeting(true);
    else if (event === 'idle') {
      setShowGreeting(true);
      setMode('idle');
    } else if (event === 'error') {
      setFailed(true);
      setMode((current) => current === 'intro' ? 'idle' : current);
      setShowGreeting(true);
    }
  }, []);

  useEffect(() => {
    if (!showStage || !showGreeting || reducedMotion !== false || failed) {
      opacity.setValue(showGreeting ? 1 : 0);
      return;
    }

    const reveal = Animated.timing(opacity, {
      toValue: 1,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    reveal.start();
    return () => reveal.stop();
  }, [failed, opacity, reducedMotion, showGreeting, showStage]);

  const surfaceOptions = useMemo(() => ({
    useExpoDOMWebView: Platform.OS !== 'ios',
    scrollEnabled: false,
    style: surfaceStyle,
    onError: () => { void onSceneEvent('error'); },
    onContentProcessDidTerminate: () => { void onSceneEvent('error'); },
    onRenderProcessGone: () => { void onSceneEvent('error'); },
  }), [onSceneEvent]);

  const state = useMemo(() => ({
    scene: 'saluto' as const,
    theme: scheme,
    mode,
    active: showStage && ready && !failed && reducedMotion === false,
    reducedMotion: reducedMotion !== false,
  }), [failed, mode, ready, reducedMotion, scheme, showStage]);

  return (
    <View
      style={[styles.row, compact && styles.rowCompact]}
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.stage, compact && styles.stageCompact]}
      >
        {!failed && started && (
          // Until it says it is ready the page can be empty or an error: only the picture is seen
          <View style={[StyleSheet.absoluteFill, Platform.OS === 'android' && !ready && styles.waiting]}>
            <Superficie state={state} onSceneEvent={onSceneEvent} dom={surfaceOptions} />
          </View>
        )}
        {(failed || !ready) && (
          <GorichecoPicture scene="saluto" />
        )}
      </View>

      <View style={styles.rightColumn}>
        <View style={styles.toolbar}>{languageSelector}</View>

        <Animated.View
          aria-hidden={!greetingVisible}
          accessibilityElementsHidden={!greetingVisible}
          importantForAccessibility={greetingVisible ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.bubble,
            { backgroundColor: bubbleColor, opacity: failed || reducedMotion === true ? 1 : opacity },
          ]}
        >
          <View pointerEvents="none" style={[styles.bubbleTail, compact && styles.bubbleTailCompact]}>
            <View style={[styles.bubbleTip, { backgroundColor: bubbleColor }]} />
          </View>
          <AppText variant="hero" accessibilityRole="header">{greeting}</AppText>
        </Animated.View>
      </View>
    </View>
  );
}

const STAGE_HEIGHT = 151;
const COMPACT_STAGE_HEIGHT = 124;

const styles = StyleSheet.create({
  // Not 0: a page that is not drawn at all could stop before saying it is ready
  waiting: { opacity: 0.01 },
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: STAGE_HEIGHT,
    marginLeft: -spacing.lg,
    paddingLeft: spacing.lg,
    overflow: 'hidden',
  },
  rowCompact: {
    minHeight: COMPACT_STAGE_HEIGHT,
  },
  rightColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.md,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  bubble: {
    minWidth: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
  },
  bubbleTail: {
    position: 'absolute',
    top: spacing.xl,
    left: -5,
    width: 14,
  },
  bubbleTailCompact: {
    top: spacing.md,
  },
  bubbleTip: {
    width: 14,
    height: 14,
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
  },
  stage: {
    width: 134,
    height: STAGE_HEIGHT,
    flexShrink: 0,
  },
  stageCompact: {
    width: 111,
    height: COMPACT_STAGE_HEIGHT,
  },
});
