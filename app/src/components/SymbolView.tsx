// The symbols on Android and the web: Material Symbols, which are letters of a font. The component
// of expo-symbols lets them grow with the text size of the phone while their box stays the same,
// and cuts them; this one never scales them. On iOS: SymbolView.ios.tsx.
// Only the glyphs of symbolGlyphs.ts exist: a new one is added there (npm run symbols).

import { isLoaded, loadAsync } from 'expo-font';
import type { SymbolViewProps as NativeSymbolViewProps } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SYMBOL_GLYPHS } from './symbolGlyphs';

export type GlyphName = keyof typeof SYMBOL_GLYPHS;

export type SymbolViewProps = Omit<NativeSymbolViewProps, 'name'> & {
  name: { ios: Extract<NativeSymbolViewProps['name'], string>; android: GlyphName; web: GlyphName };
};

// One request for all the icons, as soon as the first screen is read
const font = loadAsync({ [regular.name]: regular.font }).catch(() => undefined);

export function SymbolView({ name, size = 24, tintColor, style, accessible, pointerEvents, testID }: SymbolViewProps) {
  const [ready, setReady] = useState(() => isLoaded(regular.name));

  useEffect(() => {
    if (ready) return;
    let mounted = true;
    font.then(() => mounted && setReady(isLoaded(regular.name)));
    return () => {
      mounted = false;
    };
  }, [ready]);

  return (
    <View accessible={accessible} pointerEvents={pointerEvents} testID={testID} style={[styles.box, { width: size, height: size }, style]}>
      {ready ? (
        <Text
          allowFontScaling={false}
          aria-hidden
          style={{
            fontFamily: regular.name,
            fontSize: size,
            lineHeight: size,
            width: size,
            height: size,
            textAlign: 'center',
            includeFontPadding: false,
            color: tintColor,
          }}>
          {String.fromCharCode(SYMBOL_GLYPHS[name.android])}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
