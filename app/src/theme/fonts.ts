// The font of the app. iOS uses its own (San Francisco); on Android every maker has a different one,
// and on some phones the user can change it, so widths and line breaks were never the same: there the
// app brings Roboto with it (assets/fonts, SIL Open Font License, free also in a paid app).

import { loadAsync } from 'expo-font';
import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

const ANDROID = Platform.OS === 'android';

/** One file per weight: Android would fake the missing ones by smearing the letters. */
const FILES = {
  'Roboto-Regular': require('../../assets/fonts/Roboto_400Regular.ttf'),
  'Roboto-Medium': require('../../assets/fonts/Roboto_500Medium.ttf'),
  'Roboto-Bold': require('../../assets/fonts/Roboto_700Bold.ttf'),
  'Roboto-ExtraBold': require('../../assets/fonts/Roboto_800ExtraBold.ttf'),
};

type Family = keyof typeof FILES;

const FAMILY: Record<string, Family> = {
  normal: 'Roboto-Regular',
  '400': 'Roboto-Regular',
  '500': 'Roboto-Medium',
  '600': 'Roboto-Bold',
  bold: 'Roboto-Bold',
  '700': 'Roboto-Bold',
  '800': 'Roboto-ExtraBold',
  '900': 'Roboto-ExtraBold',
};

let ready = false;

/** Asked for as soon as the app starts; without it (it never happened) the font of the phone stays. */
export const appFontsLoaded: Promise<void> = ANDROID
  ? loadAsync(FILES).then(
      () => {
        ready = true;
      },
      () => undefined
    )
  : Promise.resolve();

/** The style with the font of its weight. Everything that writes text goes through it (AppText, TextField). */
export function withAppFont(styles: StyleProp<TextStyle>): TextStyle {
  const style: TextStyle = StyleSheet.flatten(styles) ?? {};
  if (!ready || style.fontFamily) return style;
  const { fontWeight, ...rest } = style;
  return { ...rest, fontFamily: FAMILY[String(fontWeight ?? 'normal')] };
}
