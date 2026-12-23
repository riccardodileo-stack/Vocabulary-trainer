import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';
import { useTheme } from '@/theme';

import type { Scene } from './collegamento';

const PICTURES = {
  saluto: {
    light: require('../../../assets/mascot/poses/saluto-light.webp'),
    dark: require('../../../assets/mascot/poses/saluto-dark.webp'),
  },
  studio: {
    light: require('../../../assets/mascot/poses/studio-light.webp'),
    dark: require('../../../assets/mascot/poses/studio-dark.webp'),
  },
  'cosi-cosi': {
    light: require('../../../assets/mascot/poses/cosi-cosi-light.webp'),
    dark: require('../../../assets/mascot/poses/cosi-cosi-dark.webp'),
  },
  dorme: {
    light: require('../../../assets/mascot/poses/dorme-light.webp'),
    dark: require('../../../assets/mascot/poses/dorme-dark.webp'),
  },
  aspetta: {
    light: require('../../../assets/mascot/poses/aspetta-light.webp'),
    dark: require('../../../assets/mascot/poses/aspetta-dark.webp'),
  },
  cerca: {
    light: require('../../../assets/mascot/poses/cerca-light.webp'),
    dark: require('../../../assets/mascot/poses/cerca-dark.webp'),
  },
  'serie-a-rischio': {
    light: require('../../../assets/mascot/poses/serie-a-rischio-light.webp'),
    dark: require('../../../assets/mascot/poses/serie-a-rischio-dark.webp'),
  },
  vittoria: {
    light: require('../../../assets/mascot/poses/vittoria-light.webp'),
    dark: require('../../../assets/mascot/poses/vittoria-dark.webp'),
  },
  'vittoria-assoluta': {
    light: require('../../../assets/mascot/poses/vittoria-assoluta-light.webp'),
    dark: require('../../../assets/mascot/poses/vittoria-assoluta-dark.webp'),
  },
  sconfitta: {
    light: require('../../../assets/mascot/poses/sconfitta-light.webp'),
    dark: require('../../../assets/mascot/poses/sconfitta-dark.webp'),
  },
  'sconfitta-assoluta': {
    light: require('../../../assets/mascot/poses/sconfitta-assoluta-light.webp'),
    dark: require('../../../assets/mascot/poses/sconfitta-assoluta-dark.webp'),
  },
} satisfies Record<Scene, { light: number; dark: number }>;

const HOP = ZoomIn.springify()
  .damping(11)
  .stiffness(160)
  .withInitialValues({ transform: [{ scale: 0.86 }] });

export function GorichecoPicture({ scene }: { scene: Scene }) {
  const { scheme } = useTheme();

  return (
    <Animated.View entering={LIGHT_GRAPHICS ? HOP : undefined} style={StyleSheet.absoluteFill}>
      <Image
        source={PICTURES[scene][scheme]}
        accessible={false}
        contentFit="contain"
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}