import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { useTheme } from '@/theme';

import type { Scene, SceneEvent } from './collegamento';
import { GorichecoPicture } from './GorichecoPicture';
import Superficie from './Superficie';
import { useLater } from './useLater';
import { useGorichecoStage } from './useGorichecoStage';

export function GorichecoPose({
  scene,
  style,
}: {
  scene: Scene;
  style?: StyleProp<ViewStyle>;
}) {
  const { scheme } = useTheme();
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
      style={style ?? styles.inline}>
      {failed || !ready || reducedMotion !== false ? (
        <GorichecoPicture scene={scene} />
      ) : null}
      {failed || !started ? null : (
        <View style={[StyleSheet.absoluteFill, (!ready || reducedMotion !== false) && styles.waiting]}>
          <Superficie
            state={{
              scene,
              theme: scheme,
              mode: 'preview',
              active: active && ready && reducedMotion === false,
              reducedMotion: reducedMotion !== false,
            }}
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
  inline: { width: 112, height: 96, alignSelf: 'center' },
});