import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';

import type { Pose, SceneEvent } from './collegamento';
import { GorichecoPicture } from './GorichecoPicture';
import Superficie from './Superficie';
import { useLater } from './useLater';
import { useGorichecoStage } from './useGorichecoStage';

const poses = {
  welcome: { yaw: 0.12, expression: 'joy', tail: 0.42 },
  daily: { yaw: -0.28, tilt: -3, expression: 'curious', tail: 0.35, gaze: [-0.24, 0.02] },
  training: { yaw: 0.24, tilt: 2, expression: 'focused', tail: 0.28, gaze: [-0.18, 0.12] },
  // End screens (components/OutcomeCard.tsx): happy, so-so, down
  victory: { yaw: 0.08, tilt: 4, expression: 'joy', tail: 0.65 },
  steady: { yaw: -0.18, tilt: 1, expression: 'curious', tail: 0.35, gaze: [0.1, 0.05] },
  defeat: { yaw: -0.22, tilt: -6, expression: 'sleepy', tail: 0.08, gaze: [0, -0.25] },
} satisfies Record<string, Pose>;

export function GorichecoPose({ scene, style }: {
  scene: keyof typeof poses;
  style: StyleProp<ViewStyle>;
}) {
  const { active, onLayout, reducedMotion, ref } = useGorichecoStage();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(LIGHT_GRAPHICS);
  const started = useLater();

  const onSceneEvent = useCallback(async (event: SceneEvent) => {
    if (event === 'ready') setReady(true);
    if (event === 'error') setFailed(true);
  }, []);

  useEffect(() => {
    if (!active || !started || ready || failed) return;
    const timeout = setTimeout(() => setFailed(true), __DEV__ ? 10000 : 5000);
    return () => clearTimeout(timeout);
  }, [active, failed, ready, started]);

  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
    >
      {/* On a slow Android the page takes seconds: meanwhile the picture, not an empty space */}
      {failed || (Platform.OS === 'android' && !ready) ? (
        <GorichecoPicture scene={scene} />
      ) : null}
      {failed || !started ? null : (
        // Until it says it is ready the page can be an error of the system: it stays hidden
        <View style={[StyleSheet.absoluteFill, Platform.OS === 'android' && !ready && styles.waiting]}>
          <Superficie
            state={{
              mode: 'preview',
              active: active && ready && reducedMotion === false,
              reducedMotion: reducedMotion !== false,
              compact: false,
              edgeInset: 0,
            }}
            pose={poses[scene]}
            onSceneEvent={onSceneEvent}
            dom={{
              useExpoDOMWebView: Platform.OS !== 'ios',
              scrollEnabled: false,
              style: { width: '100%', height: '100%', backgroundColor: 'transparent' },
              onError: () => setFailed(true),
              onContentProcessDidTerminate: () => setFailed(true),
              onRenderProcessGone: () => setFailed(true),
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  waiting: { opacity: 0.01 },
});
