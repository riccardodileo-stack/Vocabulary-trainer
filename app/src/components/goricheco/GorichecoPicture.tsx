// Goricheco still, in one of its poses: while the living one loads, if it can't, and on the old
// phones (services/lightGraphics.ts), where it comes in with a little hop. The pictures come from the
// same drawing (design/mascot/poses.mjs).

import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { LIGHT_GRAPHICS } from '@/services/lightGraphics';

const PICTURES = {
  home: require('../../../assets/mascot/poses/home.webp'),
  welcome: require('../../../assets/mascot/poses/welcome.webp'),
  daily: require('../../../assets/mascot/poses/daily.webp'),
  training: require('../../../assets/mascot/poses/training.webp'),
  victory: require('../../../assets/mascot/poses/victory.webp'),
  steady: require('../../../assets/mascot/poses/steady.webp'),
  defeat: require('../../../assets/mascot/poses/defeat.webp'),
};

const HOP = ZoomIn.springify().damping(11).stiffness(160).withInitialValues({ transform: [{ scale: 0.86 }] });

export function GorichecoPicture({ scene }: { scene: keyof typeof PICTURES }) {
  return (
    <Animated.View entering={LIGHT_GRAPHICS ? HOP : undefined} style={StyleSheet.absoluteFill}>
      <Image source={PICTURES[scene]} accessible={false} contentFit="contain" style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
